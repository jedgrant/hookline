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
  for (const f of ["workspace", "model", "assist", "workspace-sync", "app"])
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
test("React routes render shadcn controls and all video workflow tabs", () => {
  const a = setup();
  for (const page of [
    "Home",
    "New",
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
  for (const tab of [
    "Plan",
    "Script",
    "Shots",
    "Package",
    "Brief",
    "History",
  ]) {
    a.ctx.location.hash = "#video/" + id + "/" + tab;
    const html = a.render();
    assert.match(html, /role="tablist"/);
    assert.match(html, /data-slot="card"/);
  }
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
test("Idea cards open linked videos or edit the record and keep actions in overflow", () => {
  const a = setup();
  a.run(
    "s.bank=[M.idea('Linked idea'),M.idea('Unlinked idea')];s.videos=[M.video(s.bank[0])]",
  );
  a.ctx.location.hash = "#Ideabank";
  const html = a.render();
  assert.match(html, /aria-label="Open video: Linked idea"/);
  assert.match(html, /aria-label="Edit idea: Unlinked idea"/);
  assert.match(html, /aria-label="Actions for Linked idea"/);
  assert.doesNotMatch(html, />Archive idea<|>New video</);
  a.run("s.videos[0].archived=true");
  assert.match(a.render(), /aria-label="Edit idea: Linked idea"/);
});
test("Approaches sort alphabetically and Script explains its source and autosave", () => {
  const a = setup();
  const id = a.run("s.videos[0].id");
  a.ctx.location.hash = "#video/" + id + "/Plan";
  const html = a.render();
  const names = Object.keys(window.HooklineStore.config.approaches).sort(
    (a, b) => a.localeCompare(b),
  );
  const positions = names.map((name) =>
    html.indexOf('aria-label="Select ' + name.replaceAll("→", "→") + '"'),
  );
  assert.ok(
    positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1])),
  );
  assert.doesNotMatch(html, />Use approach</);
  a.ctx.location.hash = "#video/" + id + "/Script";
  const script = a.render();
  assert.match(script, /Script · Hot take/);
  assert.match(script, /All edits save automatically/);
  assert.doesNotMatch(script, />Accept<|>Accept all drafts</);
  a.run("s.videos[0].beats[0].label='My custom opening'");
  assert.match(a.render(), /customized outline/);
});
