"use strict";
const Hookline = (() => {
  const config =
    typeof WorkspaceSeed !== "undefined"
      ? WorkspaceSeed
      : (require("./workspace.js") as typeof WorkspaceSeed);
  const { domains, structures, topics } = config;
  const L =
    typeof HooklineLibrary !== "undefined"
      ? HooklineLibrary
      : (require("./library.js") as typeof HooklineLibrary);
  // Every platform any format can post to; a video uses its format's list by default.
  const platforms = [...new Set(Object.values(L.formats).flatMap((f) => f.platforms))];
  const stages = [
    "Planning",
    "Scripted",
    "Ready to film",
    "Filmed",
    "Edited",
    "Ready to post",
    "Scheduled",
    "Posted",
  ];
  const id = () => crypto.randomUUID();
  function idea(title: string, domain = "Planning", source = "Typed"): Idea {
    return {
      id: id(),
      title,
      domain,
      source,
      angle: "",
      pinned: false,
      saved: false,
    };
  }
  function beats(approach: string, hook = ""): Beat[] {
    return structures[approach].map((label, i) => ({
      uid: id(),
      label,
      say: i === 0 ? hook : "",
      screen: "",
      accepted: !!hook && i === 0,
      shot: "",
      source: "",
      filmed: false,
      version: 0,
    }));
  }
  function video(item: Idea, goal = "Saves"): Video {
    return {
      id: id(),
      ideaId: item.id,
      title: item.title,
      angle: item.angle,
      domain: item.domain,
      goal,
      approach: "",
      hook: "",
      format: "9:16",
      contentFormat: "Short video",
      platforms: [...L.formats["Short video"].platforms],
      beats: [],
      captions: {},
      cover: "",
      frame: "",
      shortsTitle: "",
      footage: "",
      cut: "",
      subtitles: false,
      slot: "",
      posted: "",
      filmBy: "",
      editBy: "",
      notes: "",
      history: [],
    };
  }
  function checks(v: Video) {
    const f = L.formatOf(v);
    const script = !!(
      v.platforms.length &&
      v.domain &&
      v.approach &&
      v.hook.trim() &&
      v.beats.length &&
      v.beats.every((b) => b.say.trim() && (!f.needsScreen || b.screen.trim()) && b.accepted)
    );
    const shots =
      script &&
      (!f.needsShots || v.beats.every((b) => b.shot.trim() && b.audio && b.source.trim()));
    return {
      script,
      shots,
      filmed: !f.production || !!v.markFilmed,
      edited: !f.production || !!(v.cut.trim() && v.markEdited),
      captions:
        v.platforms.length > 0 &&
        v.platforms.every((p) => v.captions[p]?.trim()),
      title: !v.platforms.some((p) => p === "Shorts" || p === "YouTube") || !!v.shortsTitle.trim(),
      cover: !f.needsShots || !!(v.cover.trim() && v.frame.trim()),
    };
  }
  function stage(v: Video) {
    const c = checks(v);
    if (!c.script) return "Planning";
    if (!c.shots) return "Scripted";
    if (!c.filmed) return "Ready to film";
    if (!c.edited) return "Filmed";
    if (!Object.values(c).every(Boolean)) return "Edited";
    if (!v.platforms.every((p) => v.delivery?.[p]?.slot))
      return "Ready to post";
    return v.platforms.every((p) => v.delivery?.[p]?.posted)
      ? "Posted"
      : "Scheduled";
  }
  // Phase groups the eight stages into the three steps a creator sees.
  function phase(v: Video): Phase {
    if (!v.approach || !v.hook.trim() || !v.beats.length) return "Plan";
    const st = stage(v);
    if (["Planning", "Scripted", "Ready to film"].includes(st)) return "Make";
    return st === "Posted" ? "Posted" : "Post";
  }
  // The single most useful thing to do next on a video. Plain rules, no AI.
  function nextStep(v: Video): NextStep {
    const c = checks(v);
    if (!v.approach && !(v.audience || "").trim())
      return { step: "Plan", label: "Say who it's for" };
    if (!v.approach) return { step: "Plan", label: "Choose how to tell it" };
    if (!v.hook.trim()) return { step: "Plan", label: "Pick a hook" };
    const f = L.formatOf(v);
    const unit = (n: number) => L.unitName(v, n);
    if (!v.beats.length) return { step: "Make", label: "Draft the script" };
    const unwritten = v.beats.filter((b) => !b.say.trim() || (f.needsScreen && !b.screen.trim()));
    if (unwritten.length)
      return {
        step: "Make",
        label:
          unwritten.length === v.beats.length
            ? f.unit === "slide" ? "Write the slides" : "Draft the script"
            : "Finish " + unwritten.length + " " + unit(unwritten.length),
      };
    const review = v.beats.filter((b) => !b.accepted).length;
    if (review)
      return {
        step: "Make",
        label: "Review " + review + " drafted " + unit(review),
      };
    if (!c.script) return { step: "Make", label: "Finish the script" };
    if (!c.shots) return { step: "Make", label: "Add shot details" };
    if (!c.filmed)
      return {
        step: "Make",
        label: f.makeVerb + " " + v.beats.length + " " + (f.needsShots ? "shot" + (v.beats.length > 1 ? "s" : "") : unit(v.beats.length)),
      };
    if (!c.edited) return { step: "Post", label: f.unit === "slide" ? "Export the slides" : "Add the final cut" };
    if (!c.captions) return { step: "Post", label: "Write the caption" };
    if (!c.cover) return { step: "Post", label: "Add a cover" };
    if (!c.title) return { step: "Post", label: "Add a title" };
    if (!v.platforms.every((p) => v.delivery?.[p]?.slot))
      return { step: "Post", label: "Schedule it" };
    if (!v.platforms.every((p) => v.delivery?.[p]?.posted))
      return { step: "Post", label: "Mark it posted" };
    return { step: "Post", label: "Posted" };
  }
  function concepts(s: WorkspaceState) {
    const focus = domains.flatMap((d, i) => Array(s.weights[i]).fill(d));
    if (!focus.length) focus.push(...domains);
    const next = s.concepts.filter((c) => c.pinned);
    const used = new Set([...s.discarded, ...next.map((c) => c.title)]);
    for (let k = 0; next.length < 6; k++) {
      const d = focus[(s.round + k) % focus.length],
        n = Math.floor(k / focus.length) + s.round;
      const subject = s.seed.trim() || topics[domains.indexOf(d)][n % 3];
      const forms = [
        subject,
        "A common mistake with " + subject,
        "Three ways to rethink " + subject,
        "Before and after: " + subject,
        "What changed my mind about " + subject,
        "Try this with " + subject,
      ];
      let title = forms[(s.round + k) % forms.length];
      if (k >= focus.length * 18) title += " · variation " + (k + 1);
      if (used.has(title)) continue;
      used.add(title);
      const c = idea(title, d, "Sample");
      c.angle =
        "Show one concrete " +
        d.toLowerCase() +
        " example. " +
        (
          {
            Saves: "End with a reusable checklist.",
            Comments: "Invite viewers to share their take.",
            Shares: "Give viewers something to send a friend.",
            Follows: "Preview the next installment.",
          } as Record<string, string>
        )[s.goal] +
        (s.steer ? " Direction: " + s.steer : "");
      next.push(c);
    }
    s.concepts = next;
    s.round++;
  }
  const seed = () => config.seed({ idea, concepts, video, beats });
  return {
    domains,
    platforms,
    stages,
    structures,
    idea,
    video,
    beats,
    checks,
    stage,
    phase,
    nextStep,
    concepts,
    seed,
  };
})();
if (typeof module !== "undefined") module.exports = Hookline;
