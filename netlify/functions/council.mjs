import { getDatabase } from "@netlify/database";
import { runCouncil, validateCouncilInput } from "../../lib/core.mjs";
import { saveDecision } from "../../lib/db.mjs";
import { failure, json, readJsonBody } from "../../lib/http.mjs";
import { gatewayProviders } from "../../lib/providers.mjs";

export default async (request) => {
  if (request.method !== "POST") return failure(405, "Use POST to convene the council.");
  let input;
  try {
    input = validateCouncilInput(await readJsonBody(request));
  } catch (error) {
    return failure(error.status || 400, error.message);
  }

  let result;
  try {
    result = await runCouncil(input, gatewayProviders());
  } catch (error) {
    return failure(error.status || 502, error.message || "The council could not meet.",
      error.failures ? { failures: error.failures } : {});
  }

  if (!input.save) return json({ ...result, saved: false });

  try {
    const saved = await saveDecision(getDatabase(), result);
    return json({ ...result, saved: true, id: saved.id, savedAt: saved.created_at });
  } catch {
    // The reviews are real even if the log write failed; say so plainly.
    return json({ ...result, saved: false, saveError: "The council finished, but the public decision log could not be written." });
  }
};

export const config = {
  path: "/api/council",
  method: ["POST"],
  rateLimit: {
    action: "rate_limit",
    windowLimit: 6,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
