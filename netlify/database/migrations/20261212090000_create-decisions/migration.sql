-- Public demo decision log for Model Council.
-- Rows are only written when a visitor explicitly opts in to saving.
CREATE TABLE decisions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(title) <= 120),
  kind TEXT NOT NULL CHECK (kind IN ('decision', 'pull_request', 'blocker')),
  brief TEXT NOT NULL CHECK (char_length(brief) BETWEEN 40 AND 6000),
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX decisions_created_at_idx ON decisions (created_at DESC);
