// Netlify Database access. The driver object is injected so tests can
// supply a mock `sql` tagged template; production passes getDatabase()
// from @netlify/database. Every value is a bound parameter.

export async function saveDecision(db, result, id = crypto.randomUUID()) {
  const rows = await db.sql`
    INSERT INTO decisions (id, title, kind, brief, result)
    VALUES (${id}, ${result.title}, ${result.kind}, ${result.brief}, ${JSON.stringify(result)}::jsonb)
    RETURNING id, created_at
  `;
  return rows[0];
}

export async function listDecisions(db, limit = 20) {
  const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit) || 20));
  const rows = await db.sql`
    SELECT id, title, kind, created_at,
           result -> 'synthesis' ->> 'headline' AS headline,
           result -> 'synthesis' ->> 'recommendation' AS recommendation,
           jsonb_array_length(result -> 'reviews') AS reviewer_count
    FROM decisions
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    kind: row.kind,
    createdAt: toIso(row.created_at),
    headline: row.headline || "",
    recommendation: row.recommendation || "investigate",
    reviewerCount: Number(row.reviewer_count) || 0,
  }));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isDecisionId = (id) => typeof id === "string" && UUID.test(id);

export async function getDecision(db, id) {
  if (!isDecisionId(id)) return null;
  const rows = await db.sql`
    SELECT id, created_at, result FROM decisions WHERE id = ${id} LIMIT 1
  `;
  if (!rows.length) return null;
  const result = typeof rows[0].result === "string" ? JSON.parse(rows[0].result) : rows[0].result;
  return { ...result, id: rows[0].id, savedAt: toIso(rows[0].created_at), saved: true };
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
