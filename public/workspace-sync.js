// Generated from src/core/workspace-sync.ts. Run npm run build; do not edit.
const WorkspaceSync = /* @__PURE__ */ (() => {
  const groups = ["videos", "bank", "analogies", "concepts"];
  function records(state) {
    const result = {};
    for (const group of groups)
      for (const item of state[group])
        result[group + "_" + item.id] = { ...item };
    result.focus = Object.fromEntries(
      Object.entries(state).filter(
        ([key]) => !groups.some((group) => group === key)
      )
    );
    return result;
  }
  function hydrate(entries) {
    const state = {
      bank: [],
      analogies: [],
      videos: [],
      concepts: [],
      discarded: [],
      round: 0,
      weights: WorkspaceSeed.domains.map(
        (_, i) => i === 0 ? 2 : i === 1 ? 1 : 0
      ),
      goal: "Saves",
      seed: "",
      steer: ""
    };
    for (const [id, raw] of Object.entries(entries)) {
      if (raw._removed) continue;
      const data = structuredClone(raw), group = id.split("_")[0];
      if (id === "focus") {
        Object.assign(state, data);
        continue;
      }
      if (group === "videos") {
        const video = data;
        video.beats.forEach((b, i) => {
          b.uid ??= "legacy-" + video.id + "-" + i;
        });
        state.videos.push(video);
      } else if (group === "bank" || group === "analogies" || group === "concepts")
        state[group].push(data);
    }
    return state;
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  function mergeValue(base, edit, current) {
    if (same(base, edit)) return current;
    if (!object(edit) || !object(current)) return edit;
    const before = object(base) ? base : {};
    const result = { ...current };
    for (const key of /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(edit)])) {
      if (["_audit", "_removed"].includes(key) || same(before[key], edit[key]))
        continue;
      if (!(key in edit)) delete result[key];
      else if (key === "beats" && [before.beats, edit.beats, current.beats].every(Array.isArray))
        result.beats = mergeBeats(before, edit, current);
      else result[key] = mergeValue(before[key], edit[key], current[key]);
    }
    return result;
  }
  function merge(base, edit, current) {
    return mergeValue(base, edit, current);
  }
  function mergeBeats(base, edit, current) {
    const prepare = (v) => v.beats.map((b, i) => ({
      ...b,
      uid: b.uid || "legacy-" + v.id + "-" + i
    }));
    const before = prepare(base), after = prepare(edit), latest = prepare(current);
    const index = (beats) => new Map(beats.map((b) => [b.uid, b]));
    const old = index(before), changed = index(after), remote = index(latest);
    const ordered = same(
      before.map((b) => b.uid),
      after.map((b) => b.uid)
    ) ? latest : after;
    const ids = new Set([...ordered, ...latest, ...after].map((b) => b.uid));
    const result = [];
    for (const id of ids) {
      if (old.has(id) && (!changed.has(id) || !remote.has(id))) continue;
      const beat = merge(old.get(id), changed.get(id), remote.get(id)) ?? remote.get(id);
      if (beat) result.push(beat);
    }
    return result;
  }
  function diff(before, after) {
    return [.../* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)])].filter((id) => !same(before[id], after[id])).map((id) => ({ id, before: before[id], after: after[id] }));
  }
  function overlay(server, changes) {
    const result = { ...server };
    for (const { id, before, after } of changes) {
      if (!after) delete result[id];
      else if (id === "focus" || !before || result[id] && !result[id]._removed) {
        const record = merge(before, after, result[id]);
        if (record) result[id] = record;
      }
    }
    return result;
  }
  return { records, hydrate, diff, merge, overlay };
})();
if (typeof module !== "undefined") module.exports = WorkspaceSync;
