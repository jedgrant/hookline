---
title: Video and shot library
summary: The composable library (purpose, approach, hook style, filming style, shots, glossary) and how picking works.
---

# Video and shot library

A video combines four independent choices plus the goal. They are tags that combine, not a tree, because many approaches serve more than one purpose.

| Choice | Required | Where it lives | Where it's picked |
| --- | --- | --- | --- |
| Purpose: Teach, Opinion, Story, Show | No (filter) | `src/core/library.ts` → `purposes` | New video chips, Plan chips |
| Approach (structure, 17) | Yes | `src/core/workspace.ts` → `approaches` (each tagged `purposes`, `hookStyles`, `filming`) | Plan |
| Hook style (9) | Defaulted from approach | `library.ts` → `hookStyles` (each has a built-in `write()`) | Plan, "Style" chips on the hook |
| Filming style (7) | Defaulted from approach | `library.ts` → `filmingStyles` | Make, top of the step |
| Shot (24, ids A1–F4) | Per beat | `library.ts` → `shotList` | Make, per beat; "Suggest shots" |
| Format: Short video, Carousel, Long-form video, Text post | Yes (default Short video) | `library.ts` → `formats` (platforms, unit, needs shots / on-screen text / production, targets, aspect) | Plan, "The idea" |

Format decides what Make asks for. Its `unit` names the pieces (beat, slide, section, paragraph); the data is the same list of beats. Format fit per approach is `formatFit` in `src/core/assist.ts`; it ranks with taste.

Goal ranking for approaches is `goalFit` in `src/core/assist.ts` (editorial, not measured).

## How the built-in rules compose

- `directions(about, goal, purpose?)` picks the best approach per *different* purpose (or three approaches within a chosen purpose), writes a hook in the approach's first hook style, and a beat plan (`beatLine`) for every beat. Using a direction carries purpose, hook style, filming style and the beat plan (as drafts to review) into the video.
- `hookChoices(v)` gives one hook per style: chosen style first, then the approach's styles.
- `planShots(v)` assigns a shot per beat: hook and ending by position, establishing after the hook, otherwise keyword + filming-style scoring, then a variety pass (no same framing and angle back to back, no long runs of face shots). It fills the shot template; unknown slots stay as `[placeholders]`.
- `purposeCheck` adds one Plan check per purpose; `shotNotes` adds sequence warnings to the Script check.

## Learn this shot and glossary

Every shot carries its panel content: summary, why it matters, how to get it on a phone, an example, common mistakes, shots it pairs with, and glossary terms. `src/components/shot-learn.tsx` renders the panel (`UI.learn` = shot id, `term:<id>`, or `glossary`). No AI is involved.

## Adding to the library

- New approach: add it to `approaches` in `workspace.ts` with all tags, add it to `goalFit` where it fits, and use beat labels that `beatLine` knows (or add lines for new labels). Keep the first beat named "Hook" so the hook syncs into the script.
- New hook style: add it to `hookStyles` with a `write()` whose output passes the tension regex in `assist.ts`.
- New shot: add an `S(...)` entry; keep ids stable because they are stored on beats. Legacy shot names map through `legacyShots`.
- Claude receives the same ids (`libraryBrief()` in the controller) and its output is rejected if it names anything outside the library.
