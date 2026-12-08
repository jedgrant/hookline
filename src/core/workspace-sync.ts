// Wire records are schemaless at the Firebase boundary; typed domain records live above it.
const WorkspaceSync = (() => {
  const groups = ["videos", "bank", "analogies", "concepts"] as const;
  function records(state: WorkspaceState): WorkspaceRecords {
    const result: WorkspaceRecords = {};
    for (const group of groups)
      for (const item of state[group])
        result[group + "_" + item.id] = { ...item };
    result.focus = Object.fromEntries(
      Object.entries(state).filter(
        ([key]) => !groups.some((group) => group === key),
      ),
    );
    return result;
  }
  function hydrate(entries: WorkspaceRecords): WorkspaceState {
    const state: WorkspaceState = {
      bank: [],
      analogies: [],
      videos: [],
      concepts: [],
      discarded: [],
      round: 0,
      weights: WorkspaceSeed.domains.map((_, i) =>
        i === 0 ? 2 : i === 1 ? 1 : 0,
      ),
      goal: "Saves",
      seed: "",
      steer: "",
    };
    for (const [id, raw] of Object.entries(entries)) {
      if (raw._removed) continue;
      const data = structuredClone(raw),
        group = id.split("_")[0];
      if (id === "focus") {
        Object.assign(state, data);
        continue;
      }
      if (group === "videos") {
        const video = data as unknown as Video;
        video.beats.forEach((b, i) => {
          b.uid ??= "legacy-" + video.id + "-" + i;
        });
        state.videos.push(video);
      } else if (
        group === "bank" ||
        group === "analogies" ||
        group === "concepts"
      )
        state[group].push(data as unknown as Idea);
    }
    return state;
  }
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const object = (v: unknown): v is Record<string, unknown> =>
    v !== null && typeof v === "object" && !Array.isArray(v);
  // Recursive merge operates on unknown values; arrays remain atomic except stable-ID beats.
  function mergeValue(base: unknown, edit: unknown, current: unknown): unknown {
    if (same(base, edit)) return current;
    if (!object(edit) || !object(current)) return edit;
    const before = object(base) ? base : {};
    const result = { ...current };
    for (const key of new Set([...Object.keys(before), ...Object.keys(edit)])) {
      if (["_audit", "_removed"].includes(key) || same(before[key], edit[key]))
        continue;
      if (!(key in edit)) delete result[key];
      else if (
        key === "beats" &&
        [before.beats, edit.beats, current.beats].every(Array.isArray)
      )
        result.beats = mergeBeats(before, edit, current);
      else result[key] = mergeValue(before[key], edit[key], current[key]);
    }
    return result;
  }
  function merge<T>(
    base: T | undefined,
    edit: T | undefined,
    current: T | undefined,
  ): T | undefined {
    return mergeValue(base, edit, current) as T | undefined;
  }
  function mergeBeats(
    base: WireRecord,
    edit: WireRecord,
    current: WireRecord,
  ): Beat[] {
    const prepare = (v: WireRecord) =>
      (v.beats as Beat[]).map((b, i) => ({
        ...b,
        uid: b.uid || "legacy-" + v.id + "-" + i,
      }));
    const before = prepare(base),
      after = prepare(edit),
      latest = prepare(current);
    const index = (beats: Beat[]) => new Map(beats.map((b) => [b.uid, b]));
    const old = index(before),
      changed = index(after),
      remote = index(latest);
    const ordered = same(
      before.map((b) => b.uid),
      after.map((b) => b.uid),
    )
      ? latest
      : after;
    const ids = new Set([...ordered, ...latest, ...after].map((b) => b.uid));
    const result: Beat[] = [];
    for (const id of ids) {
      if (old.has(id) && (!changed.has(id) || !remote.has(id))) continue;
      const beat =
        merge(old.get(id), changed.get(id), remote.get(id)) ?? remote.get(id);
      if (beat) result.push(beat);
    }
    return result;
  }
  function diff(
    before: WorkspaceRecords,
    after: WorkspaceRecords,
  ): RecordChange[] {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((id) => !same(before[id], after[id]))
      .map((id) => ({ id, before: before[id], after: after[id] }));
  }
  function overlay(
    server: WorkspaceRecords,
    changes: RecordChange[],
  ): WorkspaceRecords {
    const result = { ...server };
    for (const { id, before, after } of changes) {
      if (!after) delete result[id];
      else if (
        id === "focus" ||
        !before ||
        (result[id] && !result[id]._removed)
      ) {
        const record = merge(before, after, result[id]);
        if (record) result[id] = record;
      }
    }
    return result;
  }
  return { records, hydrate, diff, merge, overlay };
})();
if (typeof module !== "undefined") module.exports = WorkspaceSync;
