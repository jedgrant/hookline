# 0001 GitHub is the source of truth

Date: 2026-12-08. Status: proposed (needs Jed to approve merging to `main`).

**Context.** Code existed only in a local folder without git, edited by Codex. The GitHub repo was empty.
**Decision.** Import the local folder as a baseline commit; all agents work on branches and merge through pull requests.
**Consequences.** Agents can see each other's work and history. The local folder must be synced from GitHub (`git clone` or `git pull`) before Codex edits it again.
