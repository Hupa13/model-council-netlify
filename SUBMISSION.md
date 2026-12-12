# Netlify Unwrapped submission — Model Council

- **App name:** Model Council
- **One-line description:** A morning work tool where OpenAI, Claude, and Gemini independently review one team decision, then reconcile consensus, disagreement, risks, and next actions into a revisitable decision log.
- **Track and theme:** Track 2 — Work tools
- **Featured primitives:** Netlify AI Gateway powers three independent provider reviews plus chair synthesis in one Function, with no provider accounts or keys; Netlify Database stores the opt-in public decision log that teams reopen each morning.
- **Live site URL:** _to be added after the production deploy_
- **Code link:** _optional; add the repository URL once created_
- **Netlify team slug:** _to be added by the entrant_

## Why it fits the theme

Teams open dashboards every morning, but the expensive thing is rarely a metric — it is an unexamined decision. Model Council is built for that first ten minutes: put one decision, pull request, or blocker on the table, get genuinely independent opinions instead of one chatbot's confident average, see exactly where the models disagree, and leave with ordered next actions. The decision log turns one-off AI chats into a team memory.

## Demo script (about two minutes)

1. Open the site. Point at the three council seats and the privacy note: nothing is stored unless the author opts in.
2. Click the **Feature flag** sample. Note the brief contains evidence, delay cost, and unknowns — reviewers may only judge what is on the page.
3. Tick **Save to the public decision log** and convene the council.
4. Read the chair's headline, then the disagreement panel: this is the product. A single model would have hidden it.
5. Scroll the independent reviews — different verdicts, confidence, risks, and questions per provider, all through AI Gateway with no keys.
6. Refresh the public decision log, reopen the session just saved from Netlify Database, and note the empty-seat and fallback behaviour if a provider was unavailable.

## Privacy note

No accounts, no tracking, no stored briefs by default. Saving is explicit opt-in, the log is public, and the UI warns against secrets, credentials, customer data, and personal information before the checkbox. Briefs are treated as untrusted material in fixed server-side prompts; visitors cannot choose models, prompts, or provider parameters, and there is no generic AI proxy endpoint.

## Deployment and submission checklist

- [ ] Confirm entrant eligibility, age, and one Netlify account under the official rules.
- [ ] Create the Git repository (name and visibility still to be confirmed by the entrant) and push this project.
- [ ] Use a Netlify team on a credit-based plan with AI features enabled; do not set personal provider API keys.
- [ ] Production deploy. AI Gateway requires at least one production deploy; if gateway variables were absent on the first, deploy production again.
- [ ] Verify live: all three reviewers answer a sample, synthesis renders, an opted-in session saves, the log lists it, and reopening it works. Check Function logs and credit use.
- [ ] If a default model id is rejected live, set `MODEL_COUNCIL_OPENAI_MODEL`, `MODEL_COUNCIL_ANTHROPIC_MODEL`, or `MODEL_COUNCIL_GEMINI_MODEL` to a currently listed AI Gateway model and redeploy.
- [ ] Seed the public log with two or three genuinely run sample sessions so judges see the Database feature immediately.
- [ ] Submit in English at netlify.com/unwrapped/submit before **Monday, December 14, 2026, 11:59pm PT** (December 15, 15:59 Asia/Shanghai), with live URL, track, theme, primitives, and team slug.
- [ ] Keep the site live and free, and publish no new production deploys after the deadline until winners are announced on December 18.

## Known blockers and unverified items

- Not yet deployed: live AI Gateway calls, injected environment variables, model availability on the entrant's plan, Database provisioning, and migration application all require the entrant's Netlify login and a production deploy.
- GitHub repository not yet created; repository name and visibility are still the entrant's call, and browser sign-in was pending a verification code.
- Public demo log has no authentication, moderation, or delete path by design; opt-in copy and rate limits reduce, but do not eliminate, junk entries. Check the log before submitting.
- Free-plan credits are finite: three reviewers plus synthesis per session are capped and rate limited, but heavy judging traffic could still exhaust credits.
