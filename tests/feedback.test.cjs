const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
function app(session) {
  const nodes = new Map(),
    events = {},
    store = new Map();
  const document = {
    querySelector(k) {
      if (!nodes.has(k)) nodes.set(k, {});
      return nodes.get(k);
    },
    addEventListener(k, fn) {
      events[k] = fn;
    },
  };
  const context = vm.createContext({
    document,
    location: { hash: "#Account", protocol: "https:", search: "" },
    window: { addEventListener() {} },
    localStorage: {
      getItem: (k) => store.get(k),
      setItem: (k, v) => store.set(k, v),
    },
    crypto,
    structuredClone,
    setTimeout: () => 1,
    clearTimeout() {},
    connectCloud: async () => session,
  });
  const run = (s) => vm.runInContext(s, context);
  for (const f of ["workspace", "library", "model", "assist", "workspace-sync", "app"])
    run(fs.readFileSync("public/" + f + ".js", "utf8"));
  const click = (act, id = "") =>
    context.window.HooklineStore.dispatch(act, id);
  const email = (v) =>
    nodes.set("#workspace-email", {
      value: v,
      checkValidity: () => /^[^@]+@[^@]+\.[^@]+$/.test(v),
    });
  return { run, nodes, click, email };
}
const session = (overrides) => ({
  initial: {},
  user: { uid: "test", email: "editor@example.test" },
  listen: () => () => {},
  logout: async () => {},
  write: async (changes) =>
    Object.fromEntries(changes.map((c) => [c.id, c.after])),
  ...overrides,
});
test("invitations validate, prevent duplicate sends, retain email and report delivery success", async () => {
  let finish,
    calls = 0;
  const a = app(
    session({
      invite: () => {
        calls++;
        return new Promise((resolve) => (finish = resolve));
      },
    }),
  );
  await a.run("joinWorkspace()");
  a.run("location.hash='#Team'");
  a.email("bad");
  await a.run("emailAction(true)");
  assert.equal(calls, 0);
  assert.match(a.run("sharedMessage"), /valid email/);
  a.email("editor@example.test");
  await a.run("emailAction(true)");
  assert.equal(calls, 0);
  assert.match(a.run("sharedMessage"), /already have access/);
  a.email("teammate@example.test");
  const send = a.run("emailAction(true)");
  await a.run("emailAction(true)");
  assert.equal(calls, 1);
  assert.equal(a.run("emailBusy"), true);
  assert.equal(a.run("window.HooklineStore.read().emailBusy"), true);
  finish({ emailSent: true });
  await send;
  assert.equal(a.run("emailBusy"), false);
  assert.match(
    a.run("sharedMessage"),
    /Invitation sent to teammate@example.test/,
  );
  assert.equal(a.run("emailDraft"), "teammate@example.test");
});
test("partial and failed invitation sends never show success", async () => {
  const a = app(
    session({
      invite: async () => ({
        emailSent: false,
        error: { code: "auth/network-request-failed" },
      }),
    }),
  );
  await a.run("joinWorkspace()");
  a.email("teammate@example.test");
  await a.run("emailAction(true)");
  assert.equal(a.run("sharedKind"), "error");
  assert.match(
    a.run("sharedMessage"),
    /Invitation created.*email could not be sent/,
  );
  a.run("cloud.invite=async()=>{throw Error('Denied')}");
  await a.run("emailAction(true)");
  assert.match(a.run("sharedMessage"), /Invitation could not be sent/);
});
test("sign-out failures retain the shared session and account controls are separate from invitations", async () => {
  const a = app(
    session({
      logout: async () => {
        throw Error("Offline");
      },
    }),
  );
  await a.run("joinWorkspace()");
  assert.equal(
    a.run("window.HooklineStore.read().cloud.user.email"),
    "editor@example.test",
  );
  await a.run("leaveShared()");
  assert.equal(a.run("cloud.user.uid"), "test");
  assert.match(a.run("sharedMessage"), /Could not sign out/);
  a.run("pending.push([])");
  await a.run("leaveShared()");
  assert.match(a.run("noticeState.text"), /not saved yet/);
});
test("action feedback waits for cloud save, reports failure, and succeeds after retry", async () => {
  let attempts = 0;
  const a = app(
    session({
      write: async (changes) => {
        if (++attempts === 1) throw Error("Offline");
        return Object.fromEntries(changes.map((c) => [c.id, c.after]));
      },
    }),
  );
  await a.run("joinWorkspace()");
  a.click("generate");
  assert.equal(a.run("noticeState.kind"), "info");
  assert.match(a.run("noticeState.text"), /Saving/);
  await a.run("flushCloud()");
  assert.equal(a.run("noticeState.kind"), "error");
  await a.run("flushCloud()");
  assert.equal(a.run("noticeState.kind"), "success");
  assert.match(a.run("noticeState.text"), /Sample ideas are ready/);
});
test("contextual undo ignores navigation and restores only the changed fields", () => {
  const a = app();
  a.click("cloud");
  a.click("view");
  assert.equal(a.run("undo.length"), 0);
  const id = a.run("s.bank[0].id");
  a.click("archiveIdea", id);
  assert.equal(a.run("noticeState.canUndo"), true);
  assert.equal(a.run("s.bank[0].archived"), true);
  a.run("s.bank[0].title='Later edit'");
  a.click("undo");
  assert.equal(a.run("s.bank[0].archived"), undefined);
  assert.equal(a.run("s.bank[0].title"), "Later edit");
  assert.equal(a.run("undo.length"), 0);
  assert.equal(
    a.run("window.HooklineStore.read().noticeState.kind"),
    "success",
  );
});
test("New starts a pipeline video without adding to the idea bank and validates its title", () => {
  const a = app(),
    videos = a.run("s.videos.length"),
    ideas = a.run("s.bank.length");
  a.click("startVideo");
  assert.equal(a.run("s.videos.length"), videos);
  assert.match(a.run("noticeState.text"), /working title/);
  a.run("UI.newTitle='A fresh video'");
  a.click("startVideo");
  assert.equal(a.run("s.videos.length"), videos + 1);
  assert.equal(a.run("s.bank.length"), ideas);
  assert.equal(a.run("s.videos[0].title"), "A fresh video");
  assert.match(a.run("location.hash"), /video\/.+\/Plan/);
  const id = a.run("s.bank[0].id");
  a.click("develop", id);
  a.click("develop", id);
  assert.equal(a.run("s.videos.length"), videos + 2);
  assert.equal(a.run("window.HooklineStore.read().UI.newTitle"), "");
  a.run("location.hash='#Ideate';render()");
  assert.equal(a.run("window.HooklineStore.read().route[0]"), "New");
});
test("Idea bank opens an in-app draft, validates saves, filters types, and retains rich descriptions", () => {
  const a = app(),
    count = a.run("s.bank.length+s.analogies.length");

  a.click("capture");
  assert.equal(a.run("editorDraft.ideaType"), "Idea");
  assert.equal(a.run("s.bank.length+s.analogies.length"), count);
  assert.throws(() => a.run("saveIdea({title:' ',ideaType:'Idea'})"), /title/);
  a.run(
    `saveIdea({title:'A weekly series',ideaType:'Series',description:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Episode one',marks:[{type:'bold'}]}]}]},descriptionText:'Episode one'})`,
  );
  assert.equal(a.run("s.bank.length+s.analogies.length"), count + 1);
  assert.equal(a.run("UI.bank"), "Series");
  assert.equal(a.run("s.bank[0].title"), "A weekly series");
  assert.equal(
    a.run("s.bank[0].description.content[0].content[0].marks[0].type"),
    "bold",
  );
  assert.equal(a.run("noticeState.kind"), "success");
  const id = a.run("s.bank[0].id");
  a.click("editIdea", id);
  assert.equal(a.run("editorDraft.title"), "A weekly series");
  a.run(
    "saveIdea({...editorDraft,title:'Updated series',ideaType:'Analogy',descriptionText:'Episode one'})",
  );
  assert.equal(a.run("s.bank.length+s.analogies.length"), count + 1);
  assert.equal(a.run("s.bank[0].title"), "Updated series");
  assert.equal(a.run("ideaType(s.bank[0])"), "Analogy");
  a.run("UI.bank='All types';UI.filter='episode one'");
  assert.equal(a.run("s.bank[0].title"), "Updated series");
});
test("rich descriptions render supported formatting and escape untrusted text", () => {
  const a = app();
  assert.equal(
    a.run(
      `richDescription({type:'paragraph',content:[{type:'text',text:'<script>alert(1)</script>',marks:[{type:'bold'}]}]})`,
    ),
    "<p><strong>&lt;script&gt;alert(1)&lt;/script&gt;</strong></p>",
  );
  assert.equal(
    a.run(
      `richDescription({type:'text',text:'safe',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]})`,
    ),
    "safe",
  );
});
test("structure replacement waits for confirmation and can be undone", () => {
  const a = app();
  a.run("location.hash='#video/'+s.videos[0].id+'/Plan'");
  const before = a.run("JSON.stringify(video().beats)");
  const approach = a.run(
    "Object.keys(M.structures).find(x=>x!==video().approach)",
  );
  a.click("approach", approach);
  assert.equal(a.run("JSON.stringify(video().beats)"), before);
  assert.equal(a.run("confirmation.id"), approach);
  a.run("window.HooklineStore.cancelConfirmation()");
  assert.equal(a.run("confirmation"), null);
  assert.equal(a.run("JSON.stringify(video().beats)"), before);
  a.click("approach", approach);
  a.click("confirmApproach", approach);
  assert.notEqual(a.run("JSON.stringify(video().beats)"), before);
  assert.equal(a.run("noticeState.canUndo"), true);
  a.click("undo");
  assert.equal(a.run("JSON.stringify(video().beats)"), before);
});
