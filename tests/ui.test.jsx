import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { App } from "../src/app.tsx";
function setup() {
  const storage = new Map();
  const ctx = vm.createContext({
    document: { querySelector: () => null, addEventListener() {} },
    location: { hash: "#Home", protocol: "file:", search: "" },
    window: { addEventListener() {}, scrollTo() {} },
    localStorage: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
    },
    crypto,
    structuredClone,
    setTimeout: () => 1,
    clearTimeout() {},
  });
  for (const f of ["workspace", "library", "model", "assist", "workspace-sync", "app"])
    vm.runInContext(fs.readFileSync("public/" + f + ".js", "utf8"), ctx);
  globalThis.window = ctx.window;
  globalThis.location = ctx.location;
  globalThis.localStorage = ctx.localStorage;
  return {
    ctx,
    run: (code) => vm.runInContext(code, ctx),
    render: () => renderToStaticMarkup(<App />),
  };
}
test("React routes render shadcn controls and the Plan, Make, Post steps", () => {
  const a = setup();
  for (const page of [
    "Home",
    "New",
    "Ideas",
    "Videos",
    "Ideabank",
    "Pipeline",
    "Calendar",
    "Search",
    "Account",
    "Team",
  ]) {
    a.ctx.location.hash = "#" + page;
    const html = a.render();
    assert.match(html, /<h1/);
    assert.match(html, /data-slot="button"/);
    assert.doesNotMatch(html, /data-act=|Production queue|>Ideate</);
  }
  const id = a.run("s.videos[0].id");
  for (const tab of ["Plan", "Make", "Post", "Brief", "History", "Script", "Package"]) {
    a.ctx.location.hash = "#video/" + id + "/" + tab;
    const html = a.render();
    assert.match(html, /aria-label="Video steps"/);
    assert.match(html, /data-slot="card"/);
    assert.doesNotMatch(html, /role="tablist"/);
  }
  a.ctx.location.hash = "#video/" + id + "/Make";
  assert.match(a.render(), /aria-current="step"[^>]*>[\s\S]*?Make/);
});
test("Idea Type filters and description search match the displayed cards", () => {
  const a = setup();
  a.ctx.location.hash = "#Ideabank";
  a.run(
    "s.bank.push({...M.idea('Series test'),ideaType:'Series',descriptionText:'A unique phrase'});UI.bank='Series'",
  );
  assert.match(a.render(), /Series test/);
  assert.doesNotMatch(a.render(), /How do you outline a mystery/);
  a.run("UI.bank='Analogy'");
  assert.doesNotMatch(a.render(), /Series test/);
  assert.match(a.render(), /Writer fitness/);
  a.run("UI.bank='All types';UI.filter='unique phrase'");
  assert.match(a.render(), /Series test/);
  assert.doesNotMatch(a.render(), /Writer fitness/);
});
test("React store notifies on typing and supports unsubscribing", () => {
  const a = setup();
  let updates = 0;
  const stop = window.HooklineStore.subscribe(() => updates++);
  window.HooklineStore.setField("ui.newTitle", "New title");
  assert.equal(window.HooklineStore.read().UI.newTitle, "New title");
  assert.ok(updates);
  const count = updates;
  stop();
  window.HooklineStore.setField("ui.newTitle", "Other title");
  assert.equal(updates, count);
});
test("Plan resolves analogy records by ID, reflects edits, and preserves links through sync", () => {
  const a = setup();
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  const analogyId = a.run("s.analogies[0].id");
  window.HooklineStore.dispatch("linkAnalogy", analogyId);
  assert.equal(a.run("s.videos[0].analogyId"), analogyId);
  a.run(
    "s.analogies[0].title='A renamed comparison';s.analogies[0].notes='Test its limits'",
  );
  assert.match(a.render(), /A renamed comparison/);
  assert.match(a.render(), /Test its limits/);
  window.HooklineStore.setField("v.audience", "New writers");
  window.HooklineStore.setField("v.takeaway", "Plan one scene");
  a.run("s=WorkspaceSync.hydrate(WorkspaceSync.records(s))");
  assert.equal(a.run("s.videos[0].analogyId"), analogyId);
  assert.equal(a.run("s.videos[0].audience"), "New writers");
  window.HooklineStore.dispatch("linkAnalogy", "missing");
  assert.equal(a.run("s.videos[0].analogyId"), analogyId);
  a.run("s.analogies[0].archived=true");
  assert.match(a.render(), /This analogy is archived/);
  window.HooklineStore.dispatch("linkAnalogy", "");
  assert.equal(a.run("s.videos[0].analogyId"), "");
});
test("Every available approach creates its own script outline and retains an existing draft until confirmed", () => {
  const a = setup();
  a.ctx.location.hash = "#video/" + a.run("s.videos[0].id") + "/Plan";
  const approaches = window.HooklineStore.config.approaches;
  assert.ok(Object.keys(approaches).length >= 10);
  for (const [name, item] of Object.entries(approaches)) {
    assert.ok(item.description && item.bestFor && item.example);
    a.run("s.videos[0].approach='';s.videos[0].beats=[]");
    window.HooklineStore.dispatch("approach", name);
    assert.deepEqual(
      Array.from(a.run("s.videos[0].beats.map(b=>b.label)")),
      Array.from(item.beats),
    );
  }
  a.run("s.videos[0].beats[0].say='Keep this draft'");
  window.HooklineStore.dispatch("approach", "Story");
  assert.equal(a.run("s.videos[0].beats[0].say"), "Keep this draft");
  assert.equal(a.run("confirmation.id"), "Story");
});
test("Idea cards show readiness, one main action, and keep the rest in overflow", () => {
  const a = setup();
  a.run(
    "s.bank=[M.idea('Linked idea'),M.idea('Unlinked idea')];s.bank[1].descriptionText='A clear angle with enough words to start';s.videos=[M.video(s.bank[0])]",
  );
  a.ctx.location.hash = "#Ideas";
  const html = a.render();
  assert.match(html, /Open video/);
  assert.match(html, />Make this</);
  assert.match(html, /Ready to make/);
  assert.match(html, /Needs an angle/);
  assert.match(html, /aria-label="Actions for Linked idea"/);
  assert.doesNotMatch(html, />Archive idea</);
});
test("Plan shows recommended approaches first, and every approach on request", () => {
  const a = setup();
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  let html = a.render();
  const shown = (h) => (h.match(/aria-label="Select /g) || []).length;
  // A chosen approach collapses the list to that one card.
  assert.equal(shown(html), 1);
  assert.match(html, />Show other approaches</);
  window.HooklineStore.dispatch("showAll");
  html = a.render();
  assert.match(html, /Recommended for Saves/);
  const names = Object.keys(window.HooklineStore.config.approaches);
  const positions = names.map((name) => html.indexOf('aria-label="Select ' + name + '"'));
  assert.ok(positions.every((p) => p >= 0), "every approach is listed");
  const best = window.HooklineStore.assist.ranked("Saves")[0];
  assert.ok(html.indexOf('aria-label="Select ' + best + '"') <= Math.min(...positions.filter((p, i) => names[i] !== a.run("s.videos[0].approach"))));
  a.ctx.location.hash = "#video/" + id + "/Make";
  const make = a.render();
  assert.match(make, /Script and shots/);
  assert.match(make, /Edits save automatically/);
  assert.doesNotMatch(make, />Accept<|>Accept all drafts</);
});
test("Plan check flags a hook without tension and applies the fix", () => {
  const a = setup();
  const id = a.run("s.videos[2].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  const report = a.run("A.planCheck(s.videos[2])");
  const hook = report.items.find((i) => i.id === "hook");
  assert.equal(hook.status, "warn");
  window.HooklineStore.dispatch("consultOpen");
  assert.match(a.render(), /has no tension/);
  window.HooklineStore.dispatch("applyFix", "plan|hook");
  assert.equal(a.run("s.videos[2].hook"), hook.fix.value);
  assert.equal(a.run("s.videos[2].beats[0].say"), hook.fix.value);
  assert.equal(a.run("A.planCheck(s.videos[2]).items.find(i=>i.id==='hook').status"), "good");
});
test("Next step walks a new video from Plan to Post", () => {
  const a = setup();
  a.run("globalThis.t=M.video(M.idea('Test'))");
  assert.deepEqual({ ...a.run("M.nextStep(t)") }, { step: "Plan", label: "Say who it's for" });
  a.run("t.audience='New writers who stall'");
  assert.equal(a.run("M.nextStep(t).label"), "Choose how to tell it");
  a.run("t.approach='Checklist';t.beats=M.beats('Checklist')");
  assert.equal(a.run("M.nextStep(t).label"), "Pick a hook");
  a.run("t.hook='Most people get this wrong'");
  assert.equal(a.run("M.phase(t)"), "Make");
  assert.equal(a.run("M.nextStep(t).label"), "Draft the script");
  a.run("t.beats.forEach(b=>{b.say='Line';b.screen='Text';b.accepted=false})");
  assert.match(a.run("M.nextStep(t).label"), /^Review 5 drafted beats$/);
});
test("Without Claude, suggestions use the built-in rules and can be turned off", () => {
  const a = setup();
  a.ctx.location.hash = "#New";
  window.HooklineStore.setField("ui.about", "Outlining a novel is like a training plan");
  window.HooklineStore.dispatch("directions");
  const dirs = a.run("UI.directions");
  assert.equal(dirs.length, 3);
  assert.equal(dirs.filter((d) => d.recommended).length, 1);
  assert.equal(a.run("UI.directionSource"), "Built-in");
  let html = a.render();
  // Never presented as AI: the page says Claude isn't available and why.
  assert.match(html, /Built-in templates, not AI/);
  assert.match(html, /Claude isn(’|'|&#x27;)t available: you(’|'|&#x27;)re not signed in/);
  assert.match(html, /Use built-in templates \(no AI\)/);
  assert.match(a.run("noticeState.text"), /^Built-in template, not AI/);
  window.HooklineStore.dispatch("useDirection", "0");
  assert.equal(a.run("s.videos[0].approach"), dirs[0].approach);
  assert.equal(a.run("s.videos[0].hook"), dirs[0].hook);
  a.ctx.location.hash = "#Home";
  assert.match(a.render(), /My pick for today/);
  window.HooklineStore.dispatch("toggleAssist");
  html = a.render();
  assert.doesNotMatch(html, /My pick for today/);
  a.ctx.location.hash = "#New";
  assert.doesNotMatch(a.render(), /Show me ways to make it/);
  assert.match(a.render(), /Start blank/);
});

test("Relatable moment approach has its four-part outline and a hook with tension", () => {
  const { run } = setup();
  assert.equal(
    run('WorkspaceSeed.approaches["Relatable moment"].beats.join("|")'),
    "Hook|Why it matters|What changed|Takeaway",
  );
  const r = run('HooklineAssist.directions("rereading yesterday\'s pages and cringing", "Shares")');
  assert.equal(r[0].approach, "Relatable moment");
  assert.match(r[0].hook, /\?/);
});

test("Drop in approach has three beats and is recommended for saves", () => {
  const { run } = setup();
  assert.equal(run('WorkspaceSeed.approaches["Drop in"].beats.join("|")'), "Hook|Direction|Solution");
  const r = run('JSON.stringify(HooklineAssist.directions("cutting a chapter you love", "Saves").map(d => [d.approach, d.hook]))');
  const list = JSON.parse(r);
  assert.ok(list.some(([a]) => a === "Drop in"));
  const hook = list.find(([a]) => a === "Drop in")[1];
  assert.match(hook, /why/);
});

test("Directions compose different purposes with a beat plan and carry it into the video", () => {
  const { run } = setup();
  const list = JSON.parse(run('JSON.stringify(HooklineAssist.directions("Most writers quit their first draft in the messy middle", "Saves"))'));
  assert.equal(list.length, 3);
  assert.equal(new Set(list.map((d) => d.purpose)).size, 3, "three different purposes");
  for (const d of list) {
    assert.ok(d.hookStyle && d.filmingStyle && d.angle);
    assert.equal(d.outline.length, d.beats.length);
    assert.ok(d.outline.every((o) => o.line.length > 10));
  }
  const teach = JSON.parse(run('JSON.stringify(HooklineAssist.directions("cutting adverbs", "Saves", "Teach"))'));
  assert.ok(teach.every((d) => d.purpose === "Teach"));
  run('UI.about = "Most writers quit in the messy middle"; dispatch("directionsLocal"); dispatch("useDirection", "0")');
  const v = JSON.parse(run("JSON.stringify(s.videos[0])"));
  assert.ok(v.purpose && v.hookStyle && v.filmingStyle);
  assert.ok(v.beats.slice(1).every((b) => b.say && !b.accepted), "beat plan arrives as drafts to review");
});

test("Built-in shot planning uses library ids, respects filming style and varies framing", () => {
  const { run } = setup();
  run('UI.about = "Rereading yesterday pages"; dispatch("directionsLocal"); dispatch("useDirection", "0")');
  run('const v = s.videos[0]; v.filmingStyle = "Voiceover over footage"; v.beats.forEach(b => b.shot = ""); location.hash = "#video/" + v.id + "/Make"; dispatch("planShotsLocal")');
  const beats = JSON.parse(run("JSON.stringify(s.videos[0].beats)"));
  const shots = beats.map((b) => b.shot);
  assert.ok(shots.every((id) => run(`!!HooklineLibrary.shots["${id}"]`)), shots.join());
  assert.ok(!shots.some((id) => id.startsWith("C")), "no face shots in a voiceover video");
  assert.ok(beats.every((b) => b.direction && b.shotReason));
  for (let i = 1; i < shots.length; i++) {
    const [a, b] = [run(`HooklineLibrary.shots["${shots[i - 1]}"]`), run(`HooklineLibrary.shots["${shots[i]}"]`)];
    assert.ok(a.framing !== b.framing || a.angle !== b.angle, "no same-framing cut at " + i);
  }
  assert.equal(run('HooklineLibrary.shotFor("Face to camera").id'), "C1", "legacy shot names still resolve");
});

test("Opinion videos check that the hook takes a side, and the shot panel teaches without AI", () => {
  const a = setup();
  a.run('const v = s.videos[0]; v.purpose = "Opinion"; v.hook = "Here is a thought about outlines."');
  const item = a.run('HooklineAssist.planCheck(s.videos[0]).items.find(i => i.id === "purpose")');
  assert.equal(item.status, "warn");
  assert.match(item.fix.value, /opinion/i);
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Make";
  a.run('UI.sample = false; dispatch("learn", "D1")');
  assert.equal(a.run("UI.learn"), "D1");
  const make = a.render();
  assert.match(make, /Filming style/);
  assert.match(make, /Learn this shot/);
});

test("Choices teach Hookline the creator's taste, compactly and reversibly", () => {
  const { run } = setup();
  const before = run('HooklineAssist.ranked("Saves").join("|")');
  const idx = run('HooklineAssist.ranked("Saves").indexOf("Reaction")');
  run('for (let i = 0; i < 6; i++) HooklineAssist.learn(s.prefs ??= HooklineAssist.emptyPrefs(), "approach", "Reaction", true)');
  const after = run('HooklineAssist.ranked("Saves")');
  assert.ok(after.indexOf("Reaction") < idx, "a liked approach moves up");
  assert.ok(after.indexOf("Reaction") >= 5, "but not past the goal's best fits");
  run('UI.about = "Outlines"; dispatch("directionsLocal"); dispatch("passDirection", "1")');
  assert.equal(run("UI.directions.length"), 2);
  run('s.prefs.likes = "short hooks\\npersonal stories"; s.prefs.hooks = ["a","b","c","d"]');
  const summary = run("HooklineAssist.prefsSummary()");
  assert.match(summary, /Often chooses approaches: Reaction/);
  assert.match(summary, /Likes: short hooks; personal stories/);
  assert.ok(summary.length <= 700);
  run('dispatch("resetPrefs")');
  assert.equal(run('HooklineAssist.ranked("Saves").join("|")'), before);
  assert.equal(run("s.prefs.likes"), "short hooks\npersonal stories", "written notes survive a reset");
});

test("The AI function is locked to Opus 5.5 with capped effort and output", () => {
  const src = fs.readFileSync("functions/src/index.ts", "utf8");
  assert.match(src, /const ALLOWED_MODELS = \["claude-opus-5-5"\];/);
  assert.match(src, /const ALLOWED_EFFORTS = \["low", "medium"\] as const;/);
  assert.match(src, /max_tokens: MAX_TOKENS\[kind\]/);
  assert.doesNotMatch(src, /claude-fable|fallbacks:/i, "no other model can run");
});

test("Changing approach never leaves undefined fields that Firestore would reject", () => {
  const { run } = setup();
  run('const v = s.videos[0]; v.options = ["x"]; v.optionStyles = ["Question"]; v.beats = []; location.hash = "#video/" + v.id + "/Plan"; dispatch("approach", "Story")');
  assert.equal(run('Object.entries(s.videos[0]).filter(([, x]) => x === undefined).map(([k]) => k).join()'), "");
});

test("Cloud writes drop undefined values but keep Firestore sentinels", () => {
  const c = vm.createContext({});
  vm.runInContext(fs.readFileSync("public/cloud.js", "utf8").split("\nconst firebaseConfig")[0] + ";this.d=defined;", c);
  class Sentinel {}
  const out = c.d({ a: undefined, b: { c: undefined, d: 1 }, e: [1, undefined], t: new Sentinel() });
  assert.equal(JSON.stringify(out), '{"b":{"d":1},"e":[1],"t":{}}');
  assert.ok(out.t instanceof Sentinel);
});
test("Format changes what Make asks for: slides for a carousel, paragraphs for a text post", () => {
  const a = setup();
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  window.HooklineStore.dispatch("contentFormat", "Carousel");
  assert.equal(a.run("s.videos[0].contentFormat"), "Carousel");
  assert.equal(a.run("s.videos[0].platforms.join()"), "Instagram,LinkedIn,TikTok");
  assert.equal(a.run("s.videos[0].format"), "4:5");
  a.ctx.location.hash = "#video/" + id + "/Make";
  const make = a.render();
  assert.match(make, /<h2[^>]*>Slides<\/h2>/);
  assert.match(make, />Headline</);
  assert.doesNotMatch(make, /Suggest shots|Filming style/);
  a.run("s.videos[0].markFilmed=false;s.videos[0].beats.forEach(b=>{b.say='Line';b.screen='Title';b.accepted=true;b.shot=''})");
  assert.equal(a.run("M.checks(s.videos[0]).shots"), true);
  assert.match(a.run("M.nextStep(s.videos[0]).label"), /^Design \d+ slides$/);
  window.HooklineStore.dispatch("contentFormat", "Text post");
  assert.equal(a.run("s.videos[0].platforms.join()"), "LinkedIn,X,Threads");
  a.run("s.videos[0].beats.forEach(b=>{b.screen='';b.accepted=false})");
  window.HooklineStore.dispatch("acceptAll");
  assert.equal(a.run("s.videos[0].beats.every(b=>b.accepted)"), true);
  const c = a.run("M.checks(s.videos[0])");
  assert.equal(c.filmed && c.edited && c.cover, true);
});
test("Consultant suggests for the page, applies a pick, and remembers why one was passed", () => {
  const a = setup();
  a.run("globalThis.t=M.video(M.idea('Outlining a novel'));t.audience='New novelists';t.takeaway='A one-page outline';s.videos.unshift(t)");
  const id = a.run("t.id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  window.HooklineStore.dispatch("consultOpen");
  const live = a.run("window.HooklineStore.helpers.liveConsult()");
  assert.ok(live.recs.length >= 2 && live.recs.every((r) => r.kind === "approach"));
  assert.match(a.render(), />Switch to this</);
  const passed = live.recs[1].value;
  window.HooklineStore.dispatch("consultDiscard", "live|r1");
  const mid = a.run("t.consult[0].id");
  assert.equal(a.run("t.consult[0].recs[1].status"), "discarded");
  assert.match(a.render(), /What made it a no/);
  window.HooklineStore.dispatch("consultReason", mid + "|r1|Not my style");
  assert.match(a.run("s.prefs.reasons.join()"), /Passed on .+: Not my style/);
  assert.match(a.run("A.prefsSummary()"), /Not my style/);
  window.HooklineStore.dispatch("consultAccept", mid + "|r0");
  assert.equal(a.run("t.approach"), live.recs[0].value);
  assert.ok(a.run("t.beats.length") > 0);
  // Asking again never brings back what was passed on.
  window.HooklineStore.dispatch("consultRefresh");
  const all = a.run("t.consult.slice(1).flatMap(m=>m.recs||[]).map(r=>r.kind+'|'+r.value)");
  assert.ok(!all.includes("approach|" + passed));
  // Without Claude, a question gets a built-in answer instead of an error.
  window.HooklineStore.setField("ui.consultInput", "What next?");
  window.HooklineStore.dispatch("consultAsk");
  assert.equal(a.run("t.consult.at(-2).role"), "user");
  assert.match(a.run("t.consult.at(-1).text"), /Claude isn't available: you're not signed in.*not AI/);
});
test("Consultant only applies whitelisted changes", () => {
  const a = setup();
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  a.run(
    "s.videos[0].consult=[{id:'m1',role:'assistant',text:'x',at:'',recs:[{id:'r0',kind:'field',field:'s.goal',value:'Hacked',label:'x',why:'',status:'open'},{id:'r1',kind:'act',value:'archiveVideo',label:'x',why:'',status:'open'},{id:'r2',kind:'field',field:'v.takeaway',value:'Write one page',label:'x',why:'',status:'open'}]}]",
  );
  const goal = a.run("s.goal");
  window.HooklineStore.dispatch("consultAccept", "m1|r0");
  window.HooklineStore.dispatch("consultAccept", "m1|r1");
  window.HooklineStore.dispatch("consultAccept", "m1|r2");
  assert.equal(a.run("s.goal"), goal);
  assert.equal(a.run("!!s.videos[0].archived"), false);
  assert.equal(a.run("s.videos[0].takeaway"), "Write one page");
});
test("New video gives 3 filled-in concepts, each with 3 hooks, and starts from the picked hook", () => {
  const a = setup();
  a.ctx.location.hash = "#New";
  window.HooklineStore.setField("ui.about", "Outlining a novel is like a training plan");
  window.HooklineStore.dispatch("directions");
  const ds = a.run("UI.directions");
  assert.equal(ds.length, 3);
  for (const d of ds) {
    assert.equal(d.hooks.length, 3);
    assert.equal(new Set(d.hooks.map((h) => h.style)).size, 3);
    assert.ok(a.run("HooklineLibrary.formats")[d.format]);
    assert.equal(d.outline.length, d.beats.length);
  }
  const html = a.render();
  assert.match(html, /3 ways to open/);
  assert.match(html, />Start with this concept</);
  assert.doesNotMatch(html, /aria-label="Consultant"|Open consultant/);
  window.HooklineStore.dispatch("conceptHook", "0|2");
  const chosen = ds[0].hooks[2];
  window.HooklineStore.dispatch("useDirection", "0");
  assert.equal(a.run("s.videos[0].hook"), chosen.text);
  assert.equal(a.run("s.videos[0].hookStyle"), chosen.style);
  assert.equal(a.run("s.videos[0].contentFormat"), ds[0].format);
  assert.equal(a.run("s.videos[0].options.length"), 3);
});
test("Each concept gets new versions one at a time, added to the set; rule-like notes are offered as style rules", () => {
  const a = setup();
  a.ctx.location.hash = "#New";
  window.HooklineStore.setField("ui.about", "Outlining a novel is like a training plan");
  window.HooklineStore.dispatch("directions");
  const first = a.run("UI.directions[0].title");
  const about = a.run("UI.about");
  window.HooklineStore.dispatch("iterate", "0|Never use questions as hooks");
  assert.equal(a.run("UI.directions.length"), 4);
  assert.equal(a.run("UI.directions[1].variantOf"), first);
  assert.ok(a.run("UI.directions[1].hooks.length===3&&UI.directions[1].hooks.every(h=>h.cover)"));
  assert.equal(a.run("UI.about"), about);
  assert.match(a.run("UI.ruleAsk.text"), /Never use questions as hooks/);
  assert.match(a.render(), /Should this be a rule for all your content/);
  window.HooklineStore.dispatch("ruleAdd", "Never use questions as hooks");
  assert.equal(a.run("s.prefs.rules.join()"), "Never use questions as hooks");
  assert.equal(a.run("UI.ruleAsk"), undefined);
  assert.match(a.run("A.prefsSummary()"), /^Style rules: 1\. Never use questions as hooks/);
  // A plain note is not a rule. A second version goes after the first, and a version of a version stays in the group.
  window.HooklineStore.dispatch("iterate", "0|aim it at beginners");
  assert.equal(a.run("UI.ruleAsk"), undefined);
  assert.equal(a.run("UI.directions[2].steer"), "aim it at beginners");
  window.HooklineStore.dispatch("iterate", "2|");
  assert.equal(a.run("UI.directions.length"), 6);
  assert.equal(a.run("UI.directions[3].variantOf"), first);
  assert.notEqual(a.run("UI.directions[4].variantOf"), first);
  // Picking a hook also sets the matching cover text.
  window.HooklineStore.dispatch("conceptHook", "0|1");
  const h = a.run("UI.directions[0].hooks[1]");
  window.HooklineStore.dispatch("useDirection", "0");
  assert.equal(a.run("s.videos[0].cover"), h.cover);
});
test("Plan check flags a hook that doesn't name the topic", () => {
  const a = setup();
  assert.equal(a.run("A.vagueHook('I did everything right and still felt stuck', 'Writing every day is overrated')"), true);
  assert.equal(a.run("A.vagueHook('Why writing every day won\\'t finish your novel', 'Writing every day is overrated')"), false);
});
test("Concepts can be saved for later and started from Ideas with their hooks and beats", () => {
  const a = setup();
  a.ctx.location.hash = "#New";
  window.HooklineStore.setField("ui.about", "Outlining a novel is like a training plan");
  window.HooklineStore.dispatch("directions");
  window.HooklineStore.dispatch("conceptHook", "1|2");
  window.HooklineStore.dispatch("saveConcept", "0");
  window.HooklineStore.dispatch("saveConcept", "1");
  assert.equal(a.run("s.bank.filter(c=>c.concept).length"), 2);
  assert.match(a.render(), />Saved to Ideas</);
  assert.match(a.render(), /Saved concepts \(2\)/);
  // Saving again updates the same idea instead of adding another.
  window.HooklineStore.dispatch("saveConcept", "1");
  assert.equal(a.run("s.bank.filter(c=>c.concept).length"), 2);
  const saved = a.run("s.bank.find(c=>c.concept&&c.concept.pick===2)");
  a.ctx.location.hash = "#Ideas";
  window.HooklineStore.dispatch("banktab", "Concepts");
  assert.match(a.render(), />Start from this concept</);
  window.HooklineStore.dispatch("develop", saved.id);
  const v = a.run("s.videos[0]");
  assert.equal(v.ideaId, saved.id);
  assert.equal(v.hook, saved.concept.hooks[2].text);
  assert.equal(v.cover, saved.concept.hooks[2].cover);
  assert.equal(v.approach, saved.concept.approach);
  assert.equal(v.contentFormat, saved.concept.format);
  assert.equal(v.options.length, 3);
});
test("A failed Claude call changes nothing and offers retry or the built-in templates", async () => {
  const a = setup();
  a.ctx.location.hash = "#New";
  a.run("cloud={assist:async(kind)=>{const e=new Error('The Anthropic account is out of credit.');e.code='functions/failed-precondition';throw e}}");
  window.HooklineStore.setField("ui.about", "Outlining a novel is like a training plan");
  window.HooklineStore.dispatch("directions");
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(a.run("UI.directions.length"), 0);
  assert.equal(a.run("UI.aiFailed.reason"), "The Anthropic account is out of credit");
  assert.match(a.render(), /Claude couldn(’|'|&#x27;)t help: The Anthropic account is out of credit/);
  window.HooklineStore.dispatch("aiLocal");
  assert.equal(a.run("UI.directions.length"), 3);
  assert.equal(a.run("UI.directionSource"), "Built-in");
});
test("Signed out on the hosted app, only the sign-in screen shows", () => {
  const a = setup();
  a.ctx.location.protocol = "https:";
  a.ctx.location.hash = "#Home";
  const html = a.render();
  assert.match(html, /You(’|'|&#x27;)re signed out/);
  assert.match(html, /Continue with Google/);
  assert.doesNotMatch(html, /Main navigation|New video|Consultant|Keep going|Local preview/);
  a.ctx.location.protocol = "file:";
});
