---
title: Plan: streaming AI with Stop, and video Research
summary: How Claude's answers will stream with a Stop button, and how a Research section will pull in creators' videos, analyze them freely and grow the library with Jed's confirmation.
status: proposed (needs Jed's decisions at the end)
updated: 2026-12-10
---

# Plan: streaming AI with Stop, and video Research

Two features Jed asked for on 2026-12-10:

1. **Streaming:** watch Claude's answer form while it works, and stop it when it's heading the wrong way.
2. **Research:** pick a creator (or several) or paste a video URL, pick a video, get a freeform analysis (story type, hooks, format or template, other ideas), and turn what's new into library items after Jed confirms each one.

Both keep the project rules: Claude Opus 5.5 at medium effort through `assist` only, built-in fallbacks for everything, token caps enforced in the function, no keys in the client.

---

## Part 1: Streaming with a Stop button

### What the person sees

- Pressing any Claude action opens a small **live panel** in place of today's spinner: a "Thinking" line that shows Claude's reasoning summary as it arrives, then the answer filling in (for concepts: "Concept 1 of 3 · hooks…", cards appearing as each one completes).
- A **Stop** button is always visible while it runs. Stop opens a one-line box, "What should it do instead?", with **Try again** and **Use built-in**. An empty note just stops.
- Finished items stay usable if stopped late (see decision S2). Nothing is written to the workspace until the person uses a result, as today.

### How it works

| Layer | Change |
| --- | --- |
| Function (`functions/src/index.ts`) | When `req.acceptsStreaming`, call `client.beta.messages.stream(...)` instead of `create`, with `thinking: {type: "adaptive", display: "summarized"}` (Opus 5.5 hides reasoning by default; the summary is what makes the wait readable). Forward events with `response.sendChunk({t: "thinking" \| "text", d})`, batched about every 150 ms. Same model lock, effort, schemas, caching and caps. |
| Stop | Client aborts with an `AbortSignal` (`httpsCallable(...).stream(data, {signal})`). The function watches `response.signal` and calls `stream.abort()`, so Anthropic stops generating within moments. |
| Client (`src/core/cloud.ts`, controller) | New `assistStream(kind, input, onChunk, signal)`; the controller keeps the old `assist()` path as a fallback when streaming isn't available. The 10-minute repeat cache stores only completed answers. |
| Partial JSON | Answers are structured JSON, so the client runs a tolerant partial-JSON parse on the text stream and renders only fields that are complete. Final validation stays exactly as today. |
| Timeouts | Streaming removes the 70 s client timeout problem; the function timeout can rise to 180 s for `directions`/`iterate` and Research. |
| Fallback | Stream error or no streaming support → today's non-streaming call; Claude failure or refusal → built-in, with the usual notice. |

Requirements to verify in phase S1: `firebase-functions` 6.3+ and the Firebase JS SDK 11.x (`.stream()` on callables). No new Google Cloud service, IAM or rules change.

### How cancelled streams count against the caps

- **Requests:** a stopped request still counts as 1 of the 60 per day and 300 per month, because it's counted before Claude is called (as today). Option in S3: refund it if stopped before any output arrives.
- **Tokens:** Anthropic bills what was generated until the stop, but an aborted stream never sends its final usage. The function will record input tokens from `message_start` (exact) plus an output estimate: the larger of (streamed characters ÷ 3 × 2, to cover hidden thinking) and 25% of that kind's `MAX_TOKENS`. That leans high on purpose so the 2M monthly cap can't be undercounted.
- Usage docs gain `cancelled` and `estimatedTokens` counters so Account can show "12 stopped this month".

### Phases

| Phase | Scope | Size |
| --- | --- | --- |
| S1 | Function streams for all kinds; client `assistStream`; live panel with thinking summary and Stop for **New video concepts** (`directions`, `iterate`) | 1–2 days |
| S2 | Stop-and-redirect note, partial concept cards, consultant chat streaming (reply text streams naturally) | 1 day |
| S3 | Remaining kinds (hooks, script, caption, shots), Account usage counters for stopped runs, tests including a "no AI" and an "aborted" case | 1 day |

---

## Part 2: Research

### What the person sees

A new top-level **Research** area (own error boundary), with one main action per screen:

1. **Creators:** a list of creators to learn from (handle, platform, why they're here, tags). Add one by handle or profile URL.
2. **Videos:** a creator's recent videos (thumbnail, caption start, views/likes if known, date), or **Paste a video URL** to skip straight to one.
3. **Analysis:** a report for one video in two halves:
   - **Breakdown into swappable parts** (see the next section): each part named, described in a line or two, with timestamps and the frame it came from, plus why it likely works and ideas to borrow for my channel.
   - **New for Hookline:** proposed additions that don't match the current library, each as a card: kind (story structure, hook style, format, filming style, purpose, shot, or "new kind"), name, one-line definition, how to use it, example line, and which videos it came from. Buttons: **Add to library**, **Edit then add**, **Not now**. Nothing is added without a yes, as with style rules.
4. **Remix:** "Make one like this" starts a new video that keeps the parts Jed ticks and swaps the rest (usually the idea), so a proven structure gets his own topic. Each remix can record a one-line **test** ("trying a visual hook this time") to compare after posting.
5. **Patterns across videos:** pick several analyzed videos (one or many creators) and ask "what do these share?" Proposals seen in 3+ videos are marked as stronger.

### The breakdown: a video as swappable parts

Jed shared a coach's model (2026-12-10) that treats every short video as a stack of interchangeable parts: keep most, swap one, and you have a new video. We use the idea with our own names. The analysis always fills these parts, and each maps to a Hookline library list, or shows a gap the library has to grow into:

| Group | Part | What the analysis captures | In Hookline today |
| --- | --- | --- | --- |
| Format | Format / template | The repeatable shape: breakdown, scenario, hero's journey, list, reaction, tutorial… | Formats (4) and approaches (17), partly. **Gap:** named templates |
| Idea | Topic | The subject area | Video topic |
| | Premise | The one-line idea the video stands on | Concept `angle` |
| | Substance | The facts, takes and examples that carry the emotion | Not tracked. **Gap** |
| Hook | Text hook | On-screen words in the first 1–2 s | `cover` |
| | Visual hook | What the first frame shows or does (motion, prop, setting, contrast) | Not tracked. **Gap** |
| | Spoken hook | First spoken line | hook `text` + hook styles (9) |
| Script | Story structure | Beats in order, with timestamps | Approach outline beats |
| | Retention moves | Open loops, pattern breaks, payoffs and where they land | Not tracked. **Gap** |
| | Call to action | What it asks for, where, and how | 4 goal-based CTA lines and a CTA check in `assist.ts`. **Gap:** CTA styles |
| Edit | Visual layout | Framing, split screen, green screen, text placement | Filming styles (7), shots (24) |
| | Pacing | Length, cut count, cuts per 10 s | Not tracked. **Gap** |
| | Captions and signature elements | Caption style, sound, recurring bits that mark the creator | Not tracked. **Gap** |

Every part also gets a free "Anything else" note, so the analysis isn't boxed in by this table either. The gaps are where proposals for new library lists (visual hooks, CTAs, retention moves, templates) are most likely to come from. Built-in Plan checks can later use the same parts ("no visual hook planned", "no CTA").

### Getting Instagram content in: options found

| Option | What you get | Cost | Risk / limits |
| --- | --- | --- | --- |
| **Manual: upload the video file or paste transcript** | Everything, from a file Jed saved or screen-recorded, plus his own notes | Free | Slower; Jed must get the file himself. Always available, so it's the no-AI and no-API floor. |
| **oEmbed (official)** | Embed HTML for a public post URL. Since June 2026 it works **without a token or App Review** | Free | No video file, no transcript, and thumbnail/author aren't promised. Good for showing the post inside Research only. |
| **Instagram Graph API: Business Discovery (official)** | Another professional account's recent media: caption, permalink, timestamp, like, comment and view counts, and `media_url` | Free | Needs Jed's Instagram professional account linked to a Facebook Page, a Meta app and a user token (`instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`). In development mode Jed can use his own app without App Review. **`media_url` is left out for reels with licensed or library audio and when the owner turned off downloads**, which is most trending reels. Personal and age-gated accounts are excluded. |
| **Third-party scraper (e.g. Apify Instagram Reel Scraper)** | Reels by profile or URL with caption, metrics, **transcript and the video file** | From about $1 per 1,000 reels plus platform usage; a small paid plan | Instagram's terms forbid automated collection. Meta lost its case against Bright Data in 2024 on logged-out public data and dropped it, but that isn't a guarantee, and actors break when Instagram changes. Adds a paid third party and an API key (Functions secret). |

**Video and transcript handling.** Claude reads images, not video files. The analysis sends:

- **Frames:** about 12–16 stills (first 3 s densely, then evenly), downscaled to 540×960, about 700 tokens each. When Jed uploads a file, the **browser** extracts frames with `<video>` and canvas, so no storage or server video tool is needed.
- **Transcript:** pasted, from the caption or scraper, or none. Claude can still read on-screen text from frames. Audio speech-to-text needs a new paid service (Google Speech-to-Text is a new Cloud API, or the scraper's transcript), so it waits for decision R3.
- **Metadata:** caption, duration, metrics, creator.
- Store only the analysis, frames' timestamps and a link. Don't keep video files (copyright, and the Firestore record size limit).

### Recommendation

1. **Start manual plus official** (phases R1–R2): paste URL → oEmbed preview; upload the file and/or paste the transcript; creators list in Firestore; Business Discovery to list a creator's recent videos and metrics with one click, falling back to "upload this one" when `media_url` is missing.
2. **Add a scraper only if R1–R2 feels too slow** (phase R4), behind an on/off switch, with a monthly spend cap, used for Jed's own research only, never republishing content.

This keeps the app fully usable without AI or paid services, and doesn't put the product on a vendor that can break or a terms risk on day one.

### Without AI

- **Analysis worksheet:** the same report sections as fields, prefilled where built-in rules can: first sentence of the transcript as the hook, matched against the 9 hook styles by keywords; words per minute and length; cut count from frame differences; caption CTA detection. Jed fills the rest.
- **Add to library** works by hand from any field.
- Creators, videos, oEmbed preview and frame extraction need no AI.

### AI: a new `research` kind

- One call per video: frames + transcript + metadata + the current library **names only** (cached block), and `prefsSummary()`.
- Schema: freeform `report` sections (strings, so it isn't boxed in by today's taxonomy) plus `matches` (existing library ids it maps to) and `proposals` (new items as above). `validRec`-style checks: a proposal is data shown on a card, never an action.
- `MAX_TOKENS` 8,000; streams with Stop (Part 1); effort medium.
- A second kind, `researchPatterns`, takes up to 8 saved analyses' **summaries**, not frames, to find shared patterns. `MAX_TOKENS` 5,000.

**Cost per analysis (Opus 5.5 at $4 in / $20 out per million):** about 12k input tokens (frames ~9k, rest ~3k) and up to 8k output including thinking → about **$0.20**, about 20k tokens against the cap. The current **2M tokens a month cap fits about 100 analyses** if nothing else used it, so Research needs its own sub-cap (decision R5).

### Growing the library

Today the library is static code (`src/core/library.ts`). Plan:

- New workspace record `library` with `additions: {kind, id, name, definition, howTo, example, sources[], addedAt}`; bounded (e.g. 60 items, 400 characters each); `firestore.rules` size check updated with a matching emulator test (rules change, so Jed's OK).
- `library.ts` merges additions into purposes, approaches (story structures), hook styles, filming styles and shots at load, marked "Learned". Built-in rules treat them like any item; Claude receives their names and definitions.
- New kinds that don't fit (e.g. "Format template: green-screen reaction") go into a **Templates** list Jed can start a video from.
- Account → Library shows additions with edit and remove.

### Phases

| Phase | Scope | Needs Jed's OK for |
| --- | --- | --- |
| R1 | Research area, paste URL + oEmbed preview, upload file → browser frames, paste transcript, worksheet, `research` kind with streaming, Add to library flow | Firestore rules change for the `library` record |
| R2 | Creators list; Business Discovery listing of a creator's recent videos and metrics | Creating a Meta app and storing a long-lived Instagram token as a Functions secret |
| R3 | Transcript from audio (Google Speech-to-Text or other) | Enabling a new Google Cloud API and its cost (≈ $0.016 per minute) |
| R4 | Scraper ingestion (Apify) with spend cap | A paid third-party service, its API key, and the terms risk |
| R5 | Patterns across videos, Templates list, library additions in Account | none |

---

## Decisions for Jed

| # | Decision | Recommendation |
| --- | --- | --- |
| S1 | Show Claude's reasoning summary while it thinks, or only the answer filling in? | Show it, collapsed to one line you can expand. |
| S2 | When you press Stop late, keep finished concepts or throw everything away? | Keep finished ones, discard the half-written one. |
| S3 | Refund the daily request when you stop before any output? | Yes; tokens are still counted. |
| R1 | Ingestion approach | Manual + oEmbed + Business Discovery first; scraper later only if needed. |
| R2 | Can you link your Instagram professional account to a Facebook Page and create a Meta developer app? | Needed for R2; I'll write the steps. |
| R3 | Transcripts: paste only, Google Speech-to-Text, or the scraper's transcript? | Paste for now; Claude reads on-screen text from frames. |
| R4 | Allow a paid scraper (Apify)? If yes, monthly cap? | Not yet; revisit after two weeks of R1–R2. |
| R5 | Token budget for Research | Sub-cap of 600k tokens (~30 analyses) a month inside the 2M, or raise the total cap. |
| R6 | Where learned items go: merge into the existing lists marked "Learned", or a separate "Learned" section only? | Merge, marked "Learned", removable in Account. |

## Sources

- Firebase callable streaming: [CallableResponse (`sendChunk`, `signal`)](https://firebase.google.com/docs/reference/functions/2nd-gen/node/firebase-functions.https.callableresponse), [HttpsCallableStreamOptions (`signal`)](https://firebase.google.com/docs/reference/js/functions.httpscallablestreamoptions)
- [Instagram Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery) and [its reference (media_url omissions, permissions)](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery)
- [Tokenless access to Meta oEmbed APIs (June 2026)](https://developers.facebook.com/blog/post/2026/06/15/tokenless-access-to-meta-oembed-apis/)
- [Apify Instagram Reel Scraper](https://apify.com/apify/instagram-reel-scraper) (pricing from $1 per 1,000 reels)
- [Meta v. Bright Data ruling (TechCrunch)](https://techcrunch.com/2024/01/24/court-rules-in-favor-of-a-web-scraper-bright-data-which-meta-had-used-and-then-sued)
