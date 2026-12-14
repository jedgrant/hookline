import type { JSONContent } from "@tiptap/core";
import type { User } from "@firebase/auth";
export {};
declare global {
  type IdeaType = "Idea" | "Analogy" | "Series";
  type Step = "Plan" | "Make" | "Post";
  type Phase = Step | "Posted";
  type CheckStatus = "good" | "warn" | "todo";
  type AssistSource = "Built-in" | "Claude";
  interface CheckFix {
    label: string;
    field?: string;
    value?: string;
    act?: string;
    id?: string;
  }
  interface CheckItem {
    id: string;
    status: CheckStatus;
    text: string;
    detail?: string;
    fix?: CheckFix;
  }
  interface CheckReport {
    verdict: string;
    summary: string;
    items: CheckItem[];
    source: AssistSource;
    at?: string;
  }
  interface Direction {
    approach: string;
    title: string;
    hook: string;
    why: string;
    beats: string[];
    recommended?: boolean;
    purpose?: string;
    hookStyle?: string;
    filmingStyle?: string;
    angle?: string;
    outline?: { label: string; line: string }[];
    format?: string;
    hooks?: { style: string; text: string; cover?: string }[]; // 3 hook concepts with cover text; hook = hooks[pick]
    pick?: number;
    variantOf?: string; // title of the concept this is a variation of
    steer?: string; // the note that guided the variation
    ruleBreak?: string; // which style rule this concept breaks on purpose, and why
    savedId?: string; // the idea it was saved as (UI only)
  }
  // What Hookline has learned about the creator's taste. Counters only, bounded in size,
  // so the summary sent to Claude stays a few hundred characters.
  interface Prefs {
    picks: Record<string, [number, number]>; // "kind:name" -> [chosen, passed over]
    likes: string;
    dislikes: string;
    hooks: string[]; // last few hooks the creator chose, for voice
    reasons?: string[]; // last few "why I passed" notes, short
    rules?: string[]; // the creator's confirmed style rules, max 12 × 140 chars
  }
  interface ConsultRec {
    id: string;
    kind: string; // approach | hookStyle | hook | format | filming | purpose | shots | idea | field
    value: string;
    label: string;
    why: string;
    field?: string;
    status: "open" | "accepted" | "discarded";
    reason?: string;
  }
  interface ConsultMessage {
    id: string;
    role: "assistant" | "user";
    text: string;
    recs?: ConsultRec[];
    source?: AssistSource;
    page?: string;
    at: string;
  }
  type ShotFamily = "Establishing" | "Context" | "Subject" | "Detail" | "Reaction" | "Transition";
  interface LibraryPurpose {
    leaves: string;
    description: string;
    goals: string[];
  }
  interface LibraryHookStyle {
    description: string;
    example: string;
    write: (topic: string) => string;
    cover: (topic: string) => string; // matching on-screen cover text, 6 words or fewer
  }
  interface LibraryFormat {
    description: string;
    platforms: string[];
    unit: "beat" | "slide" | "section" | "paragraph";
    needsShots: boolean;
    needsScreen: boolean;
    production: boolean;
    targetSeconds?: number;
    slides?: [number, number];
    wordsPerUnit?: number;
    chars?: number;
    aspect?: string;
    makeVerb: string;
    doneLabel: string;
    cutLabel: string;
  }
  interface LibraryFilmingStyle {
    description: string;
    setup: string;
    shots: string[];
  }
  interface LibraryShot {
    id: string;
    name: string;
    family: ShotFamily;
    framing: string;
    angle: string;
    movement: string;
    position: string[];
    seconds: string;
    summary: string;
    job: string;
    how: string;
    example: string;
    template: string;
    keywords: string[];
    mistakes: string[];
    before: string[];
    after: string[];
    terms: string[];
  }
  interface LibraryTerm {
    term: string;
    meaning: string;
  }
  interface Approach {
    description: string;
    bestFor: string;
    example: string;
    beats: string[];
    purposes: string[];
    hookStyles: string[];
    filming: string[];
  }
  interface NextStep {
    step: Step;
    label: string;
  }
  interface HomePick {
    kind: "idea" | "video";
    id: string;
    title: string;
    reason: string;
    tags: string[];
  }
  type NoticeKind = "info" | "success" | "error";
  type AuthMethod = "resume" | "google" | "password" | "link";
  interface Audit {
    creator?: string;
    createdBy?: string;
    editor?: string;
    updatedBy?: string;
    createdAt?: unknown;
    updatedAt?: unknown;
  }
  interface Idea {
    id: string;
    title: string;
    domain: string;
    source: string;
    angle: string;
    pinned: boolean;
    saved: boolean;
    notes?: string;
    ideaType?: IdeaType;
    description?: JSONContent;
    descriptionText?: string;
    hooks?: string[];
    concept?: Direction; // a saved New video concept: start a video from it later
    archived?: boolean;
    _audit?: Audit;
  }
  interface Beat {
    uid: string;
    label: string;
    say: string;
    screen: string;
    accepted: boolean;
    shot: string;
    source: string;
    filmed: boolean;
    version: number;
    seconds?: number;
    audio?: string;
    direction?: string;
    shotSource?: "manual" | "rules" | "Claude";
    shotReason?: string;
  }
  interface Delivery {
    slot?: string;
    posted?: boolean;
    link?: string;
    keywords?: string;
    title?: string;
    description?: string;
    options?: string[];
  }
  interface Generation {
    kind: string;
    options: string[];
    target: string;
    at: string;
  }
  interface Video {
    id: string;
    ideaId: string;
    title: string;
    angle: string;
    domain: string;
    goal: string;
    approach: string;
    hook: string;
    format: string;
    purpose?: string;
    hookStyle?: string;
    filmingStyle?: string;
    contentFormat?: string;
    consult?: ConsultMessage[];
    optionStyles?: string[];
    shotNotes?: string[];
    platforms: string[];
    beats: Beat[];
    captions: Record<string, string>;
    cover: string;
    frame: string;
    shortsTitle: string;
    footage: string;
    cut: string;
    subtitles: boolean;
    slot: string;
    posted: string;
    filmBy: string;
    editBy: string;
    notes: string;
    history: Generation[];
    assignee?: string;
    analogy?: string;
    analogyId?: string;
    analogyApplication?: string;
    audience?: string;
    takeaway?: string;
    review?: CheckReport;
    blocked?: string;
    steer?: string;
    options?: string[];
    generation?: number;
    markFilmed?: boolean;
    markEdited?: boolean;
    delivery?: Record<string, Delivery>;
    coverOptions?: string[];
    archived?: boolean;
    _audit?: Audit;
  }
  interface WorkspaceState {
    bank: Idea[];
    analogies: Idea[];
    videos: Video[];
    concepts: Idea[];
    discarded: string[];
    round: number;
    weights: number[];
    goal: string;
    seed: string;
    steer: string;
    shots?: string[];
    prefs?: Prefs;
  }
  interface SeedFactory {
    idea: (title: string, domain?: string, source?: string) => Idea;
    concepts: (s: WorkspaceState) => void;
    video: (item: Idea, goal?: string) => Video;
    beats: (approach: string, hook?: string) => Beat[];
  }
  type WireRecord = Record<string, unknown>;
  type WorkspaceRecords = Record<string, WireRecord>;
  interface RecordChange {
    id: string;
    before?: WireRecord;
    after?: WireRecord;
  }
  interface CloudSession {
    user: Pick<User, "uid" | "email">;
    initial: WorkspaceRecords;
    listen: (
      next: (entries: WorkspaceRecords) => void,
      fail: (error: unknown) => void,
    ) => () => void;
    logout: () => Promise<void>;
    invite: (email: string) => Promise<{ emailSent: boolean; error?: unknown }>;
    write: (changes: RecordChange[]) => Promise<WorkspaceRecords>;
    assist?: (kind: string, input: unknown) => Promise<unknown>;
  }
  interface IdeaDraft {
    id?: string;
    title?: string;
    ideaType: IdeaType;
    description?: JSONContent;
    legacyText?: string;
    notes?: string;
  }
  interface SavedIdeaDraft extends IdeaDraft {
    title: string;
    description: JSONContent;
    descriptionText: string;
  }
  interface Notice {
    text: string;
    kind: NoticeKind;
    canUndo: boolean;
  }
  interface UIState {
    filter: string;
    bank: string;
    list: boolean;
    week: number;
    person: string;
    domain: string;
    platform: string;
    type: string;
    owner: string;
    q: string;
    sample: boolean;
    newTitle: string;
    pack?: string;
    about: string;
    directions: Direction[];
    directionSource?: AssistSource;
    busy: string;
    view: "Board" | "Calendar" | "List";
    showAll: boolean;
    purpose: string;
    learn: string;
    skipPick: number;
    consultLog: Record<string, ConsultMessage[]>;
    consultInput: string;
    consultOpen: boolean;
    ruleAsk?: { text: string; from: string };
    // Last known state of the Claude connection, from a free "ping" or the last call.
    aiCheck: { state: "unknown" | "checking" | "ready" | "error"; reason?: string; at?: string };
    // A Claude request that failed; nothing was changed. Offers retry or the built-in rules.
    aiFailed?: { act: string; id: string; reason: string };
  }
  type AppState = ReturnType<typeof hooklineStore.read>;
  interface PageProps {
    state: AppState;
  }
  interface VideoProps extends PageProps {
    v: Video;
  }
  interface Window {
    HooklineStore: typeof hooklineStore;
  }
}
