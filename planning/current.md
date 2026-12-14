# Current plan

Updated 2026-12-08. Lead: Claude. Branch for this work: `claude/project-thread-61kjvp`.

Status values: `todo`, `claimed (<agent>)`, `review`, `done`.

## In progress

| # | Task | Owner | Status |
| --- | --- | --- | --- |
| 1 | Merge the redesign branch into `main` (baseline import + redesign) | Jed to approve | review |
| 2 | Deploy the `assist` function with `ANTHROPIC_API_KEY` set | Jed (secret), Claude (deploy steps) | todo |
| 3 | Live test of Claude suggestions on the preview (directions, hooks, script, caption, plan feedback) | Claude | todo |
| 4 | Point Codex at GitHub `main` instead of the unversioned local folder | Jed | todo |

## Next up

| # | Task | Owner | Status |
| --- | --- | --- | --- |
| 5 | Home: "Blocked" state and reasons on cards | open | todo |
| 6 | Ideas: Claude-backed "Suggest angles" (built-in exists) | open | todo |
| 7 | Make: Claude script feedback (`askReview` for script) | open | todo |
| 8 | Seed config editable in Account (channel, audience, goals) instead of code | open | todo |
| 9 | Browser test suite (Playwright) for the main flow | open | todo |
| 10 | Streaming Claude answers with Stop (plan: [streaming-and-research.md](streaming-and-research.md), phases S1–S3) | Claude | todo, waiting on Jed's decisions |
| 11 | Research: analyze creators' videos and grow the library (same plan, phases R1–R5) | Claude | todo, waiting on Jed's decisions |

## Done

- 2026-12-09 Consultant panel on every page (accept / pass with remembered reasons, Claude `consult` kind with built-in fallback), Formats (Short video, Carousel, Long-form, Text post) that change Make and Post, compact Plan sections (Claude).

- 2026-12-09 Token safeguards (model lock, caps, rate limits, caching) and learned taste with an Account view (Claude).

- 2026-12-09 Composable video library (4 purposes, 17 approaches, 9 hook styles, 7 filming styles) and shot library (24 shots, Learn this shot panel, glossary), built-in and Claude (Claude).
- 2026-12-09 Approaches Relatable moment and Drop in (Claude).

- 2026-12-08 Redesign: Home/Ideas/Videos nav, ⌘K search, New video directions, Plan → Make → Post workspace, Plan/Script checks, built-in suggestions, Claude assist layer with fallback (Claude).
- 2026-12-08 Docs and planning folders, AGENTS.md / CLAUDE.md rules (Claude).
