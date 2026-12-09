---
title: AI
summary: How suggestions work: built-in rules first, Claude Opus 5.5 (medium effort) as an optional upgrade.
---

# AI

## Two layers

1. **Built-in** (`src/core/assist.ts`): deterministic rules, no network, always available. Directions from a sentence, hook options, plan check, script check, beat drafts, captions, cover text, next open slot, idea readiness and angles, Home pick.
2. **Claude** (`functions/src/index.ts`): used only when the user is signed in to the shared workspace, the function is deployed, and **Suggestions** is on. `canAskClaude()` in the controller decides.

Every Claude action maps to a built-in action (`claudeActions` in `src/core/controller.ts`). If the call fails, times out, refuses or returns invalid JSON, the controller runs the built-in action and shows a short notice. Never add a Claude feature without a built-in fallback or a manual path.

| Kind | Built-in fallback | Used for |
| --- | --- | --- |
| `directions` | `directionsLocal` | 3 composed concepts (purpose, approach, hook style, filming style, angle, beat plan) |
| `suggestHooks` | `rehook` | New hook options |
| `draftScript` | `draftScriptLocal` | Draft empty beats |
| `draftCaption` | `draftCaptionLocal` | Caption from the script |
| `planShots` | `planShotsLocal` | One library shot per beat, with direction and reason |
| `askReview` | built-in plan check stays visible | "Get Claude's feedback" on a plan |

## Model settings

- Model: **`claude-opus-5-5`**, effort **medium** (Jed's decision, see `planning/decisions/0003-ai-model.md`). Override with Functions params `ANTHROPIC_MODEL` / `ANTHROPIC_EFFORT`.
- SDK: `@anthropic-ai/sdk`, `client.beta.messages.create` with `output_config: {effort, format: {type: "json_schema", schema}}`, `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`. Thinking is on by default for this model; do not send a `thinking` budget. Check `stop_reason === "refusal"`.
- One JSON schema per kind in `functions/src/index.ts`; the client validates shapes again before using them.
- Secret: `ANTHROPIC_API_KEY` (Firebase Functions secret). Never put keys in the client or repo.
- Cost guard: membership check plus a monthly cap per workspace, `MONTHLY_GENERATION_LIMIT` (default 300).

## Prompts

`functions/prompts/system.txt` plus one file per kind. Keep prompts short, original and specific to short-form video. Change a prompt and its schema together.

## Deploy

```sh
cd functions && npm ci && cd ..
firebase functions:secrets:set ANTHROPIC_API_KEY --project hookline-composer
firebase deploy --only functions --project hookline-composer
```
