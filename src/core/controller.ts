"use strict";
const M = Hookline,
  A = HooklineAssist,
  key = "hookline.studio.v1",
  assistKey = "hookline.assist";
let revision = 0,
  editorDraft: IdeaDraft | null = null,
  confirmation: { id: string } | null = null;
const subscribers = new Set<() => void>();
let s!: WorkspaceState;
try {
  s = JSON.parse(localStorage.getItem(key) || "null") as WorkspaceState;
} catch {}
if (!s) {
  s = M.seed();
  try {
    const old = localStorage.getItem("hookline.preview.draft.v1");
    if (old) s.bank.unshift(M.idea(old));
  } catch {}
}

let cloud: CloudSession | null = null,
  cloudBaseline: WorkspaceRecords | null = null,
  localCopy: WorkspaceState | null = null,
  connecting = false,
  cloudStop: (() => void) | null = null;
let snapshotVersion = 0,
  serverRecords: WorkspaceRecords = {},
  pending: RecordChange[][] = [],
  saveTimer: ReturnType<typeof setTimeout> | undefined,
  writing = false,
  failed = false,
  sharedMessage = "";
const modeKey = "hookline.shared-mode";
let emailDraft = "",
  emailBusy = false,
  accountBusy = false,
  sharedKind: NoticeKind = "info",
  sharedScope = "Account",
  noticeState: Notice | null = null,
  actionReceipts: { text: string; undo: boolean }[] = [];
function friendlyError(error: unknown) {
  const messages: Record<string, string> = {
    "auth/invalid-credential": "The email or password is incorrect. Try again.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a few minutes and try again.",
    "auth/network-request-failed":
      "Connection failed. Check your connection and try again.",
    "auth/popup-closed-by-user":
      "Sign-in was cancelled. Choose a sign-in method to try again.",
    "auth/popup-blocked":
      "Your browser blocked the sign-in window. Allow popups or use email sign-in.",
    "permission-denied":
      "You do not have permission to complete this action. Ask a workspace teammate for access.",
  };
  const detail =
    error && typeof error === "object"
      ? (error as { code?: string; message?: string })
      : {};
  return (
    messages[detail.code || ""] ||
    detail.message ||
    "Something went wrong. Please try again."
  );
}
function sharedFeedback(
  text: string,
  kind: NoticeKind = "info",
  scope = routes()[0] || "Account",
) {
  sharedMessage = text;
  sharedKind = kind;
  sharedScope = scope;
}
function memoryGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function memorySet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
function editingAs() {
  return cloud?.user.email || "You";
}
function displayShared() {
  let overlay = serverRecords;
  for (const batch of pending) overlay = WorkspaceSync.overlay(overlay, batch);
  s = WorkspaceSync.hydrate(overlay);
  cloudBaseline = structuredClone(WorkspaceSync.records(s));
  render();
}

function saveQueue() {
  if (cloud)
    memorySet("hookline.queue." + cloud.user.uid, JSON.stringify(pending));
}
function updateSyncLabel() {
  render();
}
async function flushCloud() {
  if (!cloud || writing || !pending.length) return;
  const session = cloud,
    batch = pending[0],
    version = snapshotVersion;
  writing = true;
  failed = false;
  updateSyncLabel();
  try {
    const committed = await session.write(batch);
    if (cloud !== session) return;
    if (snapshotVersion === version) Object.assign(serverRecords, committed);
    pending.shift();
    saveQueue();
  } catch (error) {
    logError("save", error, batch.map((c) => c.id));
    if (cloud !== session) return;
    failed = true;
    note(
      "Changes could not be saved. " +
        friendlyError(error) +
        " Use Retry save to try again.",
      "error",
    );
  } finally {
    if (cloud === session) {
      writing = false;
      displayShared();
      updateSyncLabel();
      if (!failed && pending.length) flushCloud();
      else if (!failed && actionReceipts.length) {
        const receipt = actionReceipts.at(-1)!;
        actionReceipts = [];
        note(receipt.text, "success", receipt.undo);
      }
    }
  }
}
function enqueue(diff: RecordChange[]) {
  // Consecutive keystrokes on a record share one transaction.
  const tail =
    pending.length > (writing ? 1 : 0) ? pending[pending.length - 1] : null;
  if (tail) {
    for (const edit of diff) {
      const prior = tail.find((c) => c.id === edit.id);
      if (prior) prior.after = edit.after;
      else tail.push(edit);
    }
  } else pending.push(diff);
  saveQueue();
  updateSyncLabel();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushCloud, 450);
}
async function joinWorkspace(
  method: AuthMethod = "resume",
  email = "",
  password = "",
) {
  if (connecting || cloud) return;
  if (["password", "link"].includes(method)) {
    emailDraft = email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      sharedFeedback("Enter a valid email address.", "error");
      render();
      return;
    }
    if (method === "password" && !password) {
      sharedFeedback("Enter your password.", "error");
      render();
      return;
    }
  }
  if (location.protocol === "file:") {
    note("Open the hosted preview or localhost to sign in.");
    return;
  }
  connecting = true;
  sharedFeedback("Signing in…");
  render();
  try {
    const session = await connectCloud(method, email, password);
    localCopy = s;
    cloud = session;
    void checkAI();
    serverRecords = session.initial;
    failed = false;
    try {
      pending = JSON.parse(
        memoryGet("hookline.queue." + session.user.uid) || "[]",
      );
    } catch {
      pending = [];
    }
    undo.length = 0;
    noticeState = null;
    actionReceipts = [];
    memorySet(modeKey, "shared");
    sharedMessage = "";
    if (method !== "resume" && routes()[0] === "Account")
      location.hash = "Home";
    displayShared();
    cloudStop = session.listen(
      (entries) => {
        if (cloud !== session) return;
        snapshotVersion++;
        serverRecords = entries;
        displayShared();
      },
      (error) => {
        if (cloud !== session) return;
        leaveShared(false);
        sharedFeedback(friendlyError(error), "error", "Account");
        location.hash = "Account";
        render();
      },
    );
    if (pending.length) flushCloud();
    if (method !== "resume")
      note("Signed in. Your shared workspace is ready.", "success");
  } catch (error) {
    logError("sign-in", error);
    sharedFeedback(friendlyError(error), "error", "Account");
    location.hash = "Account";
  } finally {
    connecting = false;
    render();
  }
}
async function leaveShared(signOut = true) {
  if (!cloud || accountBusy) return;
  if (signOut && pending.length) {
    note(
      "Your changes are not saved yet. Retry saving before signing out.",
      "error",
    );
    if (!failed) flushCloud();
    return;
  }
  const session = cloud;
  if (signOut) {
    accountBusy = true;
    sharedFeedback("Signing out…");
    render();
    try {
      await session.logout();
    } catch (error) {
      logError("sign-out", error);
      accountBusy = false;
      sharedFeedback("Could not sign out. " + friendlyError(error), "error");
      render();
      return;
    }
    accountBusy = false;
  }
  clearTimeout(saveTimer);
  cloudStop?.();
  cloudStop = null;
  cloud = null;
  writing = false;
  failed = false;
  pending = [];
  actionReceipts = [];
  cloudBaseline = null;
  sharedMessage = "";
  s = localCopy!;
  localCopy = null;
  undo.length = 0;
  memorySet(modeKey, "local");
  location.hash = "Account";
  render();
  if (signOut) note("Signed out. You are now in local preview.", "success");
}
async function emailAction(invitation: boolean) {
  if (emailBusy) return;
  const input = document.querySelector<HTMLInputElement>("#workspace-email");
  const email = input?.value.trim().toLowerCase();
  emailDraft = email || "";
  if (!email || !input?.checkValidity()) {
    sharedFeedback("Enter a valid email address.", "error");
    render();
    return;
  }
  if (invitation && email === cloud?.user.email?.toLowerCase()) {
    sharedFeedback(
      "You already have access. Enter your teammate’s email address.",
      "error",
    );
    render();
    return;
  }
  const session = cloud;
  const feedbackScope = invitation ? "Team" : "Account";
  const report = (text: string, kind: NoticeKind = "info") =>
    sharedFeedback(text, kind, feedbackScope);
  emailBusy = true;
  report(invitation ? "Sending invitation…" : "Sending sign-in link…");
  render();
  try {
    const result = invitation
      ? await session!.invite(email)
      : await sendWorkspaceLink(email, true);
    if (invitation && result?.emailSent === false)
      report(
        "Invitation created for " +
          email +
          ", but the email could not be sent. " +
          friendlyError(result.error) +
          " Try Send invitation again, or ask them to sign in with Google.",
        "error",
      );
    else
      report(
        invitation
          ? "Invitation sent to " +
              email +
              ". They can use the email link to join."
          : "Sign-in link sent to " +
              email +
              ". Check your inbox and spam folder.",
        "success",
      );
  } catch (error) {
    logError(invitation ? "invite" : "email-link", error);
    report(
      (invitation
        ? "Invitation could not be sent. "
        : "Sign-in link could not be sent. ") + friendlyError(error),
      "error",
    );
  } finally {
    emailBusy = false;
    render();
  }
}

const undo: { changes: RecordChange[]; label: string }[] = [];
const UI: UIState = {
  filter: "",
  bank: "All types",
  list: false,
  week: 0,
  person: "Team",
  domain: "All",
  platform: "All",
  type: "All",
  owner: "",
  q: "",
  sample: memoryGet(assistKey) !== "off",
  newTitle: "",
  about: "",
  directions: [],
  busy: "",
  view: "Board",
  showAll: false,
  skipPick: 0,
  purpose: "",
  learn: "",
  consultLog: {},
  consultInput: "",
  aiCheck: { state: "unknown" },
  // Open by default on wide screens, where it sits beside the page instead of over it.
  consultOpen:
    memoryGet("hookline.consult") === "open" ||
    (memoryGet("hookline.consult") !== "closed" && typeof window !== "undefined" && window.innerWidth >= 1280),
};
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c as "&" | "<" | ">" | '"' | "'"
      ]!,
  );
// Old routes keep working: Ideate→New, Idea bank→Ideas, Pipeline and
// Calendar→Videos, and the six former video tabs map onto Plan, Make, Post.
const routeAliases: Record<string, string> = {
  Ideate: "New",
  Ideabank: "Ideas",
  Pipeline: "Videos",
  Calendar: "Videos",
};
const stepAliases: Record<string, string> = {
  Script: "Make",
  Shots: "Make",
  Package: "Post",
};
const routes = () => {
  const parts = location.hash.slice(1).split("/");
  if (parts[0] === "Calendar") UI.view = "Calendar";
  parts[0] = routeAliases[parts[0]] || parts[0];
  if (parts[0] === "video" && parts[2]) parts[2] = stepAliases[parts[2]] || parts[2];
  return parts;
};
const video = () => s.videos.find((v) => v.id === routes()[1]);
const openVideo = (v: Video, tab?: string) =>
  "video/" + v.id + "/" + (tab || M.nextStep(v).step);
function note(text: string, kind: NoticeKind = "info", canUndo = false) {
  noticeState = { text, kind, canUndo };
  renderNotice();
}
function renderNotice() {
  render();
}
function actionFeedback(text: string, canUndo = false) {
  if (cloud && pending.length) {
    actionReceipts.push({ text, undo: canUndo });
    note("Saving your change…", "info", canUndo);
  } else note(text, "success", canUndo);
}

function persist() {
  if (cloud) {
    if (!cloudBaseline) return;
    const next = WorkspaceSync.records(s),
      diff = WorkspaceSync.diff(cloudBaseline, next);
    if (diff.length) {
      cloudBaseline = structuredClone(next);
      enqueue(structuredClone(diff));
    }
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    note("Browser storage unavailable. Changes last for this visit.");
  }
}
const hooks = (v: Pick<Video, "title">, n = 0) =>
  [
    v.title + ".",
    `What happens when you try ${v.title.toLowerCase()}?`,
    `POV: ${v.title.toLowerCase()}.`,
    `Most people miss one thing about ${v.title.toLowerCase()}.`,
    `I tried ${v.title.toLowerCase()}. Here’s what changed.`,
  ].map((t, i) =>
    n
      ? [
          "Here’s the test. ",
          "Try this today. ",
          "Watch closely. ",
          "Look twice. ",
          "Start here. ",
        ][(n + i) % 5] + t
      : t,
  );
const titleOf = (v: Pick<Video, "title">) => v.title || "Untitled video";
function schedule(v: Video, p: string | undefined): Delivery {
  return (p ? v.delivery?.[p] : undefined) || {};
}
function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function days(offset = UI.week) {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * offset);
  return Array.from({ length: 7 }, (_, i) => {
    const a = new Date(d);
    a.setDate(a.getDate() + i);
    return a;
  });
}
function nextTab(v: Video): string {
  return M.nextStep(v).step;
}
function priority(v: Video) {
  return (
    [v.filmBy, v.editBy, ...v.platforms.map((p) => schedule(v, p).slot)]
      .filter(Boolean)
      .sort()[0] || "9999"
  );
}
function ideaType(c: Idea): IdeaType {
  return (
    c.ideaType || (s.analogies.some((a) => a.id === c.id) ? "Analogy" : "Idea")
  );
}
function ideaDescription(c: Idea) {
  return c.descriptionText ?? [c.angle, c.notes].filter(Boolean).join("\n\n");
}
function richDescription(
  node: import("@tiptap/core").JSONContent | undefined,
): string {
  if (!node || typeof node !== "object") return "";
  if (node.type === "text")
    return (node.marks || []).reduce(
      (text, mark) => {
        const tag = (
          {
            bold: "strong",
            italic: "em",
            underline: "u",
            strike: "s",
            code: "code",
          } as Record<string, string>
        )[mark.type];
        return tag ? "<" + tag + ">" + text + "</" + tag + ">" : text;
      },
      esc(node.text || ""),
    );
  if (node.type === "hardBreak") return "<br>";
  const content = (node.content || []).map(richDescription).join("");
  const tag = (
    {
      paragraph: "p",
      heading: "h3",
      bulletList: "ul",
      orderedList: "ol",
      listItem: "li",
      blockquote: "blockquote",
      codeBlock: "pre",
    } as Record<string, string>
  )[node.type || ""];
  return tag ? "<" + tag + ">" + content + "</" + tag + ">" : content;
}
function openIdeaEditor(c?: Idea) {
  editorDraft = c
    ? {
        id: c.id,
        title: c.title,
        ideaType: ideaType(c),
        description: c.description,
        legacyText: c.descriptionText ?? c.angle,
        notes: c.notes,
      }
    : {
        ideaType:
          UI.bank === "Analogy"
            ? "Analogy"
            : UI.bank === "Series"
              ? "Series"
              : "Idea",
      };
  render();
}
function saveIdea(draft: SavedIdeaDraft) {
  if (!draft.title?.trim()) throw Error("Enter a title for this idea.");
  if (!["Idea", "Analogy", "Series"].includes(draft.ideaType))
    throw Error("Choose an idea type.");
  let item = draft.id
    ? [...s.bank, ...s.analogies].find((c) => c.id === draft.id)
    : null;
  if (draft.id && (!item || item.archived))
    throw Error(
      "This idea is no longer available. Copy your description before closing.",
    );
  if (!item) {
    item = M.idea(draft.title.trim());
    (draft.ideaType === "Analogy" ? s.analogies : s.bank).unshift(item);
  }
  Object.assign(item, {
    title: draft.title.trim(),
    ideaType: draft.ideaType,
    description: draft.description,
    descriptionText: draft.descriptionText,
    notes: draft.notes ?? item.notes ?? "",
    angle: draft.descriptionText,
  });
  editorDraft = null;
  UI.bank = draft.ideaType;
  UI.filter = "";
  persist();
  actionFeedback(draft.id ? "Idea updated." : "Idea added to the idea bank.");
  render();
}
function render() {
  revision++;
  subscribers.forEach((fn) => fn());
}
function log(v: Video, kind: string, options: string[], target = "") {
  v.history.push({
    kind,
    options: [...options],
    target,
    at: new Date().toISOString(),
  });
}
// UI paths are validated against editable string fields before updating a record.
function assignText<T extends object>(
  target: T,
  key: string,
  value: string,
  allowed: readonly (keyof T)[],
) {
  if (allowed.includes(key as keyof T)) Object.assign(target, { [key]: value });
}
function applyField(el: { dataset: { field: string }; value: string }) {
  const [root, a, b] = el.dataset.field.split("."),
    v = video(),
    val = el.value;
  if (root === "ui") {
    assignText(UI, a, val, [
      "filter",
      "bank",
      "person",
      "domain",
      "platform",
      "type",
      "owner",
      "q",
      "newTitle",
      "pack",
      "about",
      "consultInput",
    ]);
    return;
  }
  if (root === "s") {
    assignText(s, a, val, ["goal", "seed", "steer"]);
    return;
  }
  if (root === "prefs") {
    s.prefs ??= A.emptyPrefs();
    if (a === "likes" || a === "dislikes") s.prefs[a] = val.slice(0, 600);
    if (a === "rules")
      s.prefs.rules = val
        .split("\n")
        .map((r) => r.trim().slice(0, 140))
        .filter(Boolean)
        .slice(0, 12);
    return;
  }
  if (root === "analogy") {
    const item = s.analogies.find((c) => c.id === a);
    if (item) assignText(item, b, val, ["angle", "notes"]);
    return;
  }
  if (!v) return;
  if (root === "v") {
    assignText(v, a, val, [
      "title",
      "angle",
      "domain",
      "goal",
      "hook",
      "format",
      "cover",
      "frame",
      "shortsTitle",
      "footage",
      "cut",
      "filmBy",
      "editBy",
      "notes",
      "assignee",
      "analogy",
      "analogyApplication",
      "audience",
      "takeaway",
      "blocked",
      "steer",
    ]);
    if (a === "cut") v.markEdited = false;
  }
  if (root === "caption") v.captions[a] = val;
  if (root === "captionAll") for (const p of v.platforms) v.captions[p] = val;
  if (root === "delivery") {
    const d = delivery(v, a);
    assignText(d, b, val, ["slot", "link", "keywords", "title", "description"]);
    if (b === "link") d.posted = false;
  }
  if (root === "beat") {
    const beat = v.beats[Number(a)];
    if (!beat) return;
    if (b === "seconds")
      beat.seconds = Math.min(3600, Math.max(1, Number(val) || 1));
    else
      assignText(beat, b, val, [
        "label",
        "say",
        "screen",
        "shot",
        "source",
        "audio",
        "direction",
      ]);
    if (["say", "screen"].includes(b))
      beat.accepted = !!(beat.say.trim() && (beat.screen.trim() || !HooklineLibrary.formatOf(v).needsScreen));
  }
}
// Learning: every explicit choice updates a small counter in the shared workspace.
function taste(kind: string, name: string | undefined, chosen = true) {
  if (!name) return;
  s.prefs ??= A.emptyPrefs();
  A.learn(s.prefs, kind, name, chosen);
}
// Platforms and aspect follow the format unless the creator changed them.
// A video built from a concept: format, structure, picked hook and cover, the
// other hooks as options, and the beat plan as drafts to review.
function videoFromConcept(d: Direction, from: Idea, about: string) {
  const item = M.video(from, s.goal);
  item.angle = about.trim();
  item.approach = d.approach;
  item.hook = d.hook;
  const chosenHook = d.hooks?.[d.pick || 0];
  if (chosenHook?.cover) item.cover = chosenHook.cover;
  item.purpose = d.purpose || "";
  item.hookStyle = d.hookStyle || "";
  item.filmingStyle = d.filmingStyle || "";
  if (d.format) setFormat(item, d.format);
  item.beats = M.beats(d.approach, d.hook);
  // The other hook concepts stay available as options in Plan.
  if (d.hooks?.length) {
    item.options = d.hooks.map((x) => x.text);
    item.optionStyles = d.hooks.map((x) => x.style);
  }
  // Carry the direction's beat plan into the script as drafts to review.
  d.outline?.forEach((o, i) => {
    const b = item.beats[i];
    if (b && i > 0 && o.line) {
      b.say = o.line;
      b.screen = b.label;
      b.accepted = false;
    }
  });
  return item;
}
// Saved concepts keep only what's needed to start from them later.
function conceptRecord(d: Direction): Direction {
  const keep: Direction = {
    title: d.title,
    approach: d.approach,
    hook: d.hook,
    why: d.why || "",
    beats: d.beats,
    angle: d.angle || "",
    purpose: d.purpose || "",
    hookStyle: d.hookStyle || "",
    filmingStyle: d.filmingStyle || "",
    format: d.format || "Short video",
    hooks: (d.hooks || []).map((h) => ({ style: h.style, text: h.text, cover: h.cover || "" })),
    pick: d.pick || 0,
    outline: (d.outline || []).map((o) => ({ label: o.label, line: o.line })),
  };
  if (d.ruleBreak) keep.ruleBreak = d.ruleBreak;
  return keep;
}
function setFormat(v: Video, id: string) {
  const L = HooklineLibrary;
  const next = L.formats[id];
  if (!next) return false;
  const prev = L.formatOf(v);
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  if (!v.platforms.length || same(v.platforms, prev.platforms)) v.platforms = [...next.platforms];
  if (next.aspect && (!v.format || v.format === prev.aspect)) v.format = next.aspect;
  v.contentFormat = id;
  return true;
}
function approachDefaults(v: Video) {
  const a = WorkspaceSeed.approaches[v.approach];
  if (!a) return;
  if (!v.hookStyle || !a.hookStyles.includes(v.hookStyle)) v.hookStyle = a.hookStyles[0];
  if (!v.filmingStyle) v.filmingStyle = a.filming[0];
  delete v.options;
  delete v.optionStyles;
}
// Hook options in different styles, current hook first. A steer is appended as a note.
function setHookChoices(v: Video) {
  const choices = A.hookChoices(v, 4);
  const extra = v.steer ? " " + v.steer : "";
  const list = choices.map((c) => ({ style: c.style, text: c.text + extra }));
  if (v.hook) list.unshift({ style: v.hookStyle || "", text: v.hook });
  v.options = list.map((c) => c.text);
  v.optionStyles = list.map((c) => c.style);
}
function delivery(v: Video, p: string): Delivery {
  v.delivery ??= {};
  return (v.delivery[p] ??= {});
}
function draftBeat(v: Video, i: number) {
  const b = v.beats[i],
    options =
      i === 0
        ? [v.hook || v.title, ...hooks(v).slice(1, 3)]
        : [
            `Show one example of ${v.title.toLowerCase()}.`,
            `Here is the change I made: ${v.title.toLowerCase()}.`,
            `Try this next time: ${v.title.toLowerCase()}.`,
          ];
  b.say = options[b.version++ % options.length];
  b.screen = b.label + " · " + v.title;
  b.accepted = false;
  log(v, "Beat line", options, (b.uid ??= crypto.randomUUID()));
}
function restore(v: Video, g: Generation, i: number) {
  const t = g.options[i];
  if (g.kind === "Hooks") v.hook = t;
  else if (g.kind === "Captions") v.captions[g.target] = t;
  else if (g.kind === "Cover") v.cover = t;
  else if (g.kind === "Beat line") {
    const b = v.beats.find((b) => b.uid === g.target);
    if (b) {
      b.say = t;
      b.accepted = false;
    } else note("This beat was removed.");
  }
}
function auditLine(v: Video | Idea) {
  const a = v._audit;
  return a
    ? "<small>Created by " +
        esc(a.creator || a.createdBy) +
        " · Last edited by " +
        esc(a.editor || a.updatedBy) +
        "</small>"
    : "";
}
// ---- Consultant ---------------------------------------------------------------
// One chat per video (kept on the video, last 12 messages) and one per other page
// (kept in memory for the session). Recommendations are applied only through the
// whitelisted kinds below, whether they came from Claude or the built-in rules.
const consultFields = ["v.audience", "v.takeaway", "v.hook", "v.title"];
const consultActs = ["draftScript", "planShots", "draftCaption", "scheduleAll", "acceptAll"];
const reasonsChips = ["Not my style", "Wrong for this audience", "Done it before", "Too generic"];
const tasteKinds: Record<string, string> = { approach: "approach", format: "format", hookStyle: "hookStyle", filming: "filming", purpose: "purpose" };
let consultFollowUp = "";
function consultPage() {
  const r = routes();
  if (r[0] === "video") {
    const v = video();
    return { page: r[2] || (v ? M.nextStep(v).step : "Plan"), v, key: "video:" + (r[1] || "") };
  }
  return { page: r[0] || "Home", v: undefined as Video | undefined, key: r[0] || "Home" };
}
function consultLogFor(key: string, vid?: string): ConsultMessage[] {
  if (vid) {
    const v = s.videos.find((x) => x.id === vid);
    if (v) return (v.consult ??= []);
  }
  return (UI.consultLog[key] ??= []);
}
function readLog(): ConsultMessage[] {
  const { v, key } = consultPage();
  return (v ? v.consult : UI.consultLog[key]) || [];
}
const recKey = (r: Pick<ConsultRec, "kind" | "value">) => r.kind + "|" + r.value;
// Built-in suggestions for the page, minus anything already passed on in this chat.
function liveConsult(): ConsultMessage | null {
  const { page, v } = consultPage();
  const log = readLog();
  if (log.some((m) => m.page === page && m.role === "assistant")) return null;
  const passed = new Set(log.flatMap((m) => m.recs || []).filter((r) => r.status !== "open").map(recKey));
  const out = A.consultLocal(page, s, v);
  return {
    id: "live",
    role: "assistant",
    text: out.text,
    page,
    source: "Built-in",
    at: "",
    recs: out.recs.filter((r) => !passed.has(recKey(r))).slice(0, 4).map((r, i) => ({ ...r, id: "r" + i, status: "open" as const })),
  };
}
function pushConsult(log: ConsultMessage[], m: Omit<ConsultMessage, "id" | "at">) {
  const msg: ConsultMessage = { ...m, id: crypto.randomUUID().slice(0, 8), at: new Date().toISOString() };
  if (!msg.recs?.length) delete msg.recs;
  if (!msg.source) delete msg.source;
  log.push(msg);
  log.splice(0, Math.max(0, log.length - 12));
  return msg;
}
function findRec(id: string) {
  const [mid, rid] = id.split("|");
  const { page, v, key } = consultPage();
  let msg = readLog().find((m) => m.id === mid);
  if (!msg && mid === "live") {
    const live = liveConsult();
    if (live) msg = pushConsult(consultLogFor(key, v?.id), { role: "assistant", text: live.text, page, source: "Built-in", recs: live.recs });
  }
  return { msg, rec: msg?.recs?.find((r) => r.id === rid), v };
}
function applyRec(r: ConsultRec, v: Video | undefined) {
  switch (r.kind) {
    case "approach":
      if (v && M.structures[r.value]) actions("approach", r.value);
      return;
    case "format":
      if (v) actions("contentFormat", r.value);
      return;
    case "hookStyle":
      if (v) actions("hookStyle", r.value);
      return;
    case "filming":
      if (v) actions("filmingStyle", r.value);
      return;
    case "purpose":
      if (v && HooklineLibrary.purposes[r.value]) {
        v.purpose = r.value;
        taste("purpose", r.value);
      }
      return;
    case "hook":
      if (!v) return;
      v.hook = r.value.slice(0, 200);
      s.prefs ??= A.emptyPrefs();
      s.prefs.hooks = [...s.prefs.hooks.filter((h) => h !== v.hook), v.hook].slice(-5);
      if (v.beats[0]?.label === "Hook") {
        v.beats[0].say = v.hook;
        v.beats[0].accepted = true;
      }
      return;
    case "field":
      if (v && consultFields.includes(r.field || "")) {
        applyField({ dataset: { field: r.field! }, value: r.value.slice(0, 400) });
        if (r.field === "v.hook" && v.beats[0]?.label === "Hook") {
          v.beats[0].say = v.hook;
          v.beats[0].accepted = true;
        }
      }
      return;
    case "act":
      if (!v || !consultActs.includes(r.value)) return;
      if (r.value === "scheduleAll") actions("scheduleAll", A.slot(s));
      else if (r.value === "acceptAll") actions("acceptAll", "");
      else consultFollowUp = r.value;
      return;
    case "open": {
      const x = s.videos.find((x) => x.id === r.value);
      if (x) location.hash = openVideo(x);
      return;
    }
    case "develop":
      if ([...s.concepts, ...s.bank].some((c) => c.id === r.value)) actions("develop", r.value);
      return;
    case "idea":
      s.bank.unshift(M.idea(r.value.slice(0, 120)));
      return;
  }
}
// Claude's recommendations pass the same checks as anything else the UI applies.
function validRec(r: unknown, v: Video | undefined): r is Omit<ConsultRec, "id" | "status"> {
  if (!r || typeof r !== "object") return false;
  const x = r as Record<string, unknown>;
  if (typeof x.kind !== "string" || typeof x.value !== "string" || typeof x.label !== "string" || !x.value.trim()) return false;
  const L = HooklineLibrary;
  switch (x.kind) {
    case "approach":
      return !!v && !!M.structures[x.value];
    case "format":
      return !!v && !!L.formats[x.value];
    case "hookStyle":
      return !!v && !!L.hookStyles[x.value];
    case "filming":
      return !!v && !!L.filmingStyles[x.value];
    case "purpose":
      return !!v && !!L.purposes[x.value];
    case "hook":
      return !!v;
    case "field":
      return !!v && consultFields.includes(String(x.field || ""));
    case "act":
      return !!v && consultActs.includes(x.value);
    case "open":
      return s.videos.some((y) => y.id === x.value);
    case "develop":
      return [...s.concepts, ...s.bank].some((c) => c.id === x.value);
    case "idea":
      return true;
  }
  return false;
}
// What Claude needs to know about where the creator is: compact on purpose.
function progressBrief() {
  const active = s.videos.filter((v) => !v.archived);
  const byPhase: Record<string, number> = {};
  active.forEach((v) => (byPhase[M.phase(v)] = (byPhase[M.phase(v)] || 0) + 1));
  return {
    goal: s.goal,
    videos: byPhase,
    inProgress: active
      .filter((v) => M.phase(v) !== "Posted")
      .slice(0, 5)
      .map((v) => ({ id: v.id, title: v.title, format: v.contentFormat || "Short video", next: M.nextStep(v).label })),
    ideas: s.bank
      .filter((c) => !c.archived)
      .slice(0, 6)
      .map((c) => ({ id: c.id, title: c.title, angle: (c.angle || "").slice(0, 120) })),
  };
}
async function consultRun(question: string) {
  const { page, v, key } = consultPage();
  const vid = v?.id;
  const history = readLog()
    .slice(-6)
    .map((m) => ({
      role: m.role,
      text: m.text.slice(0, 300),
      ...(m.recs ? { recs: m.recs.map((r) => ({ label: r.label.slice(0, 80), status: r.status, ...(r.reason ? { reason: r.reason } : {}) })) } : {}),
    }));
  if (question) {
    pushConsult(consultLogFor(key, vid), { role: "user", text: question.slice(0, 500), page });
    proposeRule(A.ruleFrom(question), "your message to the consultant");
  }
  UI.consultInput = "";
  const local = () => {
    const out = A.consultLocal(page, s, v);
    return { text: out.text, recs: out.recs };
  };
  const finish = (text: string, recs: Omit<ConsultRec, "id" | "status">[], source: AssistSource) => {
    const passed = new Set(readLog().flatMap((m) => m.recs || []).filter((r) => r.status === "discarded").map(recKey));
    pushConsult(consultLogFor(key, vid), {
      role: "assistant",
      text,
      page,
      source,
      recs: recs
        .filter((r) => !passed.has(recKey(r)))
        .slice(0, 4)
        .map((r, i) => ({
          kind: r.kind,
          value: r.value,
          label: r.label.slice(0, 160),
          why: String(r.why || "").slice(0, 240),
          ...(r.field ? { field: r.field } : {}),
          id: "r" + i,
          status: "open" as const,
        })),
    });
    persist();
  };
  if (!canAskClaude()) {
    const out = local();
    finish(
      question
        ? "Claude isn't available: " + aiBlocked() + ". Here's what the built-in rules suggest for this page (not AI)."
        : out.text,
      out.recs,
      "Built-in",
    );
    render();
    return;
  }
  const session = cloud!;
  UI.busy = "consult";
  render();
  try {
    const input = {
      page,
      question,
      video: v ? { ...videoBrief(v), step: M.nextStep(v).label, ready: M.checks(v) } : null,
      progress: progressBrief(),
      history,
      library: { ...libraryBrief(), formats: Object.fromEntries(Object.entries(HooklineLibrary.formats).map(([k, f]) => [k, f.description])) },
      voice: WorkspaceSeed.voice,
      prefs: A.prefsSummary(),
    };
    const out = (await session.assist!("consult", input)) as Record<string, unknown>;
    if (cloud !== session) return;
    const target = vid ? s.videos.find((x) => x.id === vid) : undefined;
    const recs = (Array.isArray(out.recs) ? out.recs : []).filter((r) => validRec(r, target)) as Omit<ConsultRec, "id" | "status">[];
    if (typeof out.reply !== "string" || !out.reply.trim()) throw Error("Empty reply");
    if (typeof out.ruleSuggestion === "string" && out.ruleSuggestion.trim()) proposeRule(out.ruleSuggestion, "your message to the consultant");
    finish(out.reply.slice(0, 1200), recs, "Claude");
  } catch (error) {
    logError("assist:consult", error);
    if (cloud !== session) return;
    const reason = aiReason(error);
    UI.aiCheck = { state: "error", reason, at: new Date().toISOString() };
    const out = local();
    finish("Claude couldn't answer: " + reason + ". These are built-in suggestions, not AI:", out.recs, "Built-in");
  } finally {
    UI.busy = "";
    render();
  }
}
function actions(act: string, id: string) {
  const v = video()!,
    idx = Number(id),
    c = [...s.concepts, ...s.bank, ...s.analogies].find((c) => c.id === id)!;
  if (
    ["develop", "pin", "discard", "save", "riff", "editIdea"].includes(act) &&
    !c
  ) {
    note("This idea is no longer available.", "error");
    return;
  }
  if (
    [
      "approach",
      "confirmApproach",
      "platform",
      "hook",
      "rehook",
      "draftEmpty",
      "beatDraft",
      "accept",
      "acceptAll",
      "addBeat",
      "removeBeat",
      "up",
      "down",
      "pickShot",
      "libraryShot",
      "captionSet",
      "useCaption",
      "coverSet",
      "useCover",
      "film",
      "edit",
      "post",
      "shotDone",
      "subs",
      "archiveVideo",
      "restore",
      "applyFix",
      "draftScriptLocal",
      "draftCaptionLocal",
      "draftCover",
      "scheduleAll",
      "contentFormat",
    ].includes(act) &&
    !v
  ) {
    note("Open a video first.", "error");
    return;
  }
  switch (act) {
    case "cloud":
      sharedMessage = "";
      location.hash = "Account";
      break;
    case "team":
      sharedMessage = "";
      emailDraft = "";
      location.hash = "Team";
      break;
    case "dismissNotice":
      noticeState = null;
      renderNotice();
      break;
    case "google":
      joinWorkspace("google");
      break;
    case "password":
      joinWorkspace(
        "password",
        document
          .querySelector<HTMLInputElement>("#workspace-email")!
          .value.trim(),
        document.querySelector<HTMLInputElement>("#workspace-password")!.value,
      );
      break;
    case "emailLink":
      emailAction(false);
      break;
    case "finishLink":
      joinWorkspace(
        "link",
        document
          .querySelector<HTMLInputElement>("#workspace-email")!
          .value.trim(),
      );
      break;
    case "invite":
      emailAction(true);
      break;
    case "logout":
      leaveShared();
      break;
    case "retrySync":
      flushCloud();
      break;
    case "capture":
      openIdeaEditor();
      break;
    case "quickIdea": {
      const title = UI.newTitle.trim();
      if (!title) {
        note("Type an idea first.", "error");
        break;
      }
      s.bank.unshift(M.idea(title));
      UI.newTitle = "";
      break;
    }
    case "directionsLocal":
      if (!UI.about.trim()) {
        note("Say what the video is about first.", "error");
        break;
      }
      UI.directions = A.directions(UI.about, s.goal, UI.purpose);
      UI.directionSource = "Built-in";
      break;
    case "useDirection": {
      const d = UI.directions[idx];
      if (!d) break;
      UI.directions.forEach((o, n) => {
        const chosen = n === idx;
        taste("approach", o.approach, chosen);
        taste("purpose", o.purpose, chosen);
        taste("hookStyle", o.hookStyle, chosen);
        if (chosen) {
          taste("filming", o.filmingStyle);
          taste("format", o.format);
        }
      });
      const item = videoFromConcept(d, M.idea(d.title), UI.about);
      if (cloud) item.assignee = editingAs();
      s.videos.unshift(item);
      UI.about = "";
      UI.directions = [];
      location.hash = openVideo(item, "Plan");
      break;
    }
    case "startBlank": {
      const title = UI.about.trim()
        ? UI.about.trim().split(/[.!?]/)[0].slice(0, 80)
        : "Untitled video";
      const item = M.video(M.idea(title), s.goal);
      item.angle = UI.about.trim();
      if (cloud) item.assignee = editingAs();
      s.videos.unshift(item);
      UI.about = "";
      UI.directions = [];
      location.hash = openVideo(item, "Plan");
      break;
    }
    case "skipPick":
      UI.skipPick++;
      break;
    case "toggleAssist":
      UI.sample = !UI.sample;
      memorySet(assistKey, UI.sample ? "on" : "off");
      if (UI.sample && cloud) void checkAI();
      break;
    case "setView":
      if (["Board", "Calendar", "List"].includes(id))
        UI.view = id as UIState["view"];
      break;
    case "showAll":
      UI.showAll = !UI.showAll;
      break;
    case "passDirection": {
      const d = UI.directions[idx];
      if (!d) break;
      taste("approach", d.approach, false);
      taste("approach", d.approach, false);
      taste("hookStyle", d.hookStyle, false);
      UI.directions.splice(idx, 1);
      if (UI.directions[0]) UI.directions[0].recommended = true;
      break;
    }
    case "resetPrefs":
      // Clears learned counts and pass reasons; the creator's own notes stay.
      s.prefs = { ...A.emptyPrefs(), likes: s.prefs?.likes || "", dislikes: s.prefs?.dislikes || "" };
      break;
    case "purposeFilter":
      UI.purpose = UI.purpose === id ? "" : id;
      break;
    case "learn":
      UI.learn = id;
      break;
    case "applyFix": {
      const [kind, itemId] = id.split("|");
      const reportSource =
        kind === "review"
          ? v.review
          : kind === "script"
            ? A.scriptCheck(v)
            : A.planCheck(v);
      const fix = reportSource?.items.find((i) => i.id === itemId)?.fix;
      if (!fix) {
        note("That suggestion no longer applies.");
        break;
      }
      if (fix.field) applyField({ dataset: { field: fix.field }, value: fix.value || "" });
      if (fix.field === "v.hook" && v.beats[0]?.label === "Hook") {
        v.beats[0].say = v.hook;
        v.beats[0].accepted = true;
      }
      if (fix.act) actions(fix.act, fix.id || "");
      break;
    }
    case "draftScriptLocal": {
      const drafts = A.beatDrafts(v);
      v.beats.forEach((b, i) => {
        if (!b.say.trim()) {
          b.say = drafts[i].say;
          b.accepted = false;
        }
        if (!b.screen.trim()) b.screen = drafts[i].screen;
      });
      break;
    }
    case "draftCaptionLocal": {
      const text = A.caption(v);
      for (const p of v.platforms) v.captions[p] = text;
      log(v, "Captions", [text], "All");
      break;
    }
    case "draftCover":
      v.cover = A.cover(v);
      if (!v.frame.trim())
        v.frame = "Beat 1" + (v.beats[0]?.shot ? " · " + v.beats[0].shot : "");
      break;
    case "scheduleAll":
      for (const p of v.platforms) delivery(v, p).slot = id;
      break;
    case "editIdea":
      openIdeaEditor(c);
      break;
    case "startVideo": {
      const title = UI.newTitle.trim();
      if (!title) {
        note("Enter a working title to start your video.", "error");
        break;
      }
      const item = M.video(M.idea(title), s.goal);
      if (cloud) item.assignee = editingAs();
      s.videos.unshift(item);
      UI.newTitle = "";
      location.hash = openVideo(item);
      break;
    }
    case "develop": {
      let item = s.videos.find((v) => v.ideaId === id);
      if (!item && c.concept) {
        item = videoFromConcept(c.concept, c, c.notes || c.angle || "");
        if (cloud) {
          item.assignee = editingAs();
          item.id = c.id;
        }
        s.videos.unshift(item);
      }
      if (!item) {
        item = M.video(c, s.goal);
        if (cloud) {
          item.assignee = editingAs();
          item.id = c.id;
        }
        if (c.hooks) item.options = [...c.hooks, ...hooks(c)].slice(0, 5);
        s.videos.unshift(item);
      }
      item.archived = false;
      location.hash = openVideo(item);
      break;
    }
    case "pin":
      c.pinned = !c.pinned;
      break;
    case "discard":
      s.discarded.push(c.title);
      s.concepts = s.concepts.filter((x) => x.id !== id);
      break;
    case "save":
      if (!s.bank.some((x) => x.id === id)) s.bank.unshift({ ...c });
      else s.bank.find((x) => x.id === id)!.archived = false;
      break;
    case "generate":
      M.concepts(s);
      break;
    case "samples":
      UI.sample = !UI.sample;
      break;
    case "weight":
      s.weights[idx] = (s.weights[idx] + 1) % 3;
      break;
    case "riff":
      s.seed = [c.title, c.angle, c.notes].filter(Boolean).join(" · ");
      location.hash = "New";
      break;
    case "archiveIdea":
      for (const x of [...s.bank, ...s.analogies])
        if (x.id === id) x.archived = true;
      break;
    case "banktab":
      UI.bank = id;
      UI.filter = "";
      break;
    case "person":
      UI.person = UI.person === "Team" ? "Me" : "Team";
      break;
    case "view":
      UI.list = !UI.list;
      break;
    case "week":
      UI.week = idx ? UI.week + idx : 0;
      break;
    case "linkAnalogy":
      if (!v) {
        note("Open a video first.", "error");
        return;
      }
      if (id && (!c || c.archived || ideaType(c) !== "Analogy")) {
        note("Choose an available analogy from the idea bank.", "error");
        return;
      }
      v.analogyId = id;
      break;
    case "contentFormat":
      if (setFormat(v, id)) taste("format", id);
      break;
    case "iterateLocal": {
      const base = UI.directions[Number(id.split("|")[0])];
      if (!base) break;
      const steer = id.split("|").slice(1).join("|");
      if (steer.trim()) proposeRule(A.ruleFrom(steer), "your note on a concept");
      // Built-in versions rotate: fresh hooks first, then other structures.
      const n = UI.directions.filter((d) => d.variantOf === (base.variantOf || base.title)).length;
      const all = A.variations(base, UI.about, s.goal, steer.trim());
      insertVariations(id, [all[n % all.length]]);
      break;
    }
    case "ruleAdd": {
      const text = (id || UI.ruleAsk?.text || "").trim().slice(0, 140);
      UI.ruleAsk = undefined;
      if (!text) break;
      s.prefs ??= A.emptyPrefs();
      s.prefs.rules = [...(s.prefs.rules || []).filter((r) => r.toLowerCase() !== text.toLowerCase()), text].slice(-12);
      break;
    }
    case "aiDismiss":
      UI.aiFailed = undefined;
      break;
    case "aiLocal": {
      // The person chose the built-in rules after Claude failed.
      const f = UI.aiFailed;
      UI.aiFailed = undefined;
      if (f && claudeActions[f.act]) actions(claudeActions[f.act], f.id);
      break;
    }
    case "ruleDismiss":
      UI.ruleAsk = undefined;
      break;
    case "saveConcept": {
      const d = UI.directions[idx];
      if (!d) break;
      if (d.savedId) {
        // Saving again after picking another hook updates the saved copy.
        const kept = s.bank.find((x) => x.id === d.savedId);
        if (kept) {
          kept.concept = conceptRecord(d);
          kept.archived = false;
          break;
        }
      }
      const item = M.idea(d.title);
      const hook = d.hooks?.[d.pick || 0];
      item.angle = d.angle || "";
      item.notes = UI.about.trim().slice(0, 500);
      item.descriptionText = [d.format, d.approach, hook && "Hook: " + hook.text].filter(Boolean).join(" · ");
      item.hooks = (d.hooks || []).map((x) => x.text);
      item.concept = conceptRecord(d);
      s.bank.unshift(item);
      d.savedId = item.id;
      taste("approach", d.approach);
      taste("format", d.format);
      break;
    }
    case "conceptHook": {
      const [i, j] = id.split("|").map(Number);
      const d = UI.directions[i];
      if (d?.hooks?.[j]) {
        d.pick = j;
        d.hook = d.hooks[j].text;
        d.hookStyle = d.hooks[j].style;
      }
      break;
    }
    case "consultOpen":
      UI.consultOpen = !UI.consultOpen;
      memorySet("hookline.consult", UI.consultOpen ? "open" : "closed");
      break;
    case "consultAccept": {
      const { msg, rec, v: cv } = findRec(id);
      if (!msg || !rec || rec.status !== "open") break;
      rec.status = "accepted";
      if (tasteKinds[rec.kind]) taste(tasteKinds[rec.kind], rec.value);
      applyRec(rec, cv);
      break;
    }
    case "consultDiscard": {
      const { msg, rec } = findRec(id);
      if (!msg || !rec || rec.status !== "open") break;
      rec.status = "discarded";
      if (tasteKinds[rec.kind]) taste(tasteKinds[rec.kind], rec.value, false);
      break;
    }
    case "consultReason": {
      const [mid, rid, ...rest] = id.split("|");
      const { rec } = findRec(mid + "|" + rid);
      if (!rec || rec.status !== "discarded") break;
      const why = rest.join("|").trim().slice(0, 80);
      rec.reason = why || "skipped";
      // Kept short and few: this line travels with every Claude request.
      if (why) {
        s.prefs ??= A.emptyPrefs();
        const line = ("Passed on " + rec.label.slice(0, 50) + ": " + why).slice(0, 100);
        s.prefs.reasons = [...(s.prefs.reasons || []).filter((x) => x !== line), line].slice(-8);
        if (!reasonsChips.includes(why)) proposeRule(A.ruleFrom(why), "why you passed on a suggestion");
      }
      break;
    }
    case "consultClear": {
      const { v: cv, key } = consultPage();
      if (cv) delete cv.consult;
      else delete UI.consultLog[key];
      break;
    }
    case "approach":
      if (!M.structures[id]) {
        note("Choose an available approach.", "error");
        return;
      }
      if (v.approach !== id) {
        if (v.beats.length) {
          confirmation = { id };
          break;
        }
        v.approach = id;
        v.beats = M.beats(id, v.hook);
        approachDefaults(v);
        taste("approach", id);
      }
      break;
    case "confirmApproach":
      v.approach = id;
      v.beats = M.beats(id, v.hook);
      approachDefaults(v);
      confirmation = null;
      break;
    case "purpose":
      v.purpose = v.purpose === id ? "" : id;
      if (v.purpose) taste("purpose", id);
      break;
    case "hookStyle":
      if (!HooklineLibrary.hookStyles[id]) break;
      v.hookStyle = id;
      taste("hookStyle", id);
      setHookChoices(v);
      break;
    case "filmingStyle":
      if (HooklineLibrary.filmingStyles[id]) {
        v.filmingStyle = id;
        taste("filming", id);
      }
      break;
    case "planShotsLocal": {
      const plan = A.planShots(v);
      v.beats.forEach((b, i) => {
        if (id !== "all" && b.shot.trim()) return;
        b.shot = plan[i].shot;
        b.direction = plan[i].direction;
        b.shotReason = plan[i].reason;
        b.shotSource = "rules";
      });
      v.shotNotes = A.shotNotes(v);
      break;
    }
    case "platform":
      v.platforms = v.platforms.includes(id)
        ? v.platforms.filter((x) => x !== id)
        : [...v.platforms, id];
      break;
    case "hook":
      if (!v.options) setHookChoices(v);
      v.hook = (v.options || [])[idx] || v.hook;
      if (v.optionStyles?.[idx]) v.hookStyle = v.optionStyles[idx];
      taste("hookStyle", v.optionStyles?.[idx]);
      s.prefs ??= A.emptyPrefs();
      s.prefs.hooks = [...s.prefs.hooks.filter((h) => h !== v.hook), v.hook].slice(-5);
      if (v.beats[0]?.label === "Hook") {
        v.beats[0].say = v.hook;
        v.beats[0].accepted = true;
      }
      break;
    case "rehook": {
      if (v.steer) proposeRule(A.ruleFrom(v.steer), "your hook steer");
      v.generation = (v.generation || 0) + 1;
      setHookChoices(v);
      log(v, "Hooks", v.options || []);
      break;
    }
    case "draftEmpty":
      v.beats.forEach((b, i) => {
        if (!b.say) draftBeat(v, i);
      });
      break;
    case "beatDraft":
      draftBeat(v, idx);
      break;
    case "accept":
    case "acceptAll":
      v.beats.forEach((b, i) => {
        if (
          (act === "acceptAll" || i === idx) &&
          b.say.trim() &&
          (b.screen.trim() || !HooklineLibrary.formatOf(v).needsScreen)
        )
          b.accepted = true;
      });
      break;
    case "addBeat":
      v.beats.push({ ...M.beats("Educational")[0], label: "New " + HooklineLibrary.unitName(v) });
      break;
    case "removeBeat":
      v.beats.splice(idx, 1);
      break;
    case "up":
    case "down": {
      const j = idx + (act === "up" ? -1 : 1);
      if (j >= 0 && j < v.beats.length)
        [v.beats[idx], v.beats[j]] = [v.beats[j], v.beats[idx]];
      break;
    }
    case "pickShot": {
      const [i, ...name] = id.split("|");
      const beat = v.beats[Number(i)];
      if (!beat) break;
      // Replacing a suggested shot counts against it; the replacement counts for.
      if (beat.shotSource && beat.shotSource !== "manual") taste("shot", beat.shot, false);
      taste("shot", name.join("|"));
      beat.shot = name.join("|");
      beat.shotSource = "manual";
      beat.shotReason = "";
      const shot = HooklineLibrary.shots[beat.shot];
      beat.direction = shot ? shot.template : "";
      v.shotNotes = A.shotNotes(v);
      break;
    }
    case "libraryShot": {
      const t = v.beats[idx].shot.trim();
      s.shots ??= [];
      if (!t)
        note(
          "Enter a shot description before adding it to the library.",
          "error",
        );
      else if ([...s.shots, ...WorkspaceSeed.shots].includes(t))
        note("This shot is already in the library.");
      else s.shots.push(t);
      break;
    }
    case "packTab":
      UI.pack = id;
      break;
    case "captionSet": {
      const d = delivery(v, id);
      d.options = [
        v.hook + " Save this for later.",
        v.title + " — here’s how.",
        v.title + " What would you try?",
      ];
      log(v, "Captions", d.options, id);
      break;
    }
    case "useCaption": {
      const [p, i] = id.split("|");
      v.captions[p] = delivery(v, p).options?.[Number(i)] || "";
      break;
    }
    case "coverSet":
      v.coverOptions = [
        v.title,
        v.hook || v.title,
        "Try this first",
        "The quick guide",
        "One simple change",
      ];
      log(v, "Cover", v.coverOptions);
      break;
    case "useCover":
      v.cover = v.coverOptions?.[idx] || "";
      break;
    case "film":
      if (v.markFilmed || M.checks(v).shots) v.markFilmed = !v.markFilmed;
      else
        note(
          HooklineLibrary.formatOf(v).needsShots
            ? "Complete script, shot, audio and source for every beat."
            : "Finish and review every " + HooklineLibrary.unitName(v) + " first.",
          "error",
        );
      break;
    case "edit":
      if (v.markEdited || (v.markFilmed && v.cut.trim()))
        v.markEdited = !v.markEdited;
      else note("Mark filmed and enter a final cut first.", "error");
      break;
    case "post": {
      const d = delivery(v, id);
      if (d.posted) d.posted = false;
      else if (
        d.slot &&
        /^https?:\/\//i.test(d.link || "") &&
        Object.values(M.checks(v)).every(Boolean)
      )
        d.posted = true;
      else
        note(
          "Complete the package, schedule this platform and enter its published URL.",
          "error",
        );
      break;
    }
    case "shotDone":
      v.beats[idx].filmed = !v.beats[idx].filmed;
      break;
    case "subs":
      v.subtitles = !v.subtitles;
      break;
    case "archiveVideo":
      v.archived = true;
      location.hash = "Videos";
      break;
    case "restore": {
      const [j, i] = id.split("|");
      restore(v, v.history[Number(j)], Number(i));
      break;
    }
    case "print":
      note("Print dialog opened. Choose Print or Save as PDF to finish.");
      window.print();
      break;
  }
}
const reversibleActions: Record<string, string> = {
  archiveVideo: "archive",
  archiveIdea: "archive",
  removeBeat: "beat removal",
  discard: "discard",
  approach: "structure change",
  confirmApproach: "structure change",
  consultAccept: "suggestion",
  contentFormat: "format change",
};
const actionMessages: Record<string, string> = {
  capture: "Idea added to the idea bank.",
  analogy: "Analogy added.",
  save: "Idea saved to the idea bank.",
  startVideo: "Video started.",
  develop: "Video started.",
  generate: "Sample ideas are ready.",
  pin: "Pin updated.",
  discard: "Suggestion removed.",
  archiveIdea: "Idea archived.",
  archiveVideo: "Video archived.",
  approach: "Script structure updated.",
  linkAnalogy: "Analogy link updated.",
  confirmApproach: "Script structure updated.",
  rehook: "New hook suggestions are ready.",
  quickIdea: "Idea saved.",
  useDirection: "Video started from that direction.",
  startBlank: "Video started.",
  applyFix: "Suggestion applied.",
  draftScriptLocal: "Empty beats drafted. Review each one.",
  draftCaptionLocal: "Caption drafted for every platform.",
  draftCover: "Cover drafted.",
  scheduleAll: "Scheduled on every platform.",
  draftEmpty: "Empty beats drafted.",
  beatDraft: "New beat suggestion is ready.",
  accept: "Beat marked reviewed.",
  acceptAll: "Suggested drafts marked reviewed.",
  addBeat: "Beat added.",
  removeBeat: "Beat removed.",
  libraryShot: "Shot added to the library.",
  captionSet: "Caption suggestions are ready.",
  coverSet: "Cover suggestions are ready.",
  useCaption: "Caption applied.",
  useCover: "Cover text applied.",
  film: "Filming status updated.",
  edit: "Editing status updated.",
  post: "Publishing status updated.",
  shotDone: "Shot checklist updated.",
  subs: "Subtitle status updated.",
  restore: "Suggestion restored.",
  ruleAdd: "Added to your style rules.",
  saveConcept: "Saved to Ideas. Start it from there any time.",
  iterateLocal: "New version added.",
  consultAccept: "Applied.",
  contentFormat: "Format updated.",
};
// Claude-backed suggestions. Each falls back to the built-in rules when the
// user is not signed in, has turned suggestions off, or the call fails.
const claudeActions: Record<string, string> = {
  directions: "directionsLocal",
  draftScript: "draftScriptLocal",
  draftCaption: "draftCaptionLocal",
  suggestHooks: "rehook",
  planShots: "planShotsLocal",
  iterate: "iterateLocal",
  askReview: "",
};
// Claude's concepts, checked against the library. Built-in hooks fill any gap so every concept has three.
function cleanDirections(raw: Direction[]): Direction[] {
  const L = HooklineLibrary;
  return raw
    .filter((d) => d && WorkspaceSeed.approaches[d.approach] && (d.hook || d.hooks?.length) && d.title)
    .slice(0, 3)
    .map((d) => {
      const a = WorkspaceSeed.approaches[d.approach];
      const lines = Array.isArray(d.outline) ? d.outline : [];
      const given = (Array.isArray(d.hooks) ? d.hooks : [])
        .filter((x) => x && typeof x.text === "string" && x.text.trim())
        .map((x) => ({
          style: L.hookStyles[x.style] ? x.style : "",
          text: x.text.trim().slice(0, 200),
          cover: typeof x.cover === "string" && x.cover.trim() ? x.cover.trim().slice(0, 60) : "",
        }));
      const hooks = [...(given.length ? given : [{ style: d.hookStyle || "", text: d.hook, cover: "" }])];
      for (const extra of A.conceptHooks(d.approach, d.hookStyle || "", d.title, 5))
        if (hooks.length < 3 && !hooks.some((x) => x.text === extra.text)) hooks.push(extra);
      const out: Direction = {
        title: String(d.title).slice(0, 100),
        angle: typeof d.angle === "string" ? d.angle : "",
        why: typeof d.why === "string" ? d.why : "",
        approach: d.approach,
        format: L.formats[d.format || ""] ? d.format : A.formatsFor(d.approach)[0],
        hooks: hooks.slice(0, 3),
        hook: hooks[0].text,
        pick: 0,
        purpose: L.purposes[d.purpose || ""] ? d.purpose : a.purposes[0],
        hookStyle: hooks[0].style || (L.hookStyles[d.hookStyle || ""] ? d.hookStyle : a.hookStyles[0]),
        filmingStyle: L.filmingStyles[d.filmingStyle || ""] ? d.filmingStyle : a.filming[0],
        beats: a.beats,
        outline: a.beats.map((label, n) => ({ label, line: typeof lines[n]?.line === "string" ? lines[n].line : "" })),
      };
      // Every hook has cover text; the style's built-in writer fills a missing one.
      for (const h of hooks) if (!h.cover) h.cover = (L.hookStyles[h.style] || L.hookStyles["Bold claim"]).cover(d.title);
      if (typeof d.ruleBreak === "string" && d.ruleBreak.trim()) out.ruleBreak = d.ruleBreak.trim().slice(0, 240);
      return out;
    });
}
// One new version at a time, added after the concept and its earlier versions.
// The prompt at the top is never touched. Older versions drop off past 15.
function insertVariations(id: string, list: Direction[]) {
  const [i, ...rest] = id.split("|");
  const at = Number(i);
  const base = UI.directions[at];
  if (!base || !list[0]) return;
  const root = base.variantOf || base.title;
  const steer = rest.join("|").trim().slice(0, 200);
  let end = at;
  while (UI.directions[end + 1]?.variantOf === root) end++;
  UI.directions.splice(end + 1, 0, { ...list[0], variantOf: root, ...(steer ? { steer } : {}) });
  UI.directions = UI.directions.slice(0, 15);
}
// Ask before a piece of feedback becomes a standing rule.
function proposeRule(text: string, from: string) {
  const rule = (text || "").trim().slice(0, 140);
  if (!rule) return;
  const have = (s.prefs?.rules || []).map((r) => r.toLowerCase());
  if (have.includes(rule.toLowerCase())) return;
  UI.ruleAsk = { text: rule, from };
}
// Why Claude can't be used right now, in plain words, or "" when it can.
function aiBlocked() {
  if (!cloud?.assist) return "you're not signed in to the shared workspace";
  if (!UI.sample) return "suggestions are turned off";
  if (UI.aiCheck.state === "error") return UI.aiCheck.reason || "Claude couldn't be reached";
  return "";
}
function aiReason(error: unknown) {
  const e = error as { code?: string; message?: string };
  const code = String(e?.code || "").replace("functions/", "");
  const msg = String(e?.message || "");
  if (code === "unauthenticated") return "you're signed out. Sign in again";
  if (code === "permission-denied") return "your account isn't a member of this workspace";
  if (code === "not-found" || code === "internal") return "the AI function isn't reachable (it may not be deployed)";
  if (code === "deadline-exceeded") return "Claude took too long to answer";
  if (["resource-exhausted", "failed-precondition", "unavailable", "data-loss"].includes(code) && msg) return msg.replace(/\.$/, "");
  if (/network|fetch|offline/i.test(msg) || (typeof navigator !== "undefined" && navigator.onLine === false)) return "there's no internet connection";
  return "Claude couldn't be reached";
}
// A free check (no tokens) that sign-in, membership, the function and the key are all in place.
async function checkAI() {
  const session = cloud;
  if (!session?.assist) return;
  UI.aiCheck = { state: "checking" };
  render();
  try {
    await session.assist("ping", {});
    if (cloud !== session) return;
    UI.aiCheck = { state: "ready", at: new Date().toISOString() };
  } catch (error) {
    logError("assist:ping", error);
    if (cloud !== session) return;
    UI.aiCheck = { state: "error", reason: aiReason(error), at: new Date().toISOString() };
  }
  render();
}
function canAskClaude() {
  return !!(cloud?.assist && UI.sample);
}
function strings(x: unknown, n: number): x is string[] {
  return Array.isArray(x) && x.length >= n && x.every((i) => typeof i === "string");
}
function videoBrief(v: Video) {
  return {
    title: v.title,
    about: v.angle,
    audience: v.audience || "",
    takeaway: v.takeaway || "",
    goal: v.goal,
    purpose: A.purposeOf(v),
    format: v.contentFormat || "Short video",
    approach: v.approach,
    hookStyle: v.hookStyle || "",
    filmingStyle: v.filmingStyle || "",
    hook: v.hook,
    steer: v.steer || "",
    beats: v.beats.map((b) => ({ label: b.label, say: b.say, screen: b.screen, seconds: b.seconds || 5, shot: b.shot })),
    platforms: v.platforms,
  };
}
// The library as Claude sees it: every choice it may combine, with ids it must reuse.
function libraryBrief() {
  const L = HooklineLibrary;
  return {
    purposes: Object.fromEntries(Object.entries(L.purposes).map(([k, p]) => [k, p.description])),
    approaches: Object.fromEntries(
      Object.entries(WorkspaceSeed.approaches).map(([k, a]) => [
        k,
        { description: a.description, bestFor: a.bestFor, beats: a.beats, purposes: a.purposes, hookStyles: a.hookStyles, filming: a.filming },
      ]),
    ),
    hookStyles: Object.fromEntries(Object.entries(L.hookStyles).map(([k, h]) => [k, h.description + " Example: " + h.example])),
    filmingStyles: Object.fromEntries(Object.entries(L.filmingStyles).map(([k, f]) => [k, f.description])),
  };
}
// Every caught error is logged with where it happened, so the browser console shows it.
function logError(where: string, error: unknown, detail?: unknown) {
  console.error("[Hookline] " + where + " failed:", error, ...(detail === undefined ? [] : [detail]));
}
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("error", (e) => logError("uncaught", (e as ErrorEvent).error || (e as ErrorEvent).message));
  window.addEventListener("unhandledrejection", (e) => logError("unhandled promise", (e as PromiseRejectionEvent).reason));
}
const assistCache = new Map<string, { at: number; out: Record<string, unknown> }>();
async function claudeAction(act: string, id: string) {
  const v = video();
  const local = claudeActions[act];
  if (!canAskClaude()) {
    const why = aiBlocked();
    if (!local) {
      note("Claude isn't available: " + why + ".", "error");
      return;
    }
    // Still useful without AI, but never presented as Claude's work.
    dispatch(local, id);
    note("Built-in template, not AI: Claude isn't available because " + why + ".");
    return;
  }
  UI.aiFailed = undefined;
  const session = cloud!;
  const base = act === "iterate" ? UI.directions[Number(id.split("|")[0])] : undefined;
  const steer = act === "iterate" ? id.split("|").slice(1).join("|").trim() : "";
  if (act === "iterate" && steer) proposeRule(A.ruleFrom(steer), "your note on a concept");
  if (act === "suggestHooks" && v?.steer) proposeRule(A.ruleFrom(v.steer), "your hook steer");
  const input =
    act === "iterate"
      ? {
          about: UI.about,
          goal: s.goal,
          base: base && { title: base.title, angle: base.angle, format: base.format, purpose: base.purpose, approach: base.approach, hooks: base.hooks, outline: base.outline },
          steer,
          count: 1,
          earlier: UI.directions.filter((d) => d.variantOf === (base?.variantOf || base?.title)).map((d) => d.hook).slice(-4),
          library: { ...libraryBrief(), formats: Object.fromEntries(Object.entries(HooklineLibrary.formats).map(([k, f]) => [k, f.description])) },
          voice: WorkspaceSeed.voice,
          prefs: A.prefsSummary(),
        }
      : act === "directions"
      ? {
          about: UI.about,
          goal: s.goal,
          purpose: UI.purpose,
          library: { ...libraryBrief(), formats: Object.fromEntries(Object.entries(HooklineLibrary.formats).map(([k, f]) => [k, f.description])) },
          voice: WorkspaceSeed.voice,
          prefs: A.prefsSummary(),
        }
      : act === "planShots"
        ? {
            video: v ? videoBrief(v) : null,
            shots: HooklineLibrary.shotList.map((x) => ({ id: x.id, name: x.name, family: x.family, job: x.job, template: x.template })),
            filmingStyles: HooklineLibrary.filmingStyles,
            rules: HooklineLibrary.rules,
            voice: WorkspaceSeed.voice,
            prefs: A.prefsSummary(),
          }
        : {
            video: v ? videoBrief(v) : null,
            hookStyles: Object.keys(HooklineLibrary.hookStyles),
            voice: WorkspaceSeed.voice,
            prefs: A.prefsSummary(),
          };
  if (act === "directions" && !UI.about.trim()) {
    note("Say what the video is about first.", "error");
    return;
  }
  UI.busy = act;
  render();
  try {
    // Identical requests within 10 minutes reuse the last answer instead of spending tokens.
    const key = act + JSON.stringify(input);
    const hit = assistCache.get(key);
    const out =
      hit && Date.now() - hit.at < 600000
        ? hit.out
        : ((await session.assist!(act, input)) as Record<string, unknown>);
    if (!hit || hit.out !== out) assistCache.set(key, { at: Date.now(), out });
    if (assistCache.size > 30) assistCache.delete(assistCache.keys().next().value!);
    if (cloud !== session) return;
    const target = act === "directions" ? null : video();
    if ((act === "directions" || act === "iterate") && Array.isArray(out.directions) && out.directions.length) {
      const list = cleanDirections(out.directions as Direction[]);
      if (!list.length) throw Error("No usable directions");
      if (act === "directions") UI.directions = list.map((d, i) => ({ ...d, recommended: i === 0 }));
      else insertVariations(id, list);
      UI.directionSource = "Claude";
      if (typeof out.ruleSuggestion === "string" && out.ruleSuggestion.trim()) proposeRule(out.ruleSuggestion, act === "iterate" ? "your note on a concept" : "your description");
    } else if (act === "planShots" && target && Array.isArray(out.shots)) {
      const plan = out.shots as { shot?: string; direction?: string; reason?: string }[];
      if (!plan.length || plan.some((p) => !p || !HooklineLibrary.shots[p.shot || ""])) throw Error("Unknown shot");
      target.beats.forEach((b, i) => {
        const p = plan[i];
        if (!p || (id !== "all" && b.shot.trim())) return;
        b.shot = p.shot!;
        b.direction = typeof p.direction === "string" ? p.direction : HooklineLibrary.shots[p.shot!].template;
        b.shotReason = typeof p.reason === "string" ? p.reason : "";
        b.shotSource = "Claude";
      });
      target.shotNotes = strings(out.notes, 0) ? out.notes.slice(0, 5) : A.shotNotes(target);
    } else if (act === "suggestHooks" && target && strings(out.hooks, 3)) {
      const styles = strings(out.styles, out.hooks.length) ? out.styles : [];
      target.options = target.hook ? [target.hook, ...out.hooks.slice(0, 4)] : out.hooks.slice(0, 5);
      target.optionStyles = target.hook ? [target.hookStyle || "", ...styles.slice(0, 4)] : styles.slice(0, 5);
      log(target, "Hooks", target.options);
    } else if (act === "draftScript" && target && strings(out.lines, target.beats.length)) {
      const lines = out.lines;
      const screens = strings(out.screens, target.beats.length) ? out.screens : [];
      target.beats.forEach((b, i) => {
        if (!b.say.trim()) {
          b.say = lines[i];
          b.accepted = false;
        }
        if (!b.screen.trim()) b.screen = (screens[i] as string) || b.label;
      });
    } else if (act === "draftCaption" && target && typeof out.caption === "string") {
      for (const p of target.platforms) target.captions[p] = out.caption;
      if (typeof out.cover === "string" && !target.cover.trim()) target.cover = out.cover;
      log(target, "Captions", [out.caption], "All");
    } else if (act === "askReview" && target && Array.isArray(out.items)) {
      const items = (out.items as CheckItem[])
        .filter((i) => i && typeof i.text === "string" && ["good", "warn", "todo"].includes(i.status))
        .map((i, n) => ({
          id: "c" + n,
          status: i.status,
          text: i.text,
          ...(typeof i.detail === "string" ? { detail: i.detail } : {}),
          ...(i.fix && typeof i.fix.value === "string" && ["v.hook", "v.audience", "v.takeaway"].includes(i.fix.field || "")
            ? { fix: { label: i.fix.label || "Use it", field: i.fix.field, value: i.fix.value } }
            : {}),
        }));
      target.review = {
        verdict: typeof out.verdict === "string" ? out.verdict : "Feedback",
        summary: typeof out.summary === "string" ? out.summary : "",
        items,
        source: "Claude",
        at: new Date().toISOString(),
      };
    } else throw Error("Unexpected response");
    persist();
    UI.aiCheck = { state: "ready", at: new Date().toISOString() };
    note("Claude's suggestions are ready.", "success");
  } catch (error) {
    logError("assist:" + act, error);
    if (cloud !== session) return;
    // No silent fallback: say what failed, change nothing, and offer retry or the built-in rules.
    const reason = aiReason(error);
    UI.aiCheck = { state: "error", reason, at: new Date().toISOString() };
    UI.aiFailed = { act, id, reason };
    note("Claude couldn't help: " + reason + ". Nothing was changed.", "error");
  } finally {
    UI.busy = "";
    render();
  }
}
function dispatch(act: string, id = "") {
  if (connecting) return;
  if (act in claudeActions) {
    void claudeAction(act, id);
    return;
  }
  if (act === "checkAI") {
    void checkAI();
    return;
  }
  if (act === "aiRetry") {
    const f = UI.aiFailed;
    UI.aiFailed = undefined;
    if (f) {
      // Re-check first so a fixed connection is picked up.
      UI.aiCheck = { state: "unknown" };
      void claudeAction(f.act, f.id);
    }
    return;
  }
  if (act === "consultAsk" || act === "consultRefresh") {
    const q = act === "consultAsk" ? UI.consultInput.trim() : "";
    if (act === "consultAsk" && !q) return;
    if (UI.busy) return;
    void consultRun(q);
    return;
  }
  if (act === "undo") {
    const entry = undo.pop();
    if (!entry) {
      note("Nothing to undo.");
      return;
    }
    s = WorkspaceSync.hydrate(
      WorkspaceSync.overlay(WorkspaceSync.records(s), entry.changes),
    );
    persist();
    actionFeedback("Undid " + entry.label + ".");
    render();
    return;
  }
  const before = structuredClone(WorkspaceSync.records(s));
  const priorNotice = noticeState;
  consultFollowUp = "";
  actions(act, id);
  const followUp = consultFollowUp;
  const after = WorkspaceSync.records(s),
    changed = WorkspaceSync.diff(before, after).length > 0;
  if (changed && reversibleActions[act]) {
    undo.push({
      changes: structuredClone(WorkspaceSync.diff(after, before)),
      label: reversibleActions[act],
    });
    if (undo.length > 50) undo.shift();
  }
  // Auth and navigation actions do not save workspace content or create undo entries.
  if (changed) persist();
  if (actionMessages[act] && noticeState === priorNotice) {
    if (changed) actionFeedback(actionMessages[act], !!reversibleActions[act]);
    else if (["accept", "acceptAll"].includes(act))
      note(
        "No beats changed. Each beat needs spoken text and on-screen text before it can be marked reviewed.",
        "info",
      );
  }
  render();
  // An accepted "draft it for me" recommendation runs the Claude-backed action.
  if (followUp) dispatch(followUp, "");
}
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
const hooklineStore = {
  subscribe(fn: () => void) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  },
  getSnapshot: () => revision,
  read: () => ({
    s,
    UI,
    cloud,
    connecting,
    pending: pending.length,
    failed,
    noticeState,
    editorDraft,
    confirmation,
    emailDraft,
    emailBusy,
    accountBusy,
    sharedMessage,
    sharedKind,
    sharedScope,
    route: routes(),
  }),
  dispatch,
  saveIdea,
  closeEditor() {
    editorDraft = null;
    render();
  },
  cancelConfirmation() {
    confirmation = null;
    render();
  },
  setField(path: string, value: string) {
    applyField({ dataset: { field: path }, value });
    persist();
    render();
  },
  setEmail(value: string) {
    emailDraft = value;
  },
  dismissNotice() {
    noticeState = null;
  },
  scheduleVideo(id: string, platform: string, slot: string) {
    const v = s.videos.find((v) => v.id === id);
    if (v && v.platforms.includes(platform)) {
      delivery(v, platform).slot = slot;
      persist();
      actionFeedback("Schedule updated.");
      render();
    }
  },
  helpers: {
    ideaType,
    ideaDescription,
    richDescription,
    hooks,
    titleOf,
    schedule,
    dayKey,
    days,
    nextTab,
    priority,
    canAskClaude,
    aiBlocked,
    openVideo,
    editingAs,
    consultPage,
    readLog,
    liveConsult,
  },
  model: M,
  assist: A,
  library: HooklineLibrary,
  logError,
  config: WorkspaceSeed,
};
A.usePrefs(() => s.prefs);
window.HooklineStore = hooklineStore;
persist();
render();

if (location.search?.includes("mode=signIn")) {
  location.hash = "Account";
  render();
} else if (memoryGet(modeKey) === "shared" && location.protocol !== "file:")
  joinWorkspace();
window.addEventListener("online", () => {
  if (cloud && pending.length) flushCloud();
});
