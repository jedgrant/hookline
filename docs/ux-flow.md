---
title: UX flow
summary: Screens, navigation and the Plan → Make → Post workspace, with the code that renders each.
---

# UX flow

## Signed out

On the hosted app, nobody sees the workspace until they sign in: `App` shows only the sign-in screen ("You're signed out") when there's no cloud session (Jed, Dec 14). The local demo preview only runs when the built files are opened directly (`file:`), which is what the tests use.

## Navigation

Sidebar: **New video** button, **Search** (⌘K / Ctrl+K), then **Home**, **Ideas**, **Videos**. Account and Team sit at the bottom with the **Suggestions: on/off** toggle. Old hashes still work: `#Ideate`→New, `#Ideabank`→Ideas, `#Pipeline`/`#Calendar`→Videos, and video tabs Script/Shots→Make, Package→Post (`src/core/controller.ts`).

| Screen | Purpose | Code |
| --- | --- | --- |
| Home | One suggested pick ("Make this video", "Show another", "Something else"), Keep going (each video's next step + progress), This week, From your ideas + quick capture | `Home` in `src/pages.tsx` |
| New video | Type what it's about, optionally pick a kind (Teach, Opinion, Story, Show), choose a goal, "Give me 3 concepts" → 3 filled-in concepts (format, kind, structure, filming, 3 hooks to pick from, every beat written) → "Start with this concept", or "Start blank". No consultant panel on this page. | `NewVideo` in `src/pages.tsx` |
| Ideas | Quick capture, filters (Ready to make, Needs an angle, type), readiness badge, "Suggest angles", one main action per card | `Bank` in `src/pages.tsx` |
| Videos | Board (Plan / Make / Post / Posted), Calendar (drag to schedule), List; filters in a disclosure | `Videos`, `CalendarView` in `src/pages.tsx` |
| Video workspace | Three steps; opens on the step `nextStep()` points to | `src/video.tsx` |

## Consultant panel

Right-hand panel on every page (open by default on wide screens, a "Consultant" button on narrow ones; the choice is remembered). Top: where things stand (format, step, next step, "n/7 ready"; tap for the step's checklist with one-click fixes). Middle: chat with recommendation cards (Use this / Not this, then an optional "why"). Bottom: "Suggest for this page" (or "Ask Claude about this page" when signed in) and a message box. With Suggestions off it shows only the checklist.

## Video workspace

Single column; checks live in the consultant panel. Sections collapse once decided: after an approach is picked only its card shows ("Show other approaches"), and after a hook is set the styles and options hide ("Show other hooks").

- **Plan**: The idea (title, who it's for, takeaway, goal, topic, **Format**) → How you'll tell it (purpose chips, recommended approaches) → Your hook (style chips, labeled options, steer, new options). Analogy and Platforms & dates (incl. aspect ratio) are collapsed.
- **Make** depends on the format (`library.formats`): Short video and Long-form get filming style, "Suggest shots", a runtime bar (30 s or 10 min), beat or section cards and a shoot list; Carousel gets slide cards (headline, body text, visual) and a "5–10 slides" meter; Text post gets paragraph cards and a character count. "Draft empty …", Mark designed / Mark filmed.
- **Post**: caption (all platforms or per platform), "Draft caption from script", production (raw footage, final cut or exported slides; not for text posts), cover (video formats only), "Schedule <next open slot>", per-platform time and link.
- Header: Brief (printable) and an overflow menu (History, Archive). "Video details" holds blocked reason and editor notes.

## Copy rules

Plain verbs on buttons ("Use this", "Make this video"). Say what the user gets, not how it works. Label AI output with the small sparkle `AiLabel` and the source (Built-in or Claude).
