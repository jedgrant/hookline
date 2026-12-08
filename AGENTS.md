# Hookline project context

Hookline is a local-first video planning application with an optional shared Firebase workspace. Read [the project status and setup guide](README.md#project-status) when starting a new session. It records the latest verified checks, the live Firebase access blocker, and the next steps for the prototype.

Jed wants to direct development, Firestore edits, and deployments from the ChatGPT desktop app. Run the project commands on his behalf when access is available. If a live operation fails, report the command and the observed failure so the next session can distinguish connectivity, authentication, and project permissions.

## Interface conventions

- All screens use React and the shadcn/ui components in `src/components/ui`. Reuse the application controls in `src/components/shared.tsx` for fields, selects, cards, actions, and headings.
- Use Lucide icons consistently. Icon-only controls need accessible labels and tooltips.
- Use Sonner for action feedback: compact success notices, contextual Undo, persistent actionable errors. Routine autosaves only update the workspace sync status.
- Use the TipTap React editor for rich idea descriptions. Preserve stored TipTap JSON and legacy descriptions.
- Write application code in TypeScript with strict checking. Edit `src/core` for controller/model/Firebase behavior and `functions/src` for callable Functions. JavaScript in `public` and `functions/index.js` is generated.
- Design for a compact business app: prioritize scanning and efficient use of space over airy layouts. Cards, selection rows, and explanatory dialogs should use tight spacing by default.
- Keep related titles and body text together with no added margin/gap and compact line-height. Use 8–12px between distinct groups, typically 12px card padding and 16–20px dialog padding. Do not restore the former 6px title/body gaps or 20px gaps between small content groups.
- Keep secondary card actions in a three-dot menu aligned with the title; use a small bottom tag. Selection cards use whole-card selection, a checkmark, and a separate question-mark help button. Preserve keyboard access, focus visibility, and usable icon hit targets while making layouts compact.
- Keep colors, typography, and layout tokens in `src/styles.css`. Build generated `public/ui.js` and `public/style.css` with `npm run build`; do not hand-edit them.
- Preserve the existing Firestore record format and pending-write behavior when changing the interface. Run `npm run check` and browser checks for affected routes.
