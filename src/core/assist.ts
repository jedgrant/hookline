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
  const L =
    typeof HooklineLibrary !== "undefined"
      ? HooklineLibrary
      : (require("./library.js") as typeof HooklineLibrary);
  const M =
    typeof Hookline !== "undefined" ? Hookline : (require("./model.js") as typeof Hookline);
  const goals = ["Saves", "Shares", "Comments", "Follows"];
  // Approaches that tend to serve each goal, best first. Editorial guidance,
  // not a measured ranking.
  const goalFit: Record<string, string[]> = {
    Saves: ["Checklist", "Mistakes to avoid", "Drop in", "Educational", "Result first", "Problem → solution", "Hot take"],
    Shares: ["Relatable moment", "Hot take", "Myth busting", "Story", "Before → after", "Reaction"],
    Comments: ["Comparison", "Reply to a comment", "Hot take", "Reaction", "Drop in", "Myth busting", "Experiment"],
    Follows: ["Story", "Day in the life", "Relatable moment", "Behind the scenes", "Experiment", "Educational"],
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
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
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
  const purposeNames = Object.keys(L.purposes);
  function approachOf(name: string): Approach | undefined {
    return config.approaches[name];
  }
  function purposeOf(v: Pick<Video, "purpose" | "approach">) {
    return v.purpose || approachOf(v.approach)?.purposes[0] || "";
  }
  function fitFor(goal: string) {
    return goalFit[goal] || goalFit.Saves;
  }
  // Every approach, best for the goal first, optionally only those serving a purpose.
  // ---- Learned preferences -------------------------------------------------
  // Each choice nudges a counter; nothing else is stored. Scores range -0.5..0.5 and only
  // count once there are 3+ observations, so one click never reshapes suggestions.
  let prefsSource: () => Prefs | undefined = () => undefined;
  function usePrefs(get: () => Prefs | undefined) {
    prefsSource = get;
  }
  function liking(kind: string, name: string) {
    const [u, x] = prefsSource()?.picks?.[kind + ":" + name] || [0, 0];
    return u + x < 3 ? 0 : (u + 1) / (u + x + 2) - 0.5;
  }
  function learn(p: Prefs, kind: string, name: string, chosen: boolean) {
    if (!name) return;
    const key = kind + ":" + name;
    const c = (p.picks[key] ||= [0, 0]);
    c[chosen ? 0 : 1]++;
    // Decay: keep counts small so recent taste wins and the record stays tiny.
    if (c[0] + c[1] > 30) {
      c[0] = Math.round(c[0] / 2);
      c[1] = Math.round(c[1] / 2);
    }
  }
  // ---- Writing rules ---------------------------------------------------------
  const stop = new Set("this that with from your have about what when they them their there will just like into than then were been being more most some very really things thing".split(" "));
  const contentWords = (t: string) =>
    (t.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter((w) => !stop.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ""));
  // A hook is vague when it shares no content word with the topic (e.g. "I did everything right and still felt stuck").
  function vagueHook(hook: string, topic: string) {
    const t = new Set(contentWords(topic));
    if (!t.size) return false;
    return !contentWords(hook).some((w) => t.has(w));
  }
  // Feedback that reads like a standing rule ("never…", "stop…", "always…") becomes a proposed rule.
  const ruleWords = /\b(always|never|don't|do not|dont|stop|avoid|no more|every time|make sure|i hate|i don't like|i prefer|should always|should never|without)\b/i;
  function ruleFrom(text: string): string {
    const t = text.trim().replace(/\s+/g, " ");
    if (t.length < 8 || t.length > 200 || !ruleWords.test(t)) return "";
    const r = t.replace(/^(please|pls|and|also|ok|okay)[, ]+/i, "").replace(/[.!]+$/, "");
    return (r.charAt(0).toUpperCase() + r.slice(1)).slice(0, 140);
  }
  function emptyPrefs(): Prefs {
    return { picks: {}, likes: "", dislikes: "", hooks: [] };
  }
  // A compact profile for Claude (and for the Account page). Hard-capped in length.
  function prefsSummary(p: Prefs | undefined = prefsSource(), max = 700): string {
    if (!p) return "";
    const kinds: Record<string, string> = { purpose: "kinds", format: "formats", approach: "approaches", hookStyle: "hook styles", filming: "filming styles", shot: "shots" };
    const liked: string[] = [], avoided: string[] = [];
    for (const [kind, label] of Object.entries(kinds)) {
      const scored = Object.keys(p.picks)
        .filter((k) => k.startsWith(kind + ":"))
        .map((k) => {
          const [u, x] = p.picks[k];
          return { name: k.slice(kind.length + 1), s: u + x < 3 ? 0 : (u + 1) / (u + x + 2) - 0.5 };
        });
      const up = scored.filter((x) => x.s > 0.15).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.name);
      const down = scored.filter((x) => x.s < -0.15).sort((a, b) => a.s - b.s).slice(0, 3).map((x) => x.name);
      if (up.length) liked.push(label + ": " + up.join(", "));
      if (down.length) avoided.push(label + ": " + down.join(", "));
    }
    const lines = [
      liked.length && "Often chooses " + liked.join("; ") + ".",
      avoided.length && "Usually passes on " + avoided.join("; ") + ".",
      p.likes.trim() && "Likes: " + p.likes.trim().replace(/\s*\n\s*/g, "; "),
      p.dislikes.trim() && "Dislikes: " + p.dislikes.trim().replace(/\s*\n\s*/g, "; "),
      p.reasons?.length && "Why they passed on things: " + p.reasons.slice(-5).join("; "),
      p.hooks.length && "Hooks they picked: " + p.hooks.slice(-3).map((h) => "\u201c" + h + "\u201d").join(" "),
    ].filter(Boolean) as string[];
    const out = lines.join("\n");
    const taste = out.length > max ? out.slice(0, max - 1) + "\u2026" : out;
    // Style rules are the creator's own instructions: sent in full (they're capped at 12 × 140).
    const rules = (p.rules || []).filter((r) => r.trim());
    return (rules.length ? "Style rules: " + rules.map((r, i) => i + 1 + ". " + r).join(" ") + (taste ? "\n" : "") : "") + taste;
  }
  function ranked(goal: string, purpose = "") {
    const fit = fitFor(goal);
    const base = (n: string) => (fit.indexOf(n) < 0 ? 12 : fit.indexOf(n));
    // Taste can move an approach about two places, never more.
    const score = (n: string) => base(n) - 4 * liking("approach", n);
    return Object.keys(config.approaches)
      .filter((n) => !purpose || approachOf(n)!.purposes.includes(purpose))
      .sort((x, y) => score(x) - score(y));
  }
  function writeHook(style: string, topic: string) {
    return (L.hookStyles[style] || L.hookStyles["Bold claim"]).write(clean(topic));
  }
  // What each beat should do, phrased as a direction the creator can follow or overwrite.
  function beatLine(label: string, ctx: { topic: string; audience: string; takeaway: string; goal: string; hook: string }) {
    const t = lower(ctx.topic), who = ctx.audience || "your viewer", k = ctx.takeaway;
    const lines: Record<string, string> = {
      hook: ctx.hook,
      "why it matters": `Say what this costs ${who} right now if they ignore it.`,
      "what changed": "Show the moment it clicked and what you do differently now.",
      takeaway: k ? k + "." : "Give one thing they can try today, in one sentence.",
      direction: `Tell them where this is going: by the end they'll ${k ? "know how to " + lower(k) : "have the answer"}.`,
      solution: k ? `Solve it: ${lower(k)}. Show it once, step by step.` : "Solve it plainly, with one example on screen.",
      problem: `Name the exact moment ${who} gets stuck with ${t}.`,
      cause: "Explain why it happens. One reason, not three.",
      fix: k ? `The fix: ${lower(k)}.` : "Give the one fix that covers all of it.",
      "next step": "Give the smallest next step they can take today.",
      cta: ctaLine[ctx.goal] || ctaLine.Saves,
      setup: "Set the scene: where you were and what you wanted.",
      complication: "What went wrong, in one specific detail.",
      "turning point": "The moment it turned. Show it, don't summarize it.",
      payoff: "What it led to, and the lesson in one line.",
      before: "Show the before state as it really was.",
      change: "Show the one change you made.",
      after: "Same frame, after the change. Let it sit for a beat.",
      myth: `State the common belief about ${t} the way people actually say it.`,
      evidence: "One example that breaks the myth.",
      "better rule": "Replace it with a rule people can use.",
      options: "Introduce both options fairly, in one line each.",
      recommendation: "Say which you'd pick and for whom. No false winner.",
      context: "Set up what you were making and why.",
      process: "Show the real process, including the messy part.",
      decision: "The call you made, and why.",
      result: "Show the result on screen.",
      question: "The question you set out to test.",
      method: "What you did, exactly, so others could repeat it.",
      lesson: "What it taught you, including the limits.",
      "how i got there": "Rewind: where you started and the first thing you tried.",
      steps: "The steps, one line and one shot each.",
      answer: "Answer the comment directly in the first sentence.",
      example: "Show one real example on screen.",
      "next question": "Ask for the next question in the comments.",
      morning: "Open the day with one honest detail.",
      work: "Show the work, not just the desk.",
      moment: "The one moment that mattered today.",
      reflection: "What you'd tell someone in the same spot.",
      "my take": "Say plainly where you disagree.",
      why: "Back it up with one reason from your own experience.",
      "what i'd do instead": k ? `What you'd do instead: ${lower(k)}.` : "What you'd do instead, as one clear step.",
      recap: "Recap the list in one breath.",
    };
    const key = label.toLowerCase();
    if (lines[key]) return lines[key];
    const nth = (w: string) => ({ one: "first", two: "second", three: "third" })[w] || w;
    let m: RegExpMatchArray | null;
    if ((m = key.match(/^(first|second|third) lesson$/))) return `The ${m[1]} thing ${who} should know about ${t}, shown on screen.`;
    if ((m = key.match(/^check (one|two|three)$/))) return `The ${nth(m[1])} yes/no question to ask about ${t}, with a quick example.`;
    if ((m = key.match(/^mistake (one|two|three)$/))) return `The ${nth(m[1])} mistake people make with ${t}: show it and what it costs.`;
    if ((m = key.match(/^criterion (one|two)$/))) return `Compare both sides on the ${nth(m[1])} thing ${who} cares about.`;
    return `${label}: one concrete example about ${t}.`;
  }
  // Three complete starting points for a video from a free-text description. Each uses a
  // different purpose where possible, so the choices differ in kind, not just wording.
  function directions(about: string, goal = "Saves", purpose = "", audience = "", takeaway = ""): Direction[] {
    const topic = firstSentence(about) || "this idea";
    const picks: { approach: string; purpose: string; style: string }[] = [];
    if (purpose) {
      const list = ranked(goal, purpose);
      list.slice(0, 3).forEach((approach, i) => {
        const a = approachOf(approach)!;
        picks.push({ approach, purpose, style: a.hookStyles[0] });
        if (i > 0 && picks.some((p, j) => j < i && p.style === a.hookStyles[0]))
          picks[i].style = a.hookStyles[1] || a.hookStyles[0];
      });
    } else {
      const used = new Set<string>();
      for (const approach of ranked(goal)) {
        const free = approachOf(approach)!.purposes.find((p) => !used.has(p));
        if (!free) continue;
        used.add(free);
        picks.push({ approach, purpose: free, style: approachOf(approach)!.hookStyles[0] });
        if (picks.length === 3) break;
      }
    }
    return picks.map(({ approach, purpose: p, style }, i) => {
      const a = approachOf(approach)!;
      const hooks = conceptHooks(approach, style, topic);
      const hook = hooks[0].text;
      const ctx = { topic, audience, takeaway, goal, hook };
      return {
        approach,
        purpose: p,
        hookStyle: style,
        filmingStyle: a.filming[0],
        title: shorten(topic),
        hook,
        angle: `${p}: ${L.purposes[p]?.leaves.toLowerCase() || ""}.`,
        why: a.bestFor + (i === 0 ? ` A good fit for a ${goal} goal.` : ""),
        beats: a.beats,
        outline: a.beats.map((label) => ({ label, line: beatLine(label, ctx) })),
        format: formatsFor(approach)[0],
        hooks,
        pick: 0,
        recommended: i === 0,
      };
    });
  }
  // Built-in variations of one concept: the same idea told three other ways.
  // First keeps the structure with fresh hooks; the others try the next-best structures for the same kind.
  function variations(base: Direction, about: string, goal = "Saves", steer = ""): Direction[] {
    const topic = firstSentence(about) || base.title;
    const p = base.purpose || approachOf(base.approach)?.purposes[0] || "";
    const used = new Set((base.hooks || []).map((h) => h.style));
    const others = ranked(goal, p).filter((a) => a !== base.approach).slice(0, 2);
    return [base.approach, ...others].map((approach, i) => {
      const a = approachOf(approach)!;
      const styles = [...a.hookStyles, ...Object.keys(L.hookStyles)].filter((x, n, all) => all.indexOf(x) === n && (i > 0 || !used.has(x)));
      const hooks = conceptHooks(approach, styles[0], topic);
      const ctx = { topic, audience: "", takeaway: "", goal, hook: hooks[0].text };
      return {
        approach,
        purpose: p,
        hookStyle: hooks[0].style,
        filmingStyle: a.filming[0],
        format: i === 0 ? base.format : formatsFor(approach)[0],
        title: base.title,
        hook: hooks[0].text,
        hooks,
        pick: 0,
        angle: i === 0 ? "Same structure, new ways in." : `Same idea as a ${approach.toLowerCase()}.`,
        why: a.bestFor + (steer ? " (Built-in variations can't read your note; sign in for Claude to use it.)" : ""),
        beats: a.beats,
        outline: a.beats.map((label) => ({ label, line: beatLine(label, ctx) })),
      };
    });
  }
  // Three hook concepts in three different styles: the chosen one, then the
  // approach's other styles, then whatever the creator tends to like.
  function conceptHooks(approach: string, style: string, topic: string, n = 3) {
    const styles = [style, ...(approachOf(approach)?.hookStyles || []), ...Object.keys(L.hookStyles).sort((a, b) => liking("hookStyle", b) - liking("hookStyle", a))]
      .filter((x, i, all) => all.indexOf(x) === i && L.hookStyles[x]);
    return styles.slice(0, n).map((s) => ({ style: s, text: writeHook(s, topic), cover: L.hookStyles[s].cover(clean(topic)) }));
  }
  const tension =
    /\?|\b(not|stop|don't|never|nobody|most people|why|wrong|mistake|secret|actually|instead|but|opinion|truth|wish|hard way|result|ever|moment)\b|\d/i;
  function tensionHook(v: Pick<Video, "title" | "hook">) {
    const t = clean(v.title || v.hook || "this");
    return `Most people get this wrong: ${lower(t)}.`;
  }
  // One hook per style: the chosen style first, then the approach's best styles, then others.
  function hookChoices(v: Pick<Video, "title" | "hook" | "approach" | "hookStyle">, count = 4) {
    const t = clean(v.title || "this");
    const byTaste = (list: string[]) =>
      [...list].sort((a, b) => liking("hookStyle", b) - liking("hookStyle", a));
    const styles = [
      ...(v.hookStyle ? [v.hookStyle] : []),
      ...byTaste(approachOf(v.approach)?.hookStyles || []),
      ...byTaste(Object.keys(L.hookStyles)),
    ].filter((x, i, all) => all.indexOf(x) === i && L.hookStyles[x] && liking("hookStyle", x) > -0.3);
    return styles
      .map((style) => ({ style, text: writeHook(style, t) }))
      .filter((h) => h.text !== v.hook)
      .slice(0, count);
  }
  function hookOptions(v: Pick<Video, "title" | "hook" | "approach" | "hookStyle">) {
    return hookChoices(v).map((h) => h.text);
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
    else if (vagueHook(hook, [v.title, v.angle, v.domain].join(" ")))
      items.push({
        id: "hook",
        status: "warn",
        text: "The hook doesn't say what the video is about",
        detail: "Read as cover text by a stranger scrolling, it should name the topic in concrete words.",
        fix: { label: "Use it", field: "v.hook", value: tensionHook(v) },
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
    const purposeItem = purposeCheck(v);
    if (purposeItem) items.push(purposeItem);
    return report(items, "plan");
  }
  // One check per purpose: does the plan deliver what this kind of video promises?
  function purposeCheck(v: Video): CheckItem | null {
    if (!v.approach) return null;
    const p = purposeOf(v);
    const labels = v.beats.map((b) => b.label.toLowerCase()).join("|");
    const said = v.beats.map((b) => b.say).join(" ");
    if (p === "Teach")
      return /\b(try|use|ask|write|cut|add|start|stop|do|make|plan|set|pick|read|keep|swap|change|test)\b/i.test(v.takeaway || "")
        ? { id: "purpose", status: "good", text: "The takeaway is something people can do" }
        : {
            id: "purpose",
            status: "warn",
            text: "Teach videos need a takeaway people can act on",
            detail: "Start the takeaway with a verb: try, cut, ask, write…",
          };
    if (p === "Opinion")
      return /\b(should|shouldn't|overrated|underrated|wrong|stop|never|always|better|worse|instead|not|opinion|truth|myth)\b/i.test(v.hook)
        ? { id: "purpose", status: "good", text: "The hook takes a clear side" }
        : {
            id: "purpose",
            status: "warn",
            text: "Opinion videos need a hook that takes a side",
            fix: { label: "Use a bold claim", field: "v.hook", value: writeHook("Bold claim", v.title || v.hook || "this") },
          };
    if (p === "Story")
      return /turning|complication|changed|moment|reflection|payoff/.test(labels) ||
        /\b(until|then|realized|that's when|but)\b/i.test(said)
        ? { id: "purpose", status: "good", text: "The story has a turning point" }
        : {
            id: "purpose",
            status: "warn",
            text: "Story videos need a turn",
            detail: "Add the moment something changed, so the lesson lands as a feeling.",
          };
    if (p === "Show")
      return /result|after|payoff|moment/.test(labels) || v.beats.some((b) => b.shot === "E3")
        ? { id: "purpose", status: "good", text: "There's a visible result" }
        : {
            id: "purpose",
            status: "warn",
            text: "Show videos need a visible result",
            detail: "End on what changed, on screen. A before-and-after shot works well.",
          };
    return null;
  }
  const filmingNoFace = new Set(["Voiceover over footage", "Text on screen"]);
  // Pick one library shot per beat with plain rules: position, keywords, filming style,
  // then a variety pass. Claude can do the same with the same ids.
  function planShots(v: Video): { shot: string; direction: string; reason: string }[] {
    const fs = v.filmingStyle || approachOf(v.approach)?.filming[0] || "Talking head";
    const style = L.filmingStyles[fs] || L.filmingStyles["Talking head"];
    const noFace = filmingNoFace.has(fs);
    const n = v.beats.length;
    const pool = L.shotList.filter((s) => !(noFace && s.family === "Subject"));
    const out: { shot: string; direction: string; reason: string }[] = [];
    v.beats.forEach((b, i) => {
      const text = (b.label + " " + b.say + " " + b.screen).toLowerCase();
      let pick = "", reason = "";
      if (i === 0) {
        pick = fs === "Text on screen" ? "D4" : fs === "Voiceover over footage" ? "A4" : fs === "Walk and talk" ? "C4" : "C1";
        reason = pick === "A4" ? "Hook: an intriguing first frame that explains itself." : "Hook: a strong first frame in the first second.";
      } else if (i === n - 1 && n > 2) {
        pick = fs === "Text on screen" ? "D4" : noFace ? (/result|after|payoff/.test(text) ? "E3" : "E1") : fs === "Walk and talk" ? "C4" : "C1";
        reason = noFace ? "Ending: land on how it feels or what changed." : "Call to action: eye contact for the ask.";
      } else if (i === 1 && n > 3 && !["Screen recording", "Green screen", "Two characters"].includes(fs)) {
        pick = fs === "Text on screen" || purposeOf(v) === "Teach" ? "A3" : "A1";
        reason = "Right after the hook, show where we are.";
      } else {
        const scored = pool
          .map((s) => {
            const hits = s.keywords.filter((k) => new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(text));
            const score =
              hits.length * 2 + (style.shots.includes(s.id) ? 1.5 : 0) + 2 * liking("shot", s.id) +
              (s.position.includes("middle") || s.position.includes("any") ? 0.5 : 0) +
              (s.position.includes("payoff") && /result|after|payoff/.test(text) ? 2 : 0);
            return { s, score, hits };
          })
          .sort((x, y) => y.score - x.score);
        const prev = L.shots[out[i - 1]?.shot];
        const best = scored.find((x) => !prev || x.s.framing !== prev.framing || x.s.angle !== prev.angle) || scored[0];
        pick = best.s.id;
        reason = best.hits.length
          ? `Matches "${best.hits[0]}" in this beat.`
          : style.shots.includes(pick)
            ? `A staple of ${fs.toLowerCase()} videos.`
            : "Changes framing from the last shot.";
      }
      // Never more than ~5 s of talking: swap a run of face shots for an insert.
      const prevShot = L.shots[out[i - 1]?.shot];
      if (L.shots[pick]?.family === "Subject" && prevShot?.family === "Subject" && i !== n - 1) {
        pick = text.match(/page|list|screen|number/) ? "D4" : "D1";
        reason = "Breaks up talking with an insert.";
      }
      out.push({ shot: pick, direction: shotDirection(pick, v, b), reason });
    });
    return out;
  }
  function shotDirection(id: string, v: Video, b: Beat) {
    const s = L.shots[id];
    if (!s) return "";
    const calm = /calm|quiet|morning|slow|feel/i.test(b.say + b.label);
    return s.template
      .replace("[subject]", "you")
      .replace("[light]", calm ? "soft window light from the side" : "window light at 45°")
      .replace("[foreground]", "a mug or plant")
      .replace("[place]", "your workspace")
      .replace("[background]", "a lamp or shelf")
      .replace("[surface]", "your desk")
      .replace("[mood light]", "darker, moodier side light")
      .replace("[key line]", shorten(b.say || b.label, 40))
      .replace("[text]", shorten(b.screen || b.say || b.label, 40));
  }
  // ---- Format fit -----------------------------------------------------------
  // Which formats suit an approach, best first. Editorial guidance.
  const formatFit: Record<string, string[]> = {
    Checklist: ["Carousel", "Short video", "Text post"],
    "Mistakes to avoid": ["Carousel", "Short video"],
    Educational: ["Short video", "Carousel", "Long-form video"],
    Comparison: ["Carousel", "Short video"],
    "Before → after": ["Carousel", "Short video"],
    "Hot take": ["Text post", "Short video"],
    "Myth busting": ["Short video", "Carousel"],
    Story: ["Short video", "Long-form video", "Text post"],
    "Behind the scenes": ["Short video", "Long-form video"],
    Experiment: ["Long-form video", "Short video"],
    "Day in the life": ["Short video", "Long-form video"],
    "Relatable moment": ["Short video", "Carousel", "Text post"],
    "Drop in": ["Short video"],
    "Result first": ["Short video", "Carousel"],
    "Reply to a comment": ["Short video", "Text post"],
    Reaction: ["Short video", "Text post"],
    "Problem → solution": ["Short video", "Carousel"],
  };
  function formatsFor(approach: string) {
    const list = formatFit[approach] || ["Short video"];
    return [...list].sort((a, b) => liking("format", b) - liking("format", a));
  }
  // ---- Consultant (built-in) -------------------------------------------------
  // Page-aware recommendations with no network. Claude returns the same shape.
  type RecDraft = Omit<ConsultRec, "id" | "status">;
  function consultLocal(page: string, s: WorkspaceState, v?: Video): { text: string; recs: RecDraft[] } {
    const recs: RecDraft[] = [];
    const active = s.videos.filter((x) => !x.archived);
    if (v && page === "Plan") {
      const goal = v.goal || "Saves";
      if (!v.approach) {
        ranked(goal, v.purpose || "").slice(0, 3).forEach((a) =>
          recs.push({ kind: "approach", value: a, label: a, why: approachOf(a)!.bestFor }),
        );
        return { text: `Three ways to tell "${clean(v.title)}", best for a ${goal} goal first.`, recs };
      }
      const fit = formatsFor(v.approach);
      const fmt = v.contentFormat || "Short video";
      if (fit[0] !== fmt)
        recs.push({ kind: "format", value: fit[0], label: "Make it a " + fit[0].toLowerCase(), why: `${v.approach} works well as a ${fit[0].toLowerCase()}. ${L.formats[fit[0]].description}` });
      if (!v.hook.trim() || !tension.test(v.hook))
        hookChoices(v, 2).forEach((h) => recs.push({ kind: "hook", value: h.text, label: h.text, why: h.style + ": " + L.hookStyles[h.style].description }));
      planCheck(v).items
        .filter((i) => i.status !== "good" && i.fix?.field && i.fix.value)
        .slice(0, 2)
        .forEach((i) => recs.push({ kind: "field", field: i.fix!.field, value: i.fix!.value!, label: i.fix!.value!, why: i.text }));
      const missing = !words(v.audience) ? "who it's for" : !words(v.takeaway) ? "what they walk away with" : "";
      return {
        text: missing
          ? `Tell me ${missing} and my suggestions get sharper. Meanwhile:`
          : recs.length ? "A few ways to make this plan stronger:" : "The plan looks solid. Move on to Make when you're ready.",
        recs,
      };
    }
    if (v && page === "Make") {
      const f = L.formatOf(v);
      if (v.beats.some((b) => !b.say.trim()))
        recs.push({ kind: "act", value: "draftScript", label: `Draft the empty ${L.unitName(v, 2)}`, why: "A first pass you can edit, based on your approach and takeaway." });
      if (f.needsShots && !v.filmingStyle) {
        const fs = approachOf(v.approach)?.filming[0] || "Talking head";
        recs.push({ kind: "filming", value: fs, label: "Film it as " + fs.toLowerCase(), why: L.filmingStyles[fs].description });
      }
      if (f.needsShots && v.beats.some((b) => !b.shot.trim()))
        recs.push({ kind: "act", value: "planShots", label: "Suggest a shot for every beat", why: "Picks from the shot library and varies the framing." });
      scriptCheck(v).items
        .filter((i) => i.status === "warn" && i.fix?.field && i.fix.value)
        .slice(0, 2)
        .forEach((i) => recs.push({ kind: "field", field: i.fix!.field, value: i.fix!.value!, label: i.fix!.label, why: i.text }));
      return { text: recs.length ? `Next for this ${f.unit === "slide" ? "carousel" : f.unit === "paragraph" ? "post" : "video"}:` : "The script is in good shape.", recs };
    }
    if (v && page === "Post") {
      if (v.platforms.some((p) => !v.captions[p]?.trim()))
        recs.push({ kind: "act", value: "draftCaption", label: "Draft the caption from the script", why: "Hook, takeaway and a call to action that matches your goal." });
      if (!v.platforms.every((p) => v.delivery?.[p]?.slot))
        recs.push({ kind: "act", value: "scheduleAll", label: "Schedule it for the next open evening", why: "Keeps one post per day on your calendar." });
      return { text: recs.length ? "To get this out the door:" : "Everything's set to post.", recs };
    }
    if (page === "Ideas") {
      const linked = new Set(active.map((x) => x.ideaId));
      s.bank
        .filter((c) => !c.archived && !linked.has(c.id) && ideaReady(c))
        .slice(0, 3)
        .forEach((c) => recs.push({ kind: "develop", value: c.id, label: "Start: " + c.title, why: "It already has an angle, so it's quick to plan." }));
      return { text: recs.length ? "Ideas that are ready to become videos:" : "Capture a few ideas with a line of detail each, and I'll tell you which are ready.", recs };
    }
    // Home, Videos and anywhere else: the next steps across the pipeline.
    active
      .filter((x) => M.phase(x) !== "Posted")
      .slice(0, 3)
      .forEach((x) => {
        const n = M.nextStep(x);
        recs.push({ kind: "open", value: x.id, label: `${n.label}: ${clean(x.title)}`, why: `It's in ${M.phase(x)}.` });
      });
    const p = pick(s);
    if (p?.kind === "idea") recs.push({ kind: "develop", value: p.id, label: "Start: " + p.title, why: p.reason });
    return { text: recs.length ? "Where I'd put your time next:" : "Nothing in progress. Start a video or capture an idea.", recs };
  }
  // Sequence review: same framing back to back, or too long on a face.
  function shotNotes(v: Video): string[] {
    const notes: string[] = [];
    let talk = 0;
    v.beats.forEach((b, i) => {
      const s = L.shotFor(b.shot), prev = L.shotFor(v.beats[i - 1]?.shot);
      if (s && prev && s.id !== "F1" && s.framing === prev.framing && s.angle === prev.angle)
        notes.push(`Beats ${i} and ${i + 1} use the same framing. Change one so the cut doesn't look like a glitch.`);
      talk = s?.family === "Subject" ? talk + (Number(b.seconds) || 5) : 0;
      if (talk > 5 && s?.family === "Subject" && prev?.family === "Subject")
        notes.push(`Beats ${i}–${i + 1} are over 5 s of talking. Cut to an insert or B-roll in between.`);
    });
    return notes;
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
    const f = L.formatOf(v);
    const Unit = L.unitName(v);
    if (f.slides) {
      const [lo, hi] = f.slides;
      if (v.beats.length < lo || v.beats.length > hi)
        items.push({ id: "count", status: "warn", text: `${v.beats.length} slides; ${lo}–${hi} usually works best` });
      v.beats.forEach((b, i) => {
        if (words(b.say) > (f.wordsPerUnit || 30))
          items.push({ id: "long-" + b.uid, status: "warn", text: `Slide ${i + 1} has ${words(b.say)} words`, detail: `Keep each slide under ${f.wordsPerUnit} words so it reads in a glance.` });
      });
    }
    if (f.chars) {
      const n = v.beats.reduce((t, b) => t + b.say.length, 0);
      if (n > f.chars) items.push({ id: "chars", status: "warn", text: `${n} characters; posts over ${f.chars} get cut off behind "see more"` });
    }
    v.beats.forEach((b, i) => {
      if (!f.targetSeconds) return;
      const secs = Number(b.seconds) || 5,
        spoken = words(b.say) / 2.5;
      if (spoken > secs * 1.25)
        items.push({
          id: "long-" + b.uid,
          status: "warn",
          text: `${cap(Unit)} ${i + 1} runs long`,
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
    const written = (b: Beat) => !!b.say.trim() && (!f.needsScreen || !!b.screen.trim());
    const empty = v.beats.filter((b) => !written(b)).length;
    if (empty)
      items.push({
        id: "empty",
        status: "todo",
        text: `${empty} ${L.unitName(v, empty)} still need words`,
      });
    const review = v.beats.filter((b) => written(b) && !b.accepted).length;
    if (review)
      items.push({
        id: "review",
        status: "todo",
        text: `${review} drafted ${L.unitName(v, review)} not reviewed yet`,
        fix: { label: "Mark all reviewed", act: "acceptAll" },
      });
    const noShot = f.needsShots ? v.beats.filter((b) => !b.shot.trim()).length : 0;
    if (!f.needsShots) return report(items, "script");
    if (noShot)
      items.push({
        id: "shots",
        status: "todo",
        text: `${noShot} beat${noShot > 1 ? "s" : ""} without a shot`,
        fix: { label: "Suggest shots", act: "planShotsLocal" },
      });
    else
      shotNotes(v).forEach((note, i) =>
        items.push({ id: "seq-" + i, status: "warn", text: note }),
      );
    return report(items, "script");
  }
  function beatDrafts(v: Video): { say: string; screen: string }[] {
    const t = clean(v.title || "this");
    const ctx = { topic: t, audience: v.audience || "", takeaway: clean(v.takeaway || ""), goal: v.goal || "Saves", hook: v.hook || t + "." };
    return v.beats.map((b, i) => {
      if (i === 0) return { say: v.hook || t + ".", screen: shorten(v.hook || t, 32) };
      if (i === v.beats.length - 1 && !/takeaway|reflection|fix|lesson|recap|payoff/i.test(b.label))
        return { say: ctaLine[v.goal] || ctaLine.Saves, screen: b.label };
      return { say: beatLine(b.label, ctx), screen: b.label };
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
    usePrefs,
    learn,
    liking,
    emptyPrefs,
    prefsSummary,
    ranked,
    purposeOf,
    directions,
    hookChoices,
    hookOptions,
    writeHook,
    planShots,
    shotNotes,
    formatsFor,
    conceptHooks,
    variations,
    vagueHook,
    ruleFrom,
    consultLocal,
    beatLine,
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
