# Hookline

Plan short-form videos: decide what to make, plan it, make it, post it. Built-in suggestions help at every step, and Claude adds better ideas and feedback when you turn it on. Everything also works by hand.

## Quick start

```sh
npm ci
npm run dev        # builds, then serves http://127.0.0.1:5173
```

Local mode needs no Firebase or AI setup; data stays in your browser. Sign in from **Account** to use the shared workspace.

## Using it

1. **Home** suggests what to work on and shows each video's next step.
2. **New video**: write a sentence about the video, pick a goal, and choose one of three ways to make it (or start blank).
3. In the video, go through **Plan → Make → Post**. Checks under each step tell you what's missing.
4. **Videos** shows everything on a board, calendar or list. **Ideas** holds things for later. **⌘K** searches.

## For developers and AI agents

- Docs: [`docs/`](docs/README.md) (product, UX, architecture, data, AI, operations, testing)
- Plan and decisions: [`planning/`](planning/README.md)
- Agent rules: [`AGENTS.md`](AGENTS.md)
- `npm run check` type-checks, builds and runs tests.
