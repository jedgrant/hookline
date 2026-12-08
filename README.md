# Hookline

A local-first creator planning prototype based on the December 8 product requirements and the AI-first workflow screens. The WritingHabit configuration and sample projects live in `src/core/workspace.ts`.

## Project status

Last checked December 8, 2026.

| Area | Current status |
| --- | --- |
| Creator workflow | The local prototype supports ideation, planning, scripting, production briefs, packaging, scheduling, and per-platform publishing records. Concept generation in the UI uses sample data. A separate callable implementation exists in `functions/src/index.ts`. |
| Shared workspace | Google, email-link, and password sign-in, invitation redemption, membership checks, realtime records, and retrying pending edits are implemented. Live password sign-in and invitation redemption passed. Two browser tabs synchronized concurrent edits to separate fields of one beat, and both changes survived reload. Separate-profile testing remains. |
| Firebase setup | Default Firestore database is reachable. Application Default Credentials can read/write this project. Google and email/password plus email-link sign-in are enabled. |
| Initial data | Seeded 14 records: three videos, two ideas, two analogies, six concepts, and one Focus record. Repeating the seed command made no changes. |
| Automated checks | `npm run check` passes strict TypeScript checking, the production build, and all twenty-four tests. `npm run test:firestore` passes invitation claims, member writes, outsider denial, and membership revocation. |
| Deployment | Rules deployed to the default database. [Prototype preview](https://hookline-composer--prototype-g8asyarx.web.app/?v=20261208-19) deployed December 8; expires December 15, 2026. Preview hostname is authorized for Firebase Authentication. |

### Resume the Firebase work

Network and project access are now verified. `firebase firestore:databases:list --project hookline-composer` initially failed inside the restricted sandbox with `Failed to make request`; running with approved network access succeeded. The initial ADC read of `workspaces/default` returned 404 while its records, members, and invites collections were empty. Seeding subsequently created the parent and records.

The first emulator attempt failed with sandbox `listen EPERM`. With port permission, the original ports were genuinely occupied by WritingHabit's emulator. Hookline now uses isolated ports, and its emulator suite passes without stopping WritingHabit.

- Jed confirmed the owner Google address; its bootstrap invitation is ready. Sign in with Google or an email link to redeem it.
- At Jed's request, a dedicated email/password test identity, `hookline-test-20261208@example.test`, was created and administratively marked verified for testing. Its private credentials are in `/tmp/hookline-test-credentials.json` (mode 0600), outside the repository. This synthetic identity does not test email delivery or verification.
- Browser password sign-in, invitation redemption, realtime updates, concurrent field merging, and reload persistence passed with the test identity. Temporary script edits were restored. Google/email-link delivery and two independent profiles still require separate verification.
- Use `npm run deploy:preview` to refresh the seven-day preview. Hosting is configured to revalidate assets; the HTML also versions asset URLs to bypass previously cached scripts.

### React and shadcn/ui migration

December 8: all screens now render through React and official shadcn/ui component source. This includes Home, New, Idea bank, Pipeline (board/list), Calendar, Search, Account, Team, and all six video tabs. Lucide supplies icons, Sonner supplies compact notifications, and TipTap uses a shared icon toolbar with accessible labels, tooltips, and active states. Radix-based dialogs, selects, tabs and tooltips replace custom controls and browser prompts. Mobile navigation collapses behind a menu button.

Colors, typography, spacing, borders and focus states are defined in `src/styles.css`. Components live in `src/components/ui`; shared application controls live in `src/components/shared.tsx`. `src/core/controller.ts` is the state/action controller and exposes a subscribed store; it no longer generates or replaces screen HTML. Firebase schemas, pending-write queues, field merging, and existing records are unchanged. React preserves focused input elements across realtime updates.

Verified 14 routes at desktop and 390px mobile width without page-level horizontal overflow. Browser checks covered icon formatting, title validation, type filtering, local script persistence, cancellation, the structure-replacement dialog, pipeline list view, Team validation, and Account separation. Live Firestore rich-text creation, reload persistence, archive, and Undo succeeded. The temporary live test idea was archived. All 20 automated checks and the Firestore emulator suite pass. Preview assets are versioned `20261208-19`.

### Compact cards and script editing

Idea Bank cards use 12px padding, no added gap between title and description, and 8px before the type tag. They open their active linked video, or edit the idea if no active video exists. The type tag sits at the bottom; a shadcn overflow menu beside the title contains Edit, Open/New video (or analogy suggestions), and Archive. Suggested idea cards also put secondary actions in an overflow menu.

Approaches appear alphabetically in one compact column, with 12px padding and no title/body gap. Help dialogs use no heading/body gap and 12px between their explanatory groups. Clicking a card selects it; a checkmark indicates selection, and the question-mark button opens guidance independently. Script shows the selected Plan approach and its original outline, with a customization note if beat names/order differ. Beat headings are separate from quiet timing/status text. Script fields autosave; only complete, unreviewed suggested drafts expose Mark reviewed. Name/timing sit in a disclosure, with reorder/remove in the beat menu. The existing confirmation and Undo behavior for structure changes is preserved.

Strict TypeScript and all 24 tests pass. Live browser checks verified menu editing, card navigation, approach help, and cancellation of structure replacement without changing the current script.

### Creative brief, approaches, and linked analogies

The Plan tab starts with working title, audience, angle, and viewer takeaway. Ten approaches offer descriptions, when-to-use guidance, original examples, and distinct script outlines: Educational, Hot take, Problem → solution, Story, Before → after, Myth busting, Checklist, Comparison, Behind the scenes, and Experiment. Existing Carousel scripts remain compatible, but Carousel is no longer presented as a storytelling approach. Changing an existing script still requires confirmation and supports Undo.

Approaches are practical starting structures, not a measured ranking. Reference guidance: [TikTok storytelling frameworks](https://ads.tiktok.com/business/en-US/blog/get-creative-6-storytelling-frameworks) and [short-video creative guidance](https://ads.tiktok.com/business/en/blog/tiktok-short-video-best-practice). Explanations and examples in the app are original editorial content.

Videos store an optional `analogyId` referencing an Idea Bank record, plus `analogyApplication` for the connection specific to that video. The linked record supplies its current title, rich description, and notes; Edit analogy opens the shared record editor. Missing and archived records are explained without silently replacing the reference. Earlier free-text `analogy` values remain visible. The Idea Bank editor now has a separate notes/examples field. New optional video fields are `audience` and `takeaway`; existing records require no migration.

Strict type checking and all 22 tests pass, including all approach structures, replacement confirmation, analogy ID resolution, edits, archiving, unlinking, and serialization. The deployed desktop/mobile Plan layout, approach guide dialog, and stored analogy choices were verified. Live user content was not used for a destructive test.

### TypeScript and spacing hierarchy

December 8: application screens, shared controls, TipTap editor, state controller, workflow model, Firebase synchronization, build script, and callable Function source use TypeScript. Strict checking is required by the build. Domain types live in `src/core/types.d.ts`; generated browser JavaScript preserves the existing record format and runtime behavior.

Related titles and descriptions use a 6px gap (`copy-group`); tags and actions sit outside that group with 20px separation. Section descriptions follow the same hierarchy across New, Account, Team, and video screens. The deployed Idea Bank was visually checked at desktop and mobile widths without horizontal overflow. All 20 tests and the Firestore emulator access checks pass.

### Action feedback and account navigation

Team contains invitations; Account shows the current identity and sign-out. Invitations validate addresses, prevent duplicate submissions, keep the entered address, and display persistent sending/success/error feedback. Partial success (invitation created, email delivery request failed) is reported explicitly. Sign-out failure keeps the shared session, and unsaved changes block sign-out.

Explicit content actions show a compact Sonner loading toast until Firestore confirms them, then success. Routine success toasts dismiss after four seconds; actions with Undo allow eight seconds. Errors remain until dismissed. Routine field saves use the sidebar status only. The former global Undo button is replaced by a contextual action such as **Undo archive**, **Undo beat removal**, or **Undo structure change**. This reverses that action’s changed fields, not navigation or unrelated edits. Undo history is in memory and clears on reload or sign-out. Browser validation, sign-out/sign-in confirmations, and archive/undo were verified on the preview; invitation success/failure and duplicate-send behavior are covered by automated tests without sending test email to real recipients.

### Navigation language

**New** starts a video, **Idea bank** collects ideas for later, and **Pipeline** tracks videos in progress. New is available from the sidebar, Home, and Pipeline. Adding to the idea bank is confined to that page (suggestions can also be saved there). The Home Pipeline section shows active videos sorted by their next deadline; **Open pipeline** opens the full board. Old `#Ideate` links still open New.

### Idea bank editing

Add idea opens an in-app dialog instead of a browser prompt. Every entry has a title, an Idea Type (Idea, Analogy, or Series), and a TipTap rich-text description. Edit reopens the same entry. The labeled Idea Type dropdown filters cards; source metadata such as Typed/Sample is no longer displayed. Series is currently a classification for planning related videos, not an episode-management system.

TipTap JSON and searchable plain text are stored with each record. Legacy angle/notes are loaded into the editor without changing existing records until saved. Drafts stay outside the main screen so realtime refreshes do not erase typing. Explicit Save shows pending, success, or failure feedback through the existing sync queue. Cancel discards the draft. Card previews render only supported, escaped formatting.

The editor source is `src/components/idea-editor.tsx`. It uses TipTap React, shadcn Dialog/Toggle/Tooltip components, and Lucide icons. JSON descriptions remain compatible with records from the previous editor. The application bundle includes TipTap for offline/local loading; there is no runtime editor CDN dependency.

### Workspace administration

These commands use `gcloud auth application-default print-access-token` internally and never print access tokens. They are fixed to `hookline-composer` and `workspaces/default`.

```sh
npm run workspace:inspect
npm run workspace:seed
npm run workspace:invite -- teammate@example.com
```

`workspace:seed` writes the starter records and seed marker atomically with creation preconditions, refuses an existing unseeded workspace containing records, and skips a workspace with a seed marker. `workspace:invite` first checks membership and pending invitations. It creates an invitation document; it does not send email. There are no credentials in the hosted app or repository beyond Firebase's public client configuration.

### Code map

| Path | Responsibility |
| --- | --- |
| `src/app.tsx`, `src/pages.tsx`, `src/video.tsx` | React shell, main pages, and video workflow screens |
| `src/components/ui`, `src/components/shared.tsx`, `src/styles.css` | shadcn components, shared app controls, and design tokens |
| `src/components/idea-editor.tsx` | TipTap editor and icon toolbar |
| `src/core/controller.ts`, `src/core/model.ts` | Subscribed state/action controller and workflow model |
| `src/core/workspace.ts` | WritingHabit configuration and sample content |
| `src/core/cloud.ts`, `src/core/workspace-sync.ts` | Authentication, Firestore access, and merging workspace changes |
| `firestore.rules`, `firebase.json` | Database access rules, Hosting, and emulator configuration |
| `tests/` | Prototype and synchronization tests plus the separate emulator suite |

## Open the prototype

The built assets in `public` can be opened directly or served with `npm run dev` (Python 3), then visited at http://127.0.0.1:5173. Local mode requires no Firebase setup. Local changes are specific to the browser and origin.

For development, run `npm ci`, edit TypeScript files in `src` or `functions/src`, then `npm run build`. The build runs strict TypeScript checking and generates the JavaScript in `public`, `functions/index.js`, and `public/style.css`. Do not hand-edit generated assets. `npm run typecheck` checks types alone. Both deployment scripts run `npm run check` before uploading; that command type-checks, builds, and runs the controller/model/synchronization and React rendering tests with Node 22. `npm run test:firestore` checks access rules separately.

Use **New** to enter a working title and start a video in Pipeline, or choose a suggested idea. Use **Idea bank → Add idea** to collect ideas for later; **New video** on a saved idea starts the same workflow. Choose an approach and hook in **Plan**. Draft or type each beat in **Script**, then fill its spoken line, on-screen text, shot, audio and source. The printable **Brief** includes the shoot checklist. Confirm filming, enter the final cut, and confirm editing. In **Package**, fill the platform captions, Shorts title and cover, then schedule and record each published link independently. **Pipeline**, **Home** and **Calendar** all open the same video.

## Enable the shared workspace

1. In Firebase project `hookline-composer`, create the **(default)** Cloud Firestore database in your chosen permanent region. In Authentication → Sign-in method, enable **Google** and **Email/Password → Email link**. Add the hostname of the preview you use under Authentication → Settings → Authorized domains.
2. Bootstrap the first teammate in Firestore. Create document `workspaces/default/invites/YOUR_LOWERCASE_EMAIL` with a string field `email` containing the same address. The full email address is the document ID. Existing UID-based membership documents also work. Every invited teammate has the same editing permissions for this POC.
3. From the project directory run `npm run test:firestore` (Firebase CLI and Java required), then `npm run deploy:workspace`. The deployment command checks the app, deploys the database rules to the **project-wide default database**, and updates the seven-day prototype Hosting channel. Hosting channels share this database. Use `npm run deploy:preview` for subsequent UI-only changes.
4. Open the preview and select **Sign in**. Continue with Google or request an email sign-in link. Use your invited address. The first successful sign-in consumes its invitation and creates a membership document. Use **Team → Send invitation** to invite another verified address.
5. Check with two browser profiles. Add an idea in one, develop it, then edit two different beat fields concurrently. Both profiles should show both edits after **Synced**. Reload both, and confirm the edits remain. Removing `workspaces/default/members/UID` in the console revokes further access. Remove any outstanding invitation to the same address as well.

## Local Firebase testing

Run `npm run emulators` and open http://localhost:15000/?emulators=1. The database and sign-in use the demo project on local ports 18080 and 19099. Add the first invitation using the Emulator UI on port 14000. The CLI prints local email-action links. The browser downloads its Firebase SDK from Google's CDN. The ordinary file preview works independently of these services.

## Data and synchronization

The app stores one document per video, idea, analogy, or concept under `workspaces/default/records`, plus one Focus record. A video holds its beats and per-platform packages. Transactions merge changed fields against the latest server document. Stable beat IDs allow concurrent changes across fields and beats. Changes to the same scalar field follow commit order. Archived items and removal markers preserve shared data. New writes carry creator and last-editor metadata.

Local preview data stays local. Entering the shared workspace loads its records and starts a realtime listener. Changes waiting for confirmation are retained in browser storage under the signed-in UID. The app shows sync status and offers a retry after failure. A full shared workspace requires online sign-in and an initial Firestore read. The concept generator available in this build uses sample data. No AI credentials or Functions deployment are needed.
