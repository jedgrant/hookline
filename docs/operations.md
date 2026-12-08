---
title: Operations
summary: Firebase setup, workspace admin scripts, emulators, deploys. Read before any live operation.
---

# Operations

Firebase project: `hookline-composer`. Workspace id: `default`. All records live under `workspaces/default/records`.

## Commands at a glance

| Task | Command |
| --- | --- |
| Run locally (no Firebase needed) | `npm run dev` then open http://127.0.0.1:5173 |
| Type-check, build and test | `npm run check` |
| Firestore rules tests (Firebase CLI + Java) | `npm run test:firestore` |
| Local emulators | `npm run emulators`, open http://localhost:15000/?emulators=1 |
| Refresh the 7-day preview | `npm run deploy:preview` |
| Deploy rules + preview | `npm run deploy:workspace` |
| Deploy the AI function | `firebase deploy --only functions --project hookline-composer` (see [ai.md](ai.md)) |

If a live operation fails, record the exact command and the failure so the next session can tell connectivity, authentication and permission problems apart.

## Workspace administration

These commands use `gcloud auth application-default print-access-token` internally and never print access tokens. They are fixed to `hookline-composer` and `workspaces/default`.

```sh
npm run workspace:inspect
npm run workspace:seed
npm run workspace:invite -- teammate@example.com
```

`workspace:seed` writes the starter records and seed marker atomically with creation preconditions, refuses an existing unseeded workspace containing records, and skips a workspace with a seed marker. `workspace:invite` first checks membership and pending invitations. It creates an invitation document; it does not send email. There are no credentials in the hosted app or repository beyond Firebase's public client configuration.

## Enable the shared workspace

1. In Firebase project `hookline-composer`, create the **(default)** Cloud Firestore database in your chosen permanent region. In Authentication → Sign-in method, enable **Google** and **Email/Password → Email link**. Add the hostname of the preview you use under Authentication → Settings → Authorized domains.
2. Bootstrap the first teammate in Firestore. Create document `workspaces/default/invites/YOUR_LOWERCASE_EMAIL` with a string field `email` containing the same address. The full email address is the document ID. Existing UID-based membership documents also work. Every invited teammate has the same editing permissions for this POC.
3. From the project directory run `npm run test:firestore` (Firebase CLI and Java required), then `npm run deploy:workspace`. The deployment command checks the app, deploys the database rules to the **project-wide default database**, and updates the seven-day prototype Hosting channel. Hosting channels share this database. Use `npm run deploy:preview` for subsequent UI-only changes.
4. Open the preview and select **Sign in**. Continue with Google or request an email sign-in link. Use your invited address. The first successful sign-in consumes its invitation and creates a membership document. Use **Team → Send invitation** to invite another verified address.
5. Check with two browser profiles. Add an idea in one, develop it, then edit two different beat fields concurrently. Both profiles should show both edits after **Synced**. Reload both, and confirm the edits remain. Removing `workspaces/default/members/UID` in the console revokes further access. Remove any outstanding invitation to the same address as well.

## Local Firebase testing

Run `npm run emulators` and open http://localhost:15000/?emulators=1. The database and sign-in use the demo project on local ports 18080 and 19099. Add the first invitation using the Emulator UI on port 14000. The CLI prints local email-action links. The browser downloads its Firebase SDK from Google's CDN. The ordinary file preview works independently of these services.

## Resume notes from the prototype phase

Network and project access are now verified. `firebase firestore:databases:list --project hookline-composer` initially failed inside the restricted sandbox with `Failed to make request`; running with approved network access succeeded. The initial ADC read of `workspaces/default` returned 404 while its records, members, and invites collections were empty. Seeding subsequently created the parent and records.

The first emulator attempt failed with sandbox `listen EPERM`. With port permission, the original ports were genuinely occupied by WritingHabit's emulator. Hookline now uses isolated ports, and its emulator suite passes without stopping WritingHabit.

- Jed confirmed the owner Google address; its bootstrap invitation is ready. Sign in with Google or an email link to redeem it.
- At Jed's request, a dedicated email/password test identity, `hookline-test-20261208@example.test`, was created and administratively marked verified for testing. Its private credentials are in `/tmp/hookline-test-credentials.json` (mode 0600), outside the repository. This synthetic identity does not test email delivery or verification.
- Browser password sign-in, invitation redemption, realtime updates, concurrent field merging, and reload persistence passed with the test identity. Temporary script edits were restored. Google/email-link delivery and two independent profiles still require separate verification.
- Use `npm run deploy:preview` to refresh the seven-day preview. Hosting is configured to revalidate assets; the HTML also versions asset URLs to bypass previously cached scripts.
