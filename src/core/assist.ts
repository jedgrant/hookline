"use strict";
// Built-in suggestions and checks. Plain rules that run in the browser with no
// network or AI, so every screen works without Claude. When Claude is
// available (signed in, AI on), the controller asks the `assist` Function for
// richer results in the same shapes and falls back to these on any failure.
const HooklineAssist = (() => {
  const config =
    typeof WorkspaceSeed !== "undefined"
      ? WorkspaceSeed
      : (require("./workspace.js") as typeof WorkspaceSeed);
  const goals = ["Saves", "Shares", "Comments", "Follows"];
  // Approaches that tend to serve each goal, best first. Editorial guidance,
  // not a measured ranking.
  const goalFit: Record<string, string[]> = {
    Saves: ["Checklist", "Drop in", "Educational", "Hot take", "Problem → solution"],
    Shares: ["Relatable moment", "Hot take", "Myth busting", "Story", "Before → after"],
    Comments: ["Comparison", "Hot take", "Drop in", "Myth busting", "Experiment"],
    Follows: ["Story", "Relatable moment", "Behind the scenes", "Experiment", "Educational"],
  };
  const ctaWords: Record<string, RegExp> = {
    Saves: /\bsave\b/i,
    Shares: /\b(send|share|tag)\b/i,
    Comments: /\b(comment|tell me|which|what would you|below)\b/i,
    Follows: /\b(follow|part \d|next video|series)\b/i,
  };
  const ctaLine: Record<string, string> = {
    Saves: "Save this for your next draft.",
    Shares: "Send this to someone who needs it.",
    Comments: "Which one are you? Tell me below.",
    Follows: "Follow for part two.",
  };
  const words = (t: string | undefined) =>
    (t || "").trim().split(/\s+/).filter(Boolean).length;
  const clean = (t: string) =>
    t
      .trim()
      .replace(/\s+/g, " ")
      .replace(/[.!?…]+$/, "");
  const lower = (t: string) =>
    /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
  function shorten(t: string, max = 60) {
    const c = clean(t);
    if (c.length <= max) return c;
    const cut = c.slice(0, max);
    return cut.slice(0, cut.lastIndexOf(" ")) || cut;
  }
  function firstSentence(t: string) {
    return clean((t.match(/^[^.!?]+/) || [t])[0]);
  }
  // Colon forms read well whether the topic is a phrase or a full sentence.
  const hookForms: Record<string, (t: string) => string> = {
    Educational: (t) => `How it actually works: ${lower(t)}.`,
    "Hot take": (t) => `Unpopular opinion: ${lower(t)}.`,
    "Problem \u2192 solution": (t) => `Stuck? Try this: ${lower(t)}.`,
    Story: (t) => `I learned this the hard way: ${lower(t)}.`,
    "Before \u2192 after": (t) => `Before and after: ${lower(t)}.`,
    "Myth busting": (t) => `You've heard the opposite. But ${lower(t)}.`,
    Checklist: (t) => `Save this checklist: ${lower(t)}.`,
    Comparison: (t) => `Two ways to see it: ${lower(t)}. Which are you?`,
    "Behind the scenes": (t) => `Behind the scenes: ${lower(t)}.`,
    Experiment: (t) => `I tested it for a week: ${lower(t)}.`,
    "Drop in": (t) => `Okay, so ${lower(t)}. Here's why.`,
    "Relatable moment": (t) => `You know that moment? ${t.charAt(0).toUpperCase() + t.slice(1)}.`,
  };
  function fitFor(goal: string) {
    return goalFit[goal] || goalFit.Saves;
  }
  // Three complete starting points for a video from a free-text description.
  function directions(about: string, goal = "Saves"): Direction[] {
    const topic = firstSentence(about) || "this idea";
    return fitFor(goal)
      .slice(0, 3)
      .map((approach, i) => {
        const a = config.approaches[approach];
        return {
          approach,
          title: shorten(topic),
          hook: (hookForms[approach] || ((t: string) => t + "."))(topic),
          why: a.bestFor + (i === 0 ? ` A good fit for a ${goal} goal.` : ""),
          beats: a.beats,
          recommended: i === 0,
        };
      });
  }
  const tension =
    /\?|\b(not|stop|don't|never|nobody|most people|why|wrong|mistake|secret|actually|instead|but)\b|\d/i;
  function tensionHook(v: Pick<Video, "title" | "hook">) {
    const t = clean(v.title || v.hook || "this");
    return `Most people get this wrong: ${lower(t)}.`;
  }
  function hookOptions(v: Pick<Video, "title" | "hook" | "approach">) {
    const t = clean(v.title || "this");
    return [
      tensionHook(v),
      `Nobody tells you this: ${lower(t)}.`,
      `What changed when I learned this: ${lower(t)}.`,
      (hookForms[v.approach] || ((x: string) => x + "."))(t),
    ].filter((h, i, all) => h !== v.hook && all.indexOf(h) === i);
  }
  function report(items: CheckItem[], kind: "plan" | "script"): CheckReport {
    const todo = items.filter((i) => i.status === "todo").length,
      warn = items.filter((i) => i.status === "warn").length;
    const ready = kind === "plan" ? "Ready to make" : "Ready to film";
    return {
      verdict: todo ? "Keep going" : warn ? "Almost ready" : ready,
      summary: todo
        ? todo + " thing" + (todo > 1 ? "s" : "") + " left to decide."
        : warn
          ? warn === 1
            ? "One thing would make this stronger."
            : warn + " things would make this stronger."
          : "Nothing left to fix.",
      items,
      source: "Built-in",
    };
  }
  function planCheck(v: Video): CheckReport {
    const items: CheckItem[] = [];
    const goal = v.goal || "Saves";
    items.push(
      words(v.audience) >= 3
        ? { id: "audience", status: "good", text: "Clear audience" }
        : {
            id: "audience",
            status: "todo",
            text: "Say who it's for and what they struggle with",
          },
    );
    items.push(
      words(v.takeaway) >= 5
        ? { id: "takeaway", status: "good", text: "Clear takeaway" }
        : {
            id: "takeaway",
            status: words(v.takeaway) ? "warn" : "todo",
            text: words(v.takeaway)
              ? "Takeaway could name one concrete step"
              : "Name what viewers walk away with",
          },
    );
    if (!v.approach)
      items.push({
        id: "approach",
        status: "todo",
        text: "Choose how to tell it",
        fix: {
          label: "Use " + fitFor(goal)[0],
          act: "approach",
          id: fitFor(goal)[0],
        },
      });
    else if (fitFor(goal).includes(v.approach))
      items.push({
        id: "approach",
        status: "good",
        text: `${v.approach} suits a ${goal} goal`,
      });
    else
      items.push({
        id: "approach",
        status: "warn",
        text: `${v.approach} is less suited to a ${goal} goal`,
        detail: `${fitFor(goal).slice(0, 2).join(" or ")} usually fit better.`,
        fix: {
          label: "Switch to " + fitFor(goal)[0],
          act: "approach",
          id: fitFor(goal)[0],
        },
      });
    const hook = v.hook.trim();
    if (!hook)
      items.push({
        id: "hook",
        status: "todo",
        text: "Write or pick a hook",
        fix: { label: "Use a suggestion", field: "v.hook", value: tensionHook(v) },
      });
    else if (words(hook) > 16)
      items.push({
        id: "hook",
        status: "warn",
        text: "The hook is long",
        detail: "Viewers decide in about a second. Aim for under 12 words.",
      });
    else if (clean(hook).toLowerCase() === clean(v.title).toLowerCase() || !tension.test(hook))
      items.push({
        id: "hook",
        status: "warn",
        text: "The hook states the idea but has no tension",
        detail: "A question, a contrast or a surprising claim gives people a reason to stay.",
        fix: { label: "Use it", field: "v.hook", value: tensionHook(v) },
      });
    else items.push({ id: "hook", status: "good", text: "Hook has tension" });
    return report(items, "plan");
  }
  function scriptCheck(v: Video): CheckReport {
    const items: CheckItem[] = [];
    const goal = v.goal || "Saves";
    if (!v.beats.length)
      return report(
        [{ id: "beats", status: "todo", text: "Choose an approach in Plan to get an outline" }],
        "script",
      );
    const first = v.beats[0];
    if (v.hook.trim() && clean(first.say) === clean(v.hook))
      items.push({ id: "hook", status: "good", text: "The hook opens the video" });
    else if (v.hook.trim())
      items.push({
        id: "hook",
        status: "warn",
        text: "The first line isn't your hook",
        fix: { label: "Use the hook", field: "beat.0.say", value: v.hook },
      });
    v.beats.forEach((b, i) => {
      const secs = Number(b.seconds) || 5,
        spoken = words(b.say) / 2.5;
      if (spoken > secs * 1.25)
        items.push({
          id: "long-" + b.uid,
          status: "warn",
          text: `Beat ${i + 1} runs long`,
          detail: `About ${Math.round(spoken)}s of speech for a ${secs}s slot. Trim it to one sentence.`,
        });
    });
    const last = v.beats[v.beats.length - 1];
    if (ctaWords[goal]?.test(last.say))
      items.push({
        id: "cta",
        status: "good",
        text: `The ending asks for ${goal.toLowerCase()}, which matches your goal`,
      });
    else
      items.push({
        id: "cta",
        status: "warn",
        text: `The ending doesn't ask for ${goal.toLowerCase()}`,
        fix: {
          label: "Add a call to action",
          field: "beat." + (v.beats.length - 1) + ".say",
          value: (last.say.trim() ? clean(last.say) + ". " : "") + ctaLine[goal],
        },
      });
    const empty = v.beats.filter((b) => !b.say.trim() || !b.screen.trim()).length;
    if (empty)
      items.push({
        id: "empty",
        status: "todo",
        text: `${empty} beat${empty > 1 ? "s" : ""} still need words`,
      });
    const review = v.beats.filter((b) => b.say.trim() && b.screen.trim() && !b.accepted).length;
    if (review)
      items.push({
        id: "review",
        status: "todo",
        text: `${review} drafted beat${review > 1 ? "s" : ""} not reviewed yet`,
        fix: { label: "Mark all reviewed", act: "acceptAll" },
      });
    return report(items, "script");
  }
  function beatDrafts(v: Video): { say: string; screen: string }[] {
    const t = clean(v.title || "this"),
      take = clean(v.takeaway || "");
    return v.beats.map((b, i) => {
      if (i === 0) return { say: v.hook || t + ".", screen: shorten(v.hook || t, 32) };
      if (i === v.beats.length - 1)
        return { say: ctaLine[v.goal] || ctaLine.Saves, screen: b.label };
      const say =
        i === 1
          ? `Here's the problem with how most people approach ${lower(t)}.`
          : take && i === 2
            ? take + "."
            : `Show one concrete example of ${lower(t)}.`;
      return { say, screen: b.label };
    });
  }
  function ideaReady(c: Idea) {
    const text = c.descriptionText ?? [c.angle, c.notes].filter(Boolean).join(" ");
    return words(text) >= 6 || !!c.hooks?.length;
  }
  function angles(c: Idea) {
    const t = clean(c.title);
    return [
      `The mistake people make with ${lower(t)}`,
      `What ${lower(t)} taught me about finishing`,
      `${t}: a 3-step version you can try today`,
    ];
  }
  function dayKey(d: Date) {
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function scheduledDays(s: WorkspaceState) {
    return new Set(
      s.videos
        .filter((v) => !v.archived)
        .flatMap((v) => Object.values(v.delivery || {}).map((d) => (d.slot || "").slice(0, 10)))
        .filter(Boolean),
    );
  }
  // First open evening in the next week.
  function slot(s: WorkspaceState, from = new Date()) {
    const taken = scheduledDays(s);
    for (let i = 1; i <= 14; i++) {
      const d = new Date(from);
      d.setDate(d.getDate() + i);
      if (!taken.has(dayKey(d))) return dayKey(d) + "T19:00";
    }
    const d = new Date(from);
    d.setDate(d.getDate() + 1);
    return dayKey(d) + "T19:00";
  }
  function caption(v: Video) {
    const parts = [v.hook.trim() || clean(v.title) + "."];
    if (v.takeaway?.trim()) parts.push(clean(v.takeaway) + ".");
    parts.push(ctaLine[v.goal] || ctaLine.Saves);
    const tag = "#" + (v.domain || "writing").toLowerCase().replace(/[^a-z0-9]/g, "");
    return parts.join(" ") + "\n\n" + tag;
  }
  function cover(v: Video) {
    return shorten(v.hook || v.title, 28);
  }
  // Pick what to make next: an unused idea, else the video closest to done.
  function pick(s: WorkspaceState, skip = 0): HomePick | null {
    const linked = new Set(s.videos.filter((v) => !v.archived).map((v) => v.ideaId));
    const week = new Date();
    week.setDate(week.getDate() + 7);
    const soon = new Set(
      s.videos
        .filter((v) => !v.archived)
        .filter((v) =>
          Object.values(v.delivery || {}).some(
            (d) => d.slot && d.slot.slice(0, 10) <= dayKey(week),
          ),
        )
        .map((v) => v.domain),
    );
    const ideas = s.bank
      .filter((c) => !c.archived && !linked.has(c.id))
      .map((c, i) => ({
        c,
        score:
          (ideaReady(c) ? 3 : 0) +
          (soon.has(c.domain) ? 0 : 2) +
          (s.weights[config.domains.indexOf(c.domain)] || 0) -
          i * 0.01,
      }))
      .sort((a, b) => b.score - a.score);
    if (ideas.length) {
      const { c } = ideas[skip % ideas.length];
      const approach = fitFor(s.goal)[0];
      const reasons = [
        soon.has(c.domain)
          ? `${c.domain} fits your current focus.`
          : `Nothing from ${c.domain} is scheduled this week.`,
        ideaReady(c)
          ? "It already has a clear angle, so it's quick to start."
          : "It needs an angle, and you'll get suggestions as you plan.",
      ];
      return {
        kind: "idea",
        id: c.id,
        title: c.title,
        reason: reasons.join(" "),
        tags: [approach, "Goal: " + s.goal],
      };
    }
    return null;
  }
  return {
    goals,
    goalFit,
    directions,
    hookOptions,
    tensionHook,
    planCheck,
    scriptCheck,
    beatDrafts,
    ideaReady,
    angles,
    slot,
    caption,
    cover,
    pick,
  };
})();
if (typeof module !== "undefined") module.exports = HooklineAssist;
