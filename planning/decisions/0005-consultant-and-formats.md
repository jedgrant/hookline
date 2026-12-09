# 0005 Consultant panel and content formats

Date: 2026-12-09. Status: accepted (Jed's request).

**Context.** Jed didn't love how AI showed up (buttons scattered per section). He asked for one consultant on every page that knows the page and overall progress, gives recommendations in a chat he can accept or discard, asks why on a discard and remembers it, and keeps sections compact once a choice is made. He also asked for formats (carousel, reel, long form…) because each needs different content.
**Decision.** A right-hand consultant panel replaces the per-step check panels. Built-in recommendations show instantly with no tokens; Claude (`consult` kind, 3,000 max tokens) runs only on an explicit ask. Recommendations are typed data applied through a whitelist. Discard reasons go into `prefs.reasons` (short, last 8) and taste counters. Formats: Short video (default), Carousel, Long-form video, Text post, stored as `contentFormat`; the existing `format` field stays the aspect ratio so records need no migration. Slides, sections and paragraphs reuse the beats list.
**Consequences.** One place for AI help; pages are single-column and calmer. Old videos read as Short video. More formats (Story, Thread, Newsletter) can be added to `library.formats` with a `unit` and flags. The panel narrows the main column on screens under ~1400 px; it can be closed and the choice is remembered.
