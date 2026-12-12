# Model Council

The morning decision brief for teams who would rather argue once, early, than discover the disagreement in production.

Paste one work decision, pull request description, or blocker. OpenAI, Anthropic Claude, and Google Gemini review it **independently and in parallel** through Netlify AI Gateway — no model sees another's opinion first. A chair model then reconciles the session into consensus, real disagreement, risks, and ordered next actions. If the author opts in, the full session is stored in Netlify Database as a public decision log the team can reopen.

Built for Netlify Unwrapped, Track 2 (Work tools), December 2026. It grew out of an earlier multi-provider model catalog and routing experiment, rebuilt here as a clean, single-purpose application: there is no generic AI proxy, no user-supplied prompt or model, and no API key in the browser.

## How it works

| Piece | What it does |
| --- | --- |
| `public/` | Dependency-free, accessible static frontend. All visitor and model text is rendered with `textContent`; the code contains no `innerHTML`. |
| `POST /api/council` | Validates one brief, runs fixed server-side review prompts in parallel, synthesizes once, optionally saves. Rate limited to 6 requests/minute per IP and domain. |
| `GET /api/decisions` | Newest 20 public, opted-in sessions from Netlify Database. |
| `GET /api/decisions/:id` | One full saved session. |
| `lib/core.mjs` | Validation, untrusted-output parsing, partial-failure orchestration, deterministic synthesis fallback. No SDKs, fully unit-tested. |
| `lib/providers.mjs` | Official OpenAI, Anthropic, and Google GenAI SDKs, configured only by the environment variables Netlify AI Gateway injects. A provider is offered only when its gateway base URL is present. |
| `lib/db.mjs` + migration | `getDatabase()` / parameterized `db.sql` against one `decisions` table. |

Failure is a first-class state, not a spinner: an unavailable model becomes a labelled empty seat, a failed synthesis falls back to a summary assembled only from the reviewers' own words (and says so), and if every model fails the API returns a real error. Nothing is ever invented.

## Models

Defaults are models listed in Netlify's AI Gateway documentation, chosen for speed and credit cost. Override them with runtime environment variables in Netlify (not `netlify.toml`, whose variables do not reach Functions):

| Provider | Default | Override |
| --- | --- | --- |
| OpenAI | `gpt-5.4-mini` | `MODEL_COUNCIL_OPENAI_MODEL` |
| Anthropic | `claude-haiku-5-5` | `MODEL_COUNCIL_ANTHROPIC_MODEL` |
| Google Gemini | `gemini-3.5-flash` | `MODEL_COUNCIL_GEMINI_MODEL` |

Each reviewer is capped at 1,200 output tokens with a 25-second timeout; synthesis gets one 20-second attempt. Briefs are capped at 6,000 characters.

## Privacy

There are no accounts and no tracking. Saving is **off by default** and explicitly opt-in: a saved brief and its reviews are public to every visitor. The UI says this before the checkbox, and warns against secrets, credentials, customer data, and personal information. Unsaved briefs are sent to the AI providers through Netlify AI Gateway and are not stored by this app.

## Run and test

```bash
npm install
npm test        # Node test runner: validation, parsing, partial failure, DB mocks
npm run check   # syntax-check every shipped JS file
netlify dev     # local Functions + local Netlify Database (requires Netlify CLI)
```

AI Gateway requires a credit-based Netlify plan and at least one production deploy before its environment variables are injected, so live model calls cannot be verified from a plain local checkout. Netlify Database is provisioned automatically on deploy because `@netlify/database` is a dependency; migrations under `netlify/database/migrations/` apply during the deploy.

## Deploy

1. Push this directory to a Git repository and import it in Netlify, or run `netlify deploy --prod` from this directory with the Netlify CLI.
2. Confirm the team is on a credit-based plan and AI features are enabled. Do not set your own `OPENAI_*`, `ANTHROPIC_*`, or `GEMINI_*` keys, or Netlify will not inject gateway credentials.
3. After the first production deploy, deploy once more if AI Gateway variables were not present during the first, then run a sample brief end to end and save it to verify the log.

See `SUBMISSION.md` for the hackathon entry text and checklist.
