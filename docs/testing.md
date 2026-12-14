---
title: Testing
summary: What to run before finishing a change, and how the tests are built.
---

# Testing

| Check | Command | When |
| --- | --- | --- |
| Types, build, all tests | `npm run check` | Every change (44 tests as of Dec 14, 2026) |
| One test file | `node --import tsx --test tests/ui.test.jsx` | While fixing |
| Firestore rules | `npm run test:firestore` | Rules or membership changes |
| Browser check | `npm run dev`, then Playwright or a browser at desktop and 390px | Any UI change |

## How tests work

- `tests/*.test.cjs` load the generated `public/*.js` globals inside `vm` contexts, in the same order as `index.html`. Add new core scripts to those load lists.
- `tests/ui.test.jsx` renders React screens against the store.
- Re-run only failing tests while fixing; run the full suite before committing.
- Browser checks: no console errors, no horizontal overflow at 390px, keyboard focus visible.
