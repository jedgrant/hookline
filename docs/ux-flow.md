---
title: UX flow
summary: Screens, navigation and the Plan → Make → Post workspace, with the code that renders each.
---

# UX flow

## Navigation

Sidebar: **New video** button, **Search** (⌘K / Ctrl+K), then **Home**, **Ideas**, **Videos**. Account and Team sit at the bottom with the **Suggestions: on/off** toggle. Old hashes still work: `#Ideate`→New, `#Ideabank`→Ideas, `#Pipeline`/`#Calendar`→Videos, and video tabs Script/Shots→Make, Package→Post (`src/core/controller.ts`).

| Screen | Purpose | Code |
| --- | --- | --- |
| Home | One suggested pick ("Make this video", "Show another", "Something else"), Keep going (each video's next step + progress), This week, From your ideas + quick capture | `Home` in `src/pages.tsx` |
| New video | Type what it's about, optionally pick a kind (Teach, Opinion, Story, Show), choose a goal, "Show me ways to make it" → 3 directions → "Use this", or "Start blank" | `NewVideo` in `src/pages.tsx` |
| Ideas | Quick capture, filters (Ready to make, Needs an angle, type), readiness badge, "Suggest angles", one main action per card | `Bank` in `src/pages.tsx` |
| Videos | Board (Plan / Make / Post / Posted), Calendar (drag to schedule), List; filters in a disclosure | `Videos`, `CalendarView` in `src/pages.tsx` |
| Video workspace | Three steps; opens on the step `nextStep()` points to | `src/video.tsx` |

## Video workspace

- **Plan**: The idea (title, who it's for, takeaway, goal, topic) → How you'll tell it (purpose chips, recommended approaches for the goal and purpose, "See all") → Your hook (style chips, labeled options, steer, new options). Analogy and Platforms & dates are collapsed. **Plan check** panel underneath, with one-click fixes and "Get Claude's feedback".
- **Make**: filming style (with "Suggest shots" and the filming glossary), runtime bar vs 30s, "Draft empty beats", one card per beat (spoken line, on-screen text, shot), **Script check**, shoot list.
- **Post**: caption (all platforms or per platform), "Draft caption from script", cover, "Schedule <next open slot>", per-platform time and link, auto-ticking "Ready to post?" list, filming/editing confirmations.
- Header: Brief (printable) and an overflow menu (History, Archive). "Video details" holds blocked reason and editor notes.

## Copy rules

Plain verbs on buttons ("Use this", "Make this video"). Say what the user gets, not how it works. Label AI output with the small sparkle `AiLabel` and the source (Built-in or Claude).
