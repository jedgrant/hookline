const WorkspaceSeed = (() => {
  const domains = [
    "Planning",
    "Drafting",
    "Editing",
    "Feedback",
    "Formatting",
    "Publishing",
  ];
  const platforms = ["TikTok", "Reels", "Shorts"];
  // Each approach (structure) is tagged with the purposes it serves, its best hook styles
  // (first = default) and the filming styles that suit it. See src/core/library.ts.
  const approaches: Record<string, Approach> = {
    Educational: {
      description: "Teach one useful skill with a clear demonstration.",
      bestFor: "Use when viewers need a repeatable method they can save.",
      example:
        "Outline a mystery in three steps: crime, clues, then misdirection.",
      beats: ["Hook", "First lesson", "Second lesson", "Takeaway"],
      purposes: ["Teach"],
      hookStyles: ["List promise", "Question", "Result first"],
      filming: ["Talking head", "Screen recording"],
    },
    "Hot take": {
      description: "Challenge a familiar belief and support your alternative.",
      bestFor:
        "Use when you have a defensible perspective, not just a provocative claim.",
      example:
        "Writing daily is not enough: deliberate practice matters more than streaks.",
      beats: ["Hook", "Problem", "Fix", "CTA"],
      purposes: ["Opinion"],
      hookStyles: ["Bold claim", "Mid-thought", "Question"],
      filming: ["Talking head", "Walk and talk"],
    },
    "Problem \u2192 solution": {
      description:
        "Name a recognizable frustration, explain its cause, and show a fix.",
      bestFor: "Use when your audience is stuck on a specific obstacle.",
      example:
        "Your middle chapters drag because nobody has to choose. Add a costly decision.",
      beats: ["Hook", "Problem", "Cause", "Solution", "Next step"],
      purposes: ["Teach"],
      hookStyles: ["Problem", "Question", "Secret"],
      filming: ["Talking head", "Voiceover over footage"],
    },
    Story: {
      description:
        "Tell a specific experience through tension, a turning point, and a payoff.",
      bestFor:
        "Use when lived experience makes your lesson credible and memorable.",
      example:
        "I cut my favorite chapter. Here is why the book finally worked.",
      beats: ["Hook", "Setup", "Complication", "Turning point", "Payoff"],
      purposes: ["Story"],
      hookStyles: ["Personal confession", "Mid-thought", "Recognizable moment"],
      filming: ["Talking head", "Voiceover over footage"],
    },
    "Before \u2192 after": {
      description: "Make a transformation visible and explain what changed.",
      bestFor:
        "Use when you can show a meaningful contrast with real examples.",
      example:
        "Watch a flat opening become tense after changing just two sentences.",
      beats: ["Hook", "Before", "Change", "After", "Takeaway"],
      purposes: ["Teach", "Show"],
      hookStyles: ["Result first", "Question", "Problem"],
      filming: ["Voiceover over footage", "Text on screen"],
    },
    "Myth busting": {
      description:
        "Test a common claim against evidence, then offer a better rule.",
      bestFor:
        "Use when a misconception leads people toward unhelpful decisions.",
      example:
        "Show why \u201cnever use adverbs\u201d fails in this passage\u2014and when cutting one helps.",
      beats: ["Hook", "Myth", "Evidence", "Better rule", "Takeaway"],
      purposes: ["Opinion", "Teach"],
      hookStyles: ["Bold claim", "Secret", "Question"],
      filming: ["Talking head", "Two characters"],
    },
    Checklist: {
      description: "Organize a few actionable checks around a single outcome.",
      bestFor:
        "Use for practical reference content that viewers may save or share.",
      example:
        "Three questions to ask before sending your draft to a beta reader.",
      beats: ["Hook", "Check one", "Check two", "Check three", "Recap"],
      purposes: ["Teach"],
      hookStyles: ["List promise", "Problem", "Question"],
      filming: ["Text on screen", "Talking head"],
    },
    Comparison: {
      description:
        "Compare two choices using the same criteria and explain the tradeoff.",
      bestFor:
        "Use when viewers need help making a decision; avoid a false universal winner.",
      example:
        "Outline first or discover as you draft? Compare speed, flexibility, and revision cost.",
      beats: [
        "Hook",
        "Options",
        "Criterion one",
        "Criterion two",
        "Recommendation",
      ],
      purposes: ["Teach", "Opinion"],
      hookStyles: ["Question", "Bold claim", "List promise"],
      filming: ["Green screen", "Two characters", "Talking head"],
    },
    "Behind the scenes": {
      description:
        "Reveal the process, decisions, and imperfect work behind a result.",
      bestFor: "Use when the how is as interesting as the finished product.",
      example:
        "Come inside my revision session: what I keep, cut, and question.",
      beats: ["Hook", "Context", "Process", "Decision", "Result"],
      purposes: ["Show", "Story"],
      hookStyles: ["Secret", "Mid-thought", "Result first"],
      filming: ["Voiceover over footage", "Walk and talk"],
    },
    Experiment: {
      description:
        "Set a question, try a method, and report what actually happened.",
      bestFor: "Use when you can show a test and acknowledge its limitations.",
      example:
        "I planned every scene with one question for a week. Here is what changed.",
      beats: ["Hook", "Question", "Method", "Result", "Lesson"],
      purposes: ["Show"],
      hookStyles: ["Result first", "Question", "Personal confession"],
      filming: ["Voiceover over footage", "Talking head"],
    },
    "Relatable moment": {
      description:
        "Open on a moment viewers recognize, say why it matters, show what changed, and leave them something useful.",
      bestFor:
        "Use when the topic feels ordinary. A familiar moment makes it land; you don't need a more interesting topic.",
      example:
        "That moment you reread yesterday's pages and cringe. It means your taste grew. Here's how to use it.",
      beats: ["Hook", "Why it matters", "What changed", "Takeaway"],
      purposes: ["Story", "Teach"],
      hookStyles: ["Recognizable moment", "Personal confession", "Question"],
      filming: ["Text on screen", "Talking head"],
    },
    "Drop in": {
      description:
        "Start mid-action or mid-thought with no preamble, say where it's going, then solve it.",
      bestFor:
        "Use for talking-head videos where a slow intro would lose people. Three moves: drop in, give direction, solve it.",
      example:
        "—so I deleted the whole chapter. Here's how I knew it had to go, and the one question that told me.",
      beats: ["Hook", "Direction", "Solution"],
      purposes: ["Teach", "Opinion"],
      hookStyles: ["Mid-thought", "Bold claim", "Problem"],
      filming: ["Talking head", "Walk and talk"],
    },
    "Result first": {
      description:
        "Open with the finished result, then rewind and show how you got there.",
      bestFor:
        "Use when the result is impressive or surprising on its own. The payoff is the hook.",
      example:
        "A finished chapter outline on one index card. Here's the 10-minute method that got me there.",
      beats: ["Hook", "How I got there", "Steps", "Takeaway"],
      purposes: ["Teach", "Show"],
      hookStyles: ["Result first", "Question", "List promise"],
      filming: ["Voiceover over footage", "Talking head"],
    },
    "Reply to a comment": {
      description:
        "Put a real viewer comment on screen and answer it with one clear example.",
      bestFor:
        "Use when your audience keeps asking the same question. It invites the next comment.",
      example:
        "\u201cHow do you write when you only have 10 minutes?\u201d Here's exactly what I'd do with those 10.",
      beats: ["Hook", "Answer", "Example", "Next question"],
      purposes: ["Teach", "Opinion"],
      hookStyles: ["Question", "Bold claim", "Problem"],
      filming: ["Green screen", "Talking head"],
    },
    "Mistakes to avoid": {
      description: "Name a few common mistakes, show each one, then give the fix.",
      bestFor:
        "Use when beginners keep tripping on the same things. A list with built-in tension.",
      example:
        "3 outlining mistakes that make your middle chapters drag, and the one fix for all of them.",
      beats: ["Hook", "Mistake one", "Mistake two", "Mistake three", "Fix"],
      purposes: ["Teach"],
      hookStyles: ["List promise", "Problem", "Secret"],
      filming: ["Talking head", "Text on screen"],
    },
    "Day in the life": {
      description:
        "Follow one real day, then land on one moment and what it taught you.",
      bestFor:
        "Use to build connection and follows. Works best when the day has one honest moment.",
      example:
        "A writing day with a full-time job: 5 a.m. pages, lunch-break edits, and the moment I almost skipped.",
      beats: ["Hook", "Morning", "Work", "Moment", "Reflection"],
      purposes: ["Show", "Story"],
      hookStyles: ["Recognizable moment", "Mid-thought", "Result first"],
      filming: ["Voiceover over footage", "Walk and talk"],
    },
    Reaction: {
      description:
        "React to a claim or clip people already saw, then say what you'd do instead.",
      bestFor:
        "Use when a popular piece of advice is wrong or incomplete. Credit the source; react to the idea.",
      example:
        "\u201cJust write every day\u201d is everywhere. Here's why it didn't work for me, and what did.",
      beats: ["Hook", "My take", "Why", "What I'd do instead"],
      purposes: ["Opinion"],
      hookStyles: ["Bold claim", "Question", "Mid-thought"],
      filming: ["Green screen", "Talking head"],
    },
  };
  const structures: Record<string, string[]> = Object.fromEntries(
    Object.entries(approaches).map(([name, item]) => [name, item.beats]),
  );
  // Retain the old format for existing projects without presenting it as an approach.
  structures.Carousel = [
    "Hook",
    "Question one",
    "Question two",
    "Reveal",
    "CTA",
  ];
  const topics = [
    [
      "Your outline is a training plan",
      "Questions before you outline",
      "The pre-draft check",
    ],
    [
      "Writing every day is just cardio",
      "Rest days for writers",
      "Same scene, two drafts",
    ],
    [
      "Revising is like renovating a house",
      "Cut one line to rescue a scene",
      "The messy middle",
    ],
    [
      "What your beta reader really meant",
      "Ask for better feedback",
      "A question worth sending",
    ],
    [
      "A cleaner page in five minutes",
      "The chapter break test",
      "Make dialogue easier to scan",
    ],
    [
      "The book blurb test",
      "What belongs in a launch plan",
      "Choose your first reader",
    ],
  ];
  function seed({ idea, concepts, video, beats }: SeedFactory): WorkspaceState {
    const bank = [
      idea("POV: you skipped the outline", "Planning", "Sample"),
      idea("How do you outline a mystery?"),
    ];
    const s: WorkspaceState = {
      bank,
      analogies: [
        idea("Writer fitness"),
        idea("Planning is packing for a camp-out"),
      ],
      videos: [],
      concepts: [],
      discarded: [],
      round: 0,
      weights: [2, 1, 0, 0, 0, 0],
      goal: "Saves",
      seed: "",
      steer: "",
    };
    concepts(s);
    for (const [i, title] of [
      "Writing every day is just cardio",
      "Questions before you outline",
      "Your outline is a training plan",
    ].entries()) {
      const v = video(idea(title, i === 0 ? "Drafting" : "Planning"));
      v.approach = "Hot take";
      v.hook = title + ".";
      v.beats = beats(v.approach, v.hook);
      v.beats.forEach((b, j) =>
        Object.assign(b, {
          say: [
            v.hook,
            "Start with the part you avoid.",
            "Show a small change you can practice today.",
            "Save this for your next draft.",
          ][j],
          accepted: i !== 2 || j === 0,
          shot:
            i < 2
              ? [
                  "Face to camera",
                  "Notebook close-up",
                  "Overhead demo",
                  "Face to camera",
                ][j]
              : "",
          source: i < 2 ? "Original footage" : "",
          filmed: i === 0,
        }),
      );
      v.beats.forEach((b) => {
        b.screen = b.label;
        b.seconds = 5;
        b.audio = "Voiceover";
      });
      if (i === 0) {
        v.markFilmed = true;
        v.markEdited = true;
        v.footage = "Sample shoot · take 2";
        v.cut = "cardio_final.mp4";
        v.captions.TikTok = title;
        v.subtitles = true;
      }
      s.videos.push(v);
    }
    return s;
  }
  return {
    name: "WritingHabit",
    domains,
    platforms,
    structures,
    approaches,
    topics,
    seed,
    shots: [
      "Face to camera",
      "Notebook close-up",
      "Overhead demo",
      "Screen recording",
    ],
    voice: "Plain, encouraging, no jargon",
  };
})();
if (typeof module !== "undefined") module.exports = WorkspaceSeed;
