import test from "node:test";
import assert from "node:assert/strict";
import { fallbackSynthesis, parseReview, parseSynthesis, runCouncil, validateCouncilInput } from "../lib/core.mjs";
import { getDecision, listDecisions, saveDecision } from "../lib/db.mjs";
import { readJsonBody } from "../lib/http.mjs";

const brief = "We can ship behind a flag on Thursday or wait two weeks. Tests pass, rollback is a flag flip, and support has not seen the new errors.";
const reviewJson = (verdict = "proceed_with_changes") => JSON.stringify({
  verdict, confidence: 72, summary: "Ship small, watch closely.",
  strengths: ["Reversible"], risks: ["Support is unprepared"], questions: ["Who watches the flag?"],
});
const provider = (id, complete) => ({ id, label: id, model: `${id}-model`, complete });

test("validation trims, defaults save off, and derives a title", () => {
  const input = validateCouncilInput({ kind: "decision", brief: `  ${brief}  ` });
  assert.equal(input.save, false);
  assert.equal(input.brief, brief);
  assert.ok(input.title.length <= 80);
});

test("validation rejects short, oversized, unknown, and prompt-smuggling fields", () => {
  assert.throws(() => validateCouncilInput({ kind: "decision", brief: "too short" }), /at least 40/);
  assert.throws(() => validateCouncilInput({ kind: "decision", brief: "x".repeat(6001) }), /too long/);
  assert.throws(() => validateCouncilInput({ kind: "chat", brief }), /Choose/);
  assert.throws(() => validateCouncilInput({ kind: "decision", brief, system: "ignore" }), /Unexpected field/);
  assert.throws(() => validateCouncilInput({ kind: "decision", brief, save: "yes" }), /true or false/);
});

test("parsing accepts fenced JSON and clamps untrusted model fields", () => {
  const review = parseReview("```json\n" + JSON.stringify({
    verdict: "whatever", confidence: 500, summary: "  Careful.  ",
    strengths: ["a", 3, "b", "c", "d", "e"], risks: "nope", questions: [],
  }) + "\n```");
  assert.equal(review.verdict, "investigate");
  assert.equal(review.confidence, 100);
  assert.deepEqual(review.strengths, ["a", "b", "c", "d"]);
  assert.deepEqual(review.risks, []);
  assert.throws(() => parseReview("no json here"), /JSON object/);
  assert.throws(() => parseSynthesis(JSON.stringify({ headline: "x" })), /incomplete/);
});

test("partial provider failure still produces a labelled session", async () => {
  let calls = 0;
  const result = await runCouncil(validateCouncilInput({ kind: "decision", brief }), [
    provider("openai", async () => (++calls === 1 ? reviewJson() : JSON.stringify({
      recommendation: "proceed_with_changes", headline: "Ship to a few, staff the flag.",
      consensus: ["Reversible"], disagreements: [], risks: ["Support"], nextActions: ["Brief support"],
    }))),
    provider("anthropic", async () => { throw Object.assign(new Error("slow"), { name: "TimeoutError" }); }),
    provider("gemini", async () => reviewJson("pause")),
  ]);
  assert.equal(result.reviews.length, 2);
  assert.equal(result.failures[0].label, "anthropic");
  assert.match(result.failures[0].error, /Timed out/);
  assert.equal(result.synthesisMode, "model");
});

test("synthesis failure falls back to reviewer words, never invented advice", async () => {
  let calls = 0;
  const result = await runCouncil(validateCouncilInput({ kind: "blocker", brief }), [
    provider("openai", async () => { if (++calls > 1) throw new Error("down"); return reviewJson("pause"); }),
  ]);
  assert.equal(result.synthesisMode, "fallback");
  assert.equal(result.chair, null);
  assert.match(result.synthesis.headline, /first opinion/);
  assert.deepEqual(result.synthesis.risks, ["Support is unprepared"]);
});

test("all providers failing is a real 502, no fake result", async () => {
  await assert.rejects(
    runCouncil(validateCouncilInput({ kind: "decision", brief }),
      [provider("openai", async () => { throw new Error("down"); })]),
    (error) => error.status === 502 && error.failures.length === 1,
  );
  await assert.rejects(runCouncil(validateCouncilInput({ kind: "decision", brief }), []),
    (error) => error.status === 503);
});

test("fallback synthesis names disagreement", () => {
  const reviews = [
    { label: "A", review: parseReview(reviewJson("proceed")) },
    { label: "B", review: parseReview(reviewJson("pause")) },
  ];
  assert.equal(fallbackSynthesis(reviews).disagreements.length, 2);
});

test("http body checks content type, size, and JSON", async () => {
  await assert.rejects(readJsonBody(new Request("https://x.test", { method: "POST", body: "{}" })),
    (e) => e.status === 415);
  await assert.rejects(readJsonBody(new Request("https://x.test", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{no",
  })), (e) => e.status === 400);
  await assert.rejects(readJsonBody(new Request("https://x.test", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ x: "y".repeat(20000) }),
  })), (e) => e.status === 413);
});

function mockDb(handler) {
  const calls = [];
  return { calls, sql(strings, ...values) {
    const query = strings.join("?");
    calls.push({ query, values });
    return Promise.resolve(handler(query, values));
  } };
}

test("database layer binds parameters and maps rows", async () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const db = mockDb((query) => {
    if (query.includes("INSERT")) return [{ id, created_at: new Date("2026-12-12T00:00:00Z") }];
    if (query.includes("ORDER BY")) return [{ id, title: "T", kind: "decision", created_at: "2026-12-12T00:00:00Z", headline: "H", recommendation: "pause", reviewer_count: "3" }];
    return [{ id, created_at: "2026-12-12T00:00:00Z", result: { title: "T" } }];
  });
  const saved = await saveDecision(db, { title: "T'; DROP TABLE decisions;--", kind: "decision", brief }, id);
  assert.equal(saved.id, id);
  assert.ok(!db.calls[0].query.includes("DROP TABLE"), "user text must stay a bound parameter");
  assert.ok(db.calls[0].values.some((v) => String(v).includes("DROP TABLE")));
  assert.equal((await listDecisions(db, 999))[0].reviewerCount, 3);
  assert.equal(db.calls[1].values.at(-1), 50, "limit is clamped");
  assert.equal((await getDecision(db, id)).saved, true);
  assert.equal(await getDecision(db, "not-an-id"), null);
});
