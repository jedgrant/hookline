# 0002 Plan → Make → Post replaces six tabs

Date: 2026-12-08. Status: accepted (Jed approved the redesign).

**Context.** The video workspace had six tabs (Plan, Script, Shots, Brief, Package, History) and navigation had five top-level items, which overloaded new users.
**Decision.** Three steps (Plan, Make, Post) with Brief and History in the header; nav is Home / Ideas / Videos + ⌘K search. The stored 8-stage model stays; `phase()` groups it.
**Consequences.** No data migration. Old routes and tab names alias to the new ones. `nextStep()` is the single place that decides what the user should do next.
