import { getDatabase } from "@netlify/database";
import { getDecision, isDecisionId, listDecisions } from "../../lib/db.mjs";
import { failure, json } from "../../lib/http.mjs";

export default async (request, context) => {
  if (request.method !== "GET") return failure(405, "The decision log is read-only here.");
  const id = context?.params?.id;
  try {
    const db = getDatabase();
    if (id !== undefined) {
      if (!isDecisionId(id)) return failure(400, "That is not a decision id.");
      const decision = await getDecision(db, id);
      return decision ? json(decision) : failure(404, "That decision is not in the public log.");
    }
    return json({ decisions: await listDecisions(db, 20) });
  } catch {
    return failure(503, "The public decision log is unavailable in this deployment yet.");
  }
};

export const config = {
  path: ["/api/decisions", "/api/decisions/:id"],
  method: ["GET"],
  rateLimit: {
    action: "rate_limit",
    windowLimit: 60,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
