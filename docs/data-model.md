---
title: Data model
summary: Firestore record shapes, the 8-stage video status, and sync/merge rules.
---

# Data model

Types live in `src/core/types.d.ts`. That file is the source of truth; this page explains intent.

## Records

One Firestore document per video, idea, analogy or concept under `workspaces/default/records`, plus one Focus record. Never change the stored record format without a migration plan in `planning/decisions/`.

- **Video**: title, audience, takeaway, goal, topic, approach, hook, hook `options`, beats (stable ids), per-platform packages (caption, cover, Shorts title, schedule, link), `stage`, `blocked`, editor notes, optional `analogyId` + `analogyApplication`, optional `review` (a saved `CheckReport`, source "Built-in" or "Claude").
- New optional video fields (Dec 9, 2026): `purpose`, `hookStyle`, `filmingStyle`, `optionStyles` (style per hook option), `shotNotes`. Beats gain optional `direction`, `shotSource`, `shotReason`; `shot` now stores a library id such as `D1` (old names like "Face to camera" still resolve). No migration needed.
- Dec 9, 2026 (later): `contentFormat` (a `library.formats` name; missing means Short video) and `consult` (consultant chat, last 12 messages, each with recs `{kind, value, label, why, status, reason}`). `format` stays the aspect ratio. A Carousel or Text post reuses beats as slides or paragraphs. No migration needed.
- Ideas may carry `concept` (a saved New video concept: format, structure, 3 hooks with cover text, picked hook, beat lines). "Start from this concept" builds the video from it.
- **Idea**: title, type (Idea, Analogy, Series), TipTap JSON description + plain text, notes.
- **Beat**: id, name, timing, spoken line, on-screen text, shot, audio, source, status (empty, drafted, reviewed).

## Stages and phases

The stored `stage` keeps the original 8 values (Idea → Planning → Scripted → Ready to film → Filmed → Edited → Scheduled → Posted). The UI groups them with `phase(v)` in `src/core/model.ts`:

| Phase | Rule |
| --- | --- |
| Plan | No approach, hook or beats yet |
| Make | Stage is Planning, Scripted or Ready to film |
| Post | Filmed, Edited or Scheduled |
| Posted | Posted |

`nextStep(v)` returns the single next thing to do and which step (Plan/Make/Post) it lives in. Home, the board and the workspace all use it, so change it in one place.

## Synchronization

The app stores one document per video, idea, analogy, or concept under `workspaces/default/records`, plus one Focus record. A video holds its beats and per-platform packages. Transactions merge changed fields against the latest server document. Stable beat IDs allow concurrent changes across fields and beats. Changes to the same scalar field follow commit order. Archived items and removal markers preserve shared data. New writes carry creator and last-editor metadata.

Local preview data stays local. Entering the shared workspace loads its records and starts a realtime listener. Changes waiting for confirmation are retained in browser storage under the signed-in UID. The app shows sync status and offers a retry after failure. A full shared workspace requires online sign-in and an initial Firestore read. The concept generator available in this build uses sample data. No AI credentials or Functions deployment are needed.
