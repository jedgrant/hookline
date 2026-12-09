# 0004 Token safeguards and learned taste

Date: 2026-12-09. Status: accepted (Jed's request).

**Context.** The assist function is going live. Jed wants hard limits on token spend, Opus 5.5 only (never Fable or a newer, costlier model), and suggestions that improve with use without bloating prompts.
**Decision.** Lock the model and effort in the function, cap output per kind, rate-limit per user, cap requests and tokens per month, cache static prompt blocks, and reuse identical requests for 10 minutes in the browser. Learn taste as bounded counters plus the person's own notes, summarized to 700 characters for Claude; built-in rules use the same counters.
**Consequences.** Cost per request is bounded and predictable; a runaway loop hits the per-minute limit. Taste is visible, editable and resettable. Learning is workspace-wide (shared by teammates) for now; per-person taste is a backlog item.
