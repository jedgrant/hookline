# 0003 AI model and fallbacks

Date: 2026-12-08. Status: accepted (Jed's choice of model and effort).

**Decision.** In-app AI uses `claude-opus-5-5` at medium effort through one callable Firebase Function, `assist`, with structured JSON output per kind. Built-in rules in `src/core/assist.ts` back every AI action and run whenever Claude is unavailable, off, or fails.
**Consequences.** The app works fully without AI or network. Model and effort are Functions params, so they can change without a code change. A monthly per-workspace cap limits cost.
