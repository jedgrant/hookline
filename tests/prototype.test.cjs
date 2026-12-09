const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const M = require("../public/model.js");
test("a video advances through all eight stages and each platform posts independently", () => {
  const v = M.video(M.idea("Test concept"));
  assert.equal(M.stage(v), "Planning");
  Object.assign(v, {
    hook: "Opening line",
    approach: "Educational",
    beats: M.beats("Educational"),
  });
  for (const b of v.beats)
    Object.assign(b, { say: "Spoken line", screen: "Visual", accepted: true });
  assert.equal(M.stage(v), "Scripted");
  for (const b of v.beats)
    Object.assign(b, {
      shot: "Close-up",
      source: "Camera",
      audio: "Live sound",
    });
  assert.equal(M.stage(v), "Ready to film");
  v.markFilmed = true;
  assert.equal(M.stage(v), "Filmed");
  v.cut = "final.mp4";
  v.markEdited = true;
  assert.equal(M.stage(v), "Edited");
  v.cover = "Title";
  v.frame = "First frame";
  v.shortsTitle = "Short title";
  v.captions = Object.fromEntries(v.platforms.map((p) => [p, "Caption"]));
  assert.equal(M.stage(v), "Ready to post");
  v.delivery = Object.fromEntries(
    v.platforms.map((p) => [p, { slot: "2026-12-12T12:00" }]),
  );
  assert.equal(M.stage(v), "Scheduled");
  v.delivery.TikTok.posted = true;
  assert.equal(M.stage(v), "Scheduled");
  v.platforms.forEach((p) => (v.delivery[p].posted = true));
  assert.equal(M.stage(v), "Posted");
  v.beats[1].accepted = false;
  assert.equal(M.stage(v), "Planning");
});
test("regeneration preserves pinned concepts and excludes discarded titles", () => {
  const s = M.seed(),
    c = s.concepts[0];
  c.pinned = true;
  s.discarded.push(s.concepts[1].title);
  for (let i = 0; i < 12; i++) {
    M.concepts(s);
    assert.equal(s.concepts.length, 6);
    assert.ok(s.concepts.includes(c));
    assert.ok(s.concepts.every((c) => !s.discarded.includes(c.title)));
  }
});
test("controller navigates destinations, saves, and reopens a developed concept", () => {
  const nodes = new Map(),
    store = new Map(),
    listeners = {};
  const doc = {
    querySelector(k) {
      if (!nodes.has(k)) nodes.set(k, {});
      return nodes.get(k);
    },
    addEventListener(k, fn) {
      listeners[k] = fn;
    },
  };
  const location = { hash: "", protocol: "file:" };
  const ctx = vm.createContext({
    document: doc,
    location,
    window: { addEventListener() {}, scrollTo() {} },
    localStorage: {
      getItem: (k) => store.get(k),
      setItem: (k, v) => store.set(k, v),
    },
    crypto,
    structuredClone,
    setTimeout,
    clearTimeout,
    console,
  });
  // Browsers reserve window.top as a non-configurable global.
  vm.runInContext(
    "Object.defineProperty(globalThis, 'top', {get: () => globalThis, configurable: false})",
    ctx,
  );
  for (const file of ["workspace", "library", "model", "assist", "workspace-sync", "cloud", "app"])
    vm.runInContext(fs.readFileSync("public/" + file + ".js", "utf8"), ctx);
  function run(code) {
    return vm.runInContext(code, ctx);
  }
  for (const page of [
    "Home",
    "Ideate",
    "Ideabank",
    "Pipeline",
    "Calendar",
    "Search",
    "Account",
  ]) {
    location.hash = "#" + page;
    run("render()");
    // Old routes alias to the redesigned ones.
    const expected = {
      Ideate: "New",
      Ideabank: "Ideas",
      Pipeline: "Videos",
      Calendar: "Videos",
    };
    assert.equal(
      run("window.HooklineStore.read().route[0]"),
      expected[page] || page,
    );
  }
  run(
    "actions('save',s.concepts[0].id);actions('develop',s.concepts[0].id);persist()",
  );
  const saved = JSON.parse(store.get("hookline.studio.v1"));
  assert.equal(saved.videos.length, 4);
  const id = saved.videos[0].id;
  const steps = {
    Plan: "Plan",
    Make: "Make",
    Post: "Post",
    Script: "Make",
    Shots: "Make",
    Package: "Post",
    Brief: "Brief",
    History: "History",
  };
  for (const [tab, step] of Object.entries(steps)) {
    location.hash = "#video/" + id + "/" + tab;
    run("render()");
    assert.equal(run("window.HooklineStore.read().route[2]"), step);
  }
  run(
    "actions('approach','Hot take');actions('hook','1');actions('draftEmpty','');actions('acceptAll','');actions('addBeat','');actions('removeBeat','4');actions('rehook','');actions('captionSet','TikTok');actions('useCaption','TikTok|0');persist()",
  );
  assert.equal(
    JSON.parse(store.get("hookline.studio.v1")).videos[0].beats.length,
    4,
  );
});
