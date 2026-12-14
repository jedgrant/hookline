---
title: AI
summary: How suggestions work: built-in rules first, Claude Opus 5.5 (medium effort) as an optional upgrade.
---

# AI

## Two layers

1. **Built-in** (`src/core/assist.ts`): deterministic rules, no network, always available. Directions from a sentence, hook options, plan check, script check, beat drafts, captions, cover text, next open slot, idea readiness and angles, Home pick.
2. **Claude** (`functions/src/index.ts`): used only when the user is signed in to the shared workspace, the function is deployed, and **Suggestions** is on. `canAskClaude()` in the controller decides.

Every Claude action maps to a built-in action (`claudeActions` in `src/core/controller.ts`). **Never pretend a built-in result is AI** (Jed, Dec 14):
- The app always shows whether Claude is in use (`AiStatus` in the sidebar and on New video): connected, or "Claude isn't available: <reason>" with a fix (Sign in, Turn on, Check again). `aiBlocked()` gives the reason; `checkAI()` runs a free `ping` kind (no tokens, no usage) on sign-in and when suggestions are turned on.
- When Claude isn't available, buttons say so ("Use built-in templates (no AI)") and results are badged "Built-in templates, not AI".
- When a Claude call fails, nothing changes: `UI.aiFailed` shows the reason (`aiReason()` maps function errors; the function names key, credit, model, busy and timeout problems) with Try Claude again / Use built-in templates / Dismiss. No automatic fallback.
Never add a Claude feature without a built-in fallback or a manual path.

| Kind | Built-in fallback | Used for |
| --- | --- | --- |
| `directions` | `directionsLocal` | 3 complete concepts: format, purpose, approach, filming style, angle, 3 hooks in different styles, a line for every beat |
| `suggestHooks` | `rehook` | New hook options |
| `draftScript` | `draftScriptLocal` | Draft empty beats |
| `draftCaption` | `draftCaptionLocal` | Caption from the script |
| `planShots` | `planShotsLocal` | One library shot per beat, with direction and reason |
| `askReview` | built-in plan check stays visible | Plan feedback (no button since the consultant; kept for later use) |
| `consult` | `consultLocal` | The consultant panel: a short reply plus up to 4 one-tap recommendations for the current page |

## Style rules and feedback

- Writing rules for every prompt live in `functions/prompts/system.txt`: no filler, every hook and cover text names the topic, concrete over abstract. The built-in plan check flags a hook that shares no content word with the topic (`vagueHook`).
- Every hook concept has `text` (spoken or first line) and `cover` (on-screen cover text, 6 words or fewer, same idea). Built-in hook styles each have a `cover()` writer.
- `s.prefs.rules` (max 12 × 140 chars) are the creator's confirmed style rules, editable in Account, sent first in `prefsSummary()`. Feedback anywhere (concept "More like this" notes, hook steer, consultant messages, free-text pass reasons) is checked by `ruleFrom()` (built-in, words like never/always/stop/avoid) and by Claude's `ruleSuggestion`; a match shows "Should this be a rule for all your content?" with Add as a rule / Just this time. Nothing becomes a rule without a yes.
- Claude may break a rule rarely when it's confident that clearly helps growth; it must say which and why in `ruleBreak`, shown on the concept in amber.
- `iterate` kind (7,000 max tokens, same schema as `directions`, `count: 1`, fallback `iterateLocal` → one of `variations()` in rotation): one new version of a concept per click, added after that concept and its earlier versions, guided by an optional note in the card. The prompt at the top is untouched.

## Consultant

A right-hand panel on every page (`src/components/consultant.tsx`). It knows the page, the open video (format, step, readiness checks) and the pipeline (`progressBrief()`), and shows recommendations the person can **Use** or say **Not this** to. After "Not this" it asks why with chips (Not my style, Wrong for this audience, Done it before, Too generic) or a few words; the answer is optional.

- Built-in first: with no stored message for the page, the panel shows `consultLocal()` output computed on the fly (no write, no tokens). Claude is called only when the person presses "Ask Claude about this page" or sends a message.
- Recommendations are data, never code. Kinds: approach, format, hookStyle, hook, filming, purpose, field (only `v.audience`, `v.takeaway`, `v.hook`, `v.title`), act (only draftScript, planShots, draftCaption, scheduleAll, acceptAll), open, develop, idea. `validRec()` checks every Claude rec against the library and these lists; `applyRec()` applies them through the same actions as the UI, so Undo works.
- Chat history: kept on the video (`v.consult`, last 12 messages) or in memory for other pages. Claude gets the last 6 messages trimmed to 300 characters, with each rec's label, status and reason.
- Memory: "Use" and "Not this" update the taste counters for library kinds (approach, format, hook style, filming, purpose). A reason is saved to `s.prefs.reasons` as "Passed on <label>: <reason>" (100 characters max, last 8 kept) and the last 5 go into `prefsSummary()`. A passed recommendation is never shown again in that chat.

## Model settings

- Model: **`claude-opus-5-5`**, effort **medium** (Jed's decision, see `planning/decisions/0003-ai-model.md`). Override with Functions params `ANTHROPIC_MODEL` / `ANTHROPIC_EFFORT`.
- SDK: `@anthropic-ai/sdk`, `client.beta.messages.create` with `output_config: {effort, format: {type: "json_schema", schema}}`. Thinking is on by default for this model; do not send a `thinking` budget. Check `stop_reason === "refusal"`.
- One JSON schema per kind in `functions/src/index.ts`; the client validates shapes again before using them.
- Secret: `ANTHROPIC_API_KEY` (Firebase Functions secret). Never put keys in the client or repo.
- Model lock: `ALLOWED_MODELS = ["claude-opus-5-5"]` and `ALLOWED_EFFORTS = ["low", "medium"]` in `functions/src/index.ts`. A param outside the list is ignored. No server-side model fallbacks; refusals fall back to built-in suggestions.

## Token safeguards

| Safeguard | Where | Default |
| --- | --- | --- |
| Output ceiling per kind (includes thinking) | `MAX_TOKENS` | 2,000–6,000 |
| Input size | request check | 24,000 characters |
| Per-user rate | `usage/{month}_{uid}` | 6 per minute, 60 per day (`USER_REQUESTS_PER_MINUTE`, `USER_REQUESTS_PER_DAY`) |
| Workspace requests | `usage/{month}.requests` | 300 per month (`MONTHLY_GENERATION_LIMIT`) |
| Workspace tokens | `usage/{month}.tokens` | 2,000,000 per month (`MONTHLY_TOKEN_LIMIT`); cache reads count at 10% |
| Prompt caching | system prompt and library blocks | `cache_control: ephemeral` |
| Repeat requests | browser `assistCache` | identical request reuses the answer for 10 minutes |
| Cut-off answers | `stop_reason === "max_tokens"` | treated as a failure, built-in runs |

Limits return `resource-exhausted`; the app says which limit and uses built-in suggestions. Usage per month (requests, input, output, cache-read tokens) is in Firestore under `workspaces/default/usage`.

## Learning the creator's taste

`s.prefs` (stored in the workspace's focus record) holds bounded counters `"kind:name" → [chosen, passed]` for purposes, formats, approaches, hook styles, filming styles and shots, the last 8 "why I passed" reasons from the consultant, plus "I like" / "Avoid" notes and the last 5 chosen hooks. Counters halve past 30 so recent taste wins. `liking()` moves an approach about two places at most and only after 3 observations. `prefsSummary()` turns it into at most 700 characters that every Claude request carries as `prefs`. Account → "What Hookline has learned" shows it, lets the person edit the notes, and resets the counters.

## Prompts

`functions/prompts/system.txt` plus one file per kind. Keep prompts short, original and specific to short-form video. Change a prompt and its schema together.

## Deploy

```sh
cd functions && npm ci && cd ..
firebase functions:secrets:set ANTHROPIC_API_KEY --project hookline-composer
firebase deploy --only functions --project hookline-composer
```

- `functions/.env.hookline-composer` (committed, no secrets) supplies `ANTHROPIC_MODEL` and `ANTHROPIC_EFFORT` so non-interactive deploys work.
- `functions/package-lock.json` must include every functions dependency; regenerate with `cd functions && npm install --package-lock-only --workspaces=false`.
- The callable needs public invoke on Cloud Run (the code itself rejects anyone not signed in): `gcloud run services add-iam-policy-binding assist --region us-central1 --project hookline-composer --member=allUsers --role=roles/run.invoker`.
- Keep old build images from piling up: `firebase functions:artifacts:setpolicy --project hookline-composer`.
