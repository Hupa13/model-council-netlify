"use strict";
// Every visitor- and model-supplied string is rendered with textContent.
// No HTML string rendering is used anywhere.

const $ = (selector) => document.querySelector(selector);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const list = (items, ordered = false) => {
  const node = el(ordered ? "ol" : "ul");
  for (const item of items || []) node.append(el("li", "", item));
  return node;
};
const human = (value) => String(value || "").replaceAll("_", " ");
const KIND_LABELS = { decision: "Work decision", pull_request: "Pull request", blocker: "Blocker" };

const SAMPLES = {
  decision: {
    title: "Ship the new checkout behind a flag this week?",
    brief: "We can ship the rebuilt checkout behind a feature flag to 5% of traffic on Thursday, or wait two weeks for the full analytics dashboard. The new flow passed payment and accessibility tests and cuts one step, but refund edge cases were only tested manually. Delay costs us the holiday traffic window and keeps two engineers on standby. Rollback is a flag flip, though orders created in the new flow need the new admin view, which is ready. We have no production conversion data yet and support has not seen the new error messages.",
  },
  pull_request: {
    title: "PR: cache product pages at the edge for 60 seconds",
    brief: "This pull request adds a 60 second shared cache for anonymous product pages and purges on price changes through a webhook. Load tests show origin requests down 71% and p95 latency down from 840ms to 210ms. Logged-in requests bypass the cache. Concerns: the purge webhook has no retry, inventory badges can be a minute stale, and the cache key does not yet include currency, although the site currently sells in one currency. Tests cover bypass and purge success, not webhook failure.",
  },
  blocker: {
    title: "Deploys fail one time in five and nobody owns it",
    brief: "For three weeks, roughly one production deploy in five has failed during the database migration step, then succeeded on retry. Each failure blocks the team for about 40 minutes and releases have quietly moved to one cautious person. Logs show connection timeouts, but the database provider reports no incident and connection counts look normal. We can pause feature work for two days to instrument and reproduce it, add automatic retries now, or move migrations to a separate scheduled job. Nobody is sure whether a failed attempt can leave a migration half applied.",
  },
};

$("#today").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
const brief = $("#brief");
const updateCounter = () => { $("#counter").textContent = `${brief.value.length.toLocaleString("en")} / 6,000`; };
brief.addEventListener("input", updateCounter);

for (const button of document.querySelectorAll("[data-sample]")) {
  button.addEventListener("click", () => {
    const sample = SAMPLES[button.dataset.sample];
    document.querySelector(`input[name=kind][value="${button.dataset.sample}"]`).checked = true;
    $("#title").value = sample.title;
    brief.value = sample.brief;
    updateCounter();
    brief.focus();
  });
}

function panel(title, items, className = "", ordered = false, emptyText = "Nothing recorded.") {
  const node = el("div", `panel ${className}`.trim());
  node.append(el("h3", "", title));
  node.append(items?.length ? list(items, ordered) : el("p", "meta", emptyText));
  return node;
}

function renderResult(result) {
  const root = $("#result");
  root.replaceChildren();
  const synthesis = result.synthesis || {};

  const card = el("article", "verdict-card");
  card.append(el("div", "eyebrow", `${KIND_LABELS[result.kind] || "Work item"} · ${result.title || ""}`));
  card.append(el("p", "headline", synthesis.headline || "The council has reported."));
  card.append(el("span", `badge ${synthesis.recommendation || "investigate"}`, human(synthesis.recommendation)));
  const chairText = result.synthesisMode === "fallback"
    ? "Synthesis model unavailable, so this summary was assembled deterministically from the reviewers' own words."
    : `Chaired by ${result.chair?.label || "the council"}${result.chair?.model ? ` (${result.chair.model})` : ""}.`;
  card.append(el("p", "meta", `${chairText} ${result.saved ? "Saved to the public decision log." : "Not saved."}`));
  if (result.saveError) card.append(el("p", "meta", result.saveError));
  root.append(card);

  const columns = el("div", "columns");
  columns.append(
    panel("Where they agree", synthesis.consensus),
    panel("Where they do not", synthesis.disagreements, "", false, "No material disagreement was reported."),
    panel("Risks to respect", synthesis.risks),
    panel("Do these first", synthesis.nextActions, "actions", true),
  );
  root.append(columns);

  root.append(el("h3", "", "Independent reviews"));
  const reviews = el("div", "reviews");
  for (const item of result.reviews || []) {
    const review = item.review || {};
    const node = el("article", `review ${item.id || ""}`);
    node.append(el("h3", "", item.label || "Reviewer"));
    node.append(el("div", "model", item.model || ""));
    node.append(el("span", `badge ${review.verdict || "investigate"}`, human(review.verdict)));
    node.append(el("p", "meta", `${review.confidence ?? 0}% confidence`));
    const meter = el("div", "meter");
    meter.setAttribute("aria-hidden", "true");
    const fill = el("i");
    fill.style.width = `${Math.max(0, Math.min(100, Number(review.confidence) || 0))}%`;
    meter.append(fill);
    node.append(meter, el("p", "", review.summary || ""));
    for (const [heading, items] of [["Strengths", review.strengths], ["Risks", review.risks], ["Open questions", review.questions]]) {
      if (items?.length) node.append(el("h4", "", heading), list(items));
    }
    reviews.append(node);
  }
  root.append(reviews);

  if (result.failures?.length) {
    const failure = el("div", "failure");
    failure.append(el("strong", "", "Empty seats this session"));
    failure.append(list(result.failures.map((f) => `${f.label} (${f.model}): ${f.error}`)));
    root.append(failure);
  }
}

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Request failed (${response.status}).`);
  return data;
}

$("#council-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const errorBox = $("#form-error");
  errorBox.hidden = true;
  const text = brief.value.trim();
  if (text.length < 40) {
    errorBox.textContent = "Give the council at least 40 characters of real context.";
    errorBox.hidden = false;
    brief.focus();
    return;
  }
  const button = $("#convene");
  const session = $("#session");
  const status = $("#status");
  button.disabled = true;
  $("#convene-label").textContent = "The council is deliberating";
  session.hidden = false;
  $("#result").replaceChildren();
  const waiting = el("p", "deliberating", "Independent reviews first, argument second ");
  waiting.append(el("i"), el("i"), el("i"));
  status.replaceChildren(waiting);
  session.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const result = await readResponse(await fetch("/api/council", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: document.querySelector("input[name=kind]:checked").value,
        title: $("#title").value,
        brief: text,
        save: $("#save").checked,
      }),
    }));
    status.replaceChildren();
    renderResult(result);
    if (result.saved) loadLog();
  } catch (error) {
    status.replaceChildren(el("p", "form-error", error.message));
  } finally {
    button.disabled = false;
    $("#convene-label").textContent = "Convene the council";
  }
});

async function loadLog() {
  const status = $("#log-status");
  const logList = $("#log-list");
  status.textContent = "Opening the log…";
  try {
    const { decisions } = await readResponse(await fetch("/api/decisions"));
    logList.replaceChildren();
    if (!decisions.length) {
      status.textContent = "No public sessions yet. Run one above and opt in to saving to start the log.";
      return;
    }
    status.textContent = "";
    for (const decision of decisions) {
      const item = el("li");
      const button = el("button");
      button.type = "button";
      button.append(
        el("span", "meta", `${KIND_LABELS[decision.kind] || decision.kind} · ${decision.createdAt ? new Date(decision.createdAt).toLocaleString("en") : ""} · ${decision.reviewerCount} reviewers · ${human(decision.recommendation)}`),
        el("span", "log-title", decision.title),
        el("span", "log-headline", decision.headline),
      );
      button.addEventListener("click", async () => {
        const session = $("#session");
        session.hidden = false;
        $("#status").textContent = "Reopening that session…";
        session.scrollIntoView({ behavior: "smooth", block: "start" });
        try {
          const full = await readResponse(await fetch(`/api/decisions/${encodeURIComponent(decision.id)}`));
          $("#status").replaceChildren();
          renderResult(full);
        } catch (error) {
          $("#status").replaceChildren(el("p", "form-error", error.message));
        }
      });
      item.append(button);
      logList.append(item);
    }
  } catch (error) {
    status.textContent = error.message;
  }
}
$("#refresh-log").addEventListener("click", loadLog);
loadLog();
updateCounter();
