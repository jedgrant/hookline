---
title: Design system
summary: Tokens, spacing rules and component conventions. Follow these for any UI change.
---

# Design system

Tokens live in `src/styles.css`. Font Inter; primary purple `#5B3FD6`. Generated `public/style.css` comes from `npm run build`; never hand-edit it.

## Tokens added for the redesign

| Token / class | Use |
| --- | --- |
| `--ai-surface`, `--ai-border`, `--ai-ink` | Suggestion and check panels (`.ai-panel`, `.ai-label`) |
| `--good`, `--warn` | Check statuses |
| `.step-current` | Active step in the Plan / Make / Post nav |

## Components

- React + shadcn/ui in `src/components/ui`. App-level controls (fields, selects, cards, headings, `AiLabel`, `CheckList`) in `src/components/shared.tsx`. Reuse before adding.
- Lucide icons. Icon-only controls need an accessible label and a tooltip.
- Sonner toasts: compact success, contextual Undo (8s), persistent actionable errors. Routine autosaves only update the sync status.
- TipTap for rich idea descriptions; preserve stored TipTap JSON and legacy text.

## Spacing (compact)

- Related title and body: no added gap, compact line-height.
- 8–12px between distinct groups; 12px card padding; 16–20px dialog padding.
- Secondary card actions in a three-dot menu beside the title; small tag at the bottom.
- Selection cards: whole-card click, checkmark, separate "?" help button. Keep keyboard focus visible and hit targets usable.
- Check at 390px width: no page-level horizontal overflow.
