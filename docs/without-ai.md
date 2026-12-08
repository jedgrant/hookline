---
title: Working without AI
summary: The rule that every feature works by hand, and how to check it.
---

# Working without AI

A person must be able to do everything in Hookline without Claude. Suggestions help; they never block.

## Rules for every feature

- Every AI output lands in a normal, editable field. Nothing AI-written is locked or hidden.
- Every AI button has a manual path next to it (type it, pick from the list, "Start blank").
- Built-in suggestions (`src/core/assist.ts`) cover each Claude action. With Suggestions off, AI panels and buttons disappear and the screens still make sense.
- Checks explain the issue in words, so the user can fix it without the one-click fix.
- No network call is required for local mode.

## How to check

1. Run locally (`npm run dev`) without signing in: Claude is unavailable, built-in suggestions show.
2. Turn **Suggestions** off in the sidebar: no AI panels; create, plan, script, package and schedule a video by hand.
3. `npm test` includes "suggestions off" and "Claude fails → built-in" cases. Add one for any new AI feature.
