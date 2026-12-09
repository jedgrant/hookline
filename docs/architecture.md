---
title: Architecture
summary: Code map, runtime load order, controller/store pattern and build pipeline.
---

# Architecture

## Code map

| Path | Responsibility |
| --- | --- |
| `src/app.tsx` | React shell, sidebar, routing to pages, ⌘K |
| `src/pages.tsx` | Home, New video, Ideas, Videos (board/calendar/list), Search, Account, Team |
| `src/video.tsx` | Video workspace: Plan, Make, Post, Brief, History |
| `src/components/shared.tsx`, `src/components/ui/` | App controls and shadcn components |
| `src/components/idea-editor.tsx` | TipTap editor |
| `src/core/types.d.ts` | All domain types |
| `src/core/model.ts` | Workflow rules: stages, `phase()`, `nextStep()`, approaches |
| `src/core/library.ts` | Purposes, hook styles, filming styles, 24 shots, glossary (global `HooklineLibrary`) |
| `src/components/shot-learn.tsx` | Shot picker, "Learn this shot" panel and glossary dialog |
| `src/core/assist.ts` | Built-in suggestions and checks (no network) |
| `src/core/controller.ts` | State, actions, routing, Claude calls with fallback |
| `src/core/workspace.ts` | Seed config (WritingHabit) and sample content |
| `src/core/cloud.ts`, `src/core/workspace-sync.ts` | Firebase auth/Firestore/Functions and field-level merging |
| `functions/src/index.ts`, `functions/prompts/` | Callable `assist` function and its prompts |
| `scripts/build.ts` | Build: esbuild per core file + bundled UI |
| `tests/` | Node tests (vm-loaded globals + React render), Firestore emulator suite |

## Runtime

`public/index.html` loads plain global scripts in order: `workspace.js` → `library.js` → `model.js` → `assist.js` → `workspace-sync.js` → `cloud.js` → `app.js` (controller) → `ui.js` (React bundle from `src/app.tsx`). Bump the `?v=` asset version in `index.html` when shipping.

The controller exposes `window.HooklineStore`: `read()`, `dispatch(act, id)`, `setField(path, value)`, `helpers`, and `assist`. Every action computes a `WorkspaceSync` diff, which drives persistence, pending writes and contextual Undo. UI components never write Firestore directly.

## Build

`npm run build` = `tsc --noEmit` (strict) → `scripts/build.ts` → Tailwind. JavaScript in `public/` and `functions/index.js` is generated; edit TypeScript only.
