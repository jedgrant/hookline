import React, { useState } from "react";
import {
  Header,
  Section,
  Field,
  Choice,
  Tag,
  Empty,
  Action,
  LinkButton,
  OverflowMenu,
  AiLabel,
  store,
} from "./components/shared";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Textarea } from "./components/ui/textarea";
import { Alert, AlertDescription } from "./components/ui/alert";
import { AiStatus } from "./components/ai-status";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableCaption,
} from "./components/ui/table";
import {
  Plus,
  ArrowRight,
  CalendarDays,
  Columns3,
  List,
  Users,
  User,
  CheckCircle2,
  Check,
  Bookmark,
  AlertCircle,
  LogIn,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
const goals = ["Saves", "Shares", "Comments", "Follows"];
// Three short bars: Plan, Make, Post. Filled = done, tinted = current.
function Progress({ v }: { v: Video }) {
  const order = ["Plan", "Make", "Post", "Posted"];
  const at = order.indexOf(store().model.phase(v));
  return (
    <span className="flex gap-1 shrink-0" aria-label={"Step: " + order[Math.min(at, 2)]}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={
            "h-1.5 w-6 rounded-full " +
            (i < at ? "bg-primary" : i === at ? "bg-primary/40" : "bg-border")
          }
        />
      ))}
    </span>
  );
}
function Busy({ act, children }: { act: string; children: React.ReactNode }) {
  return store().read().UI.busy === act ? (
    <>
      <Loader2 className="animate-spin" />
      Claude is writing… (10–30 seconds)
    </>
  ) : (
    <>{children}</>
  );
}
export function Home({ state }: PageProps) {
  const { s, UI } = state,
    { helpers: h, model: M, assist: A } = store();
  const active = s.videos
    .filter(
      (v) =>
        !v.archived &&
        M.phase(v) !== "Posted" &&
        (UI.person === "Team" || (v.assignee || "You") === h.editingAs()),
    )
    .sort((a, b) => h.priority(a).localeCompare(h.priority(b)));
  const pick = UI.sample ? A.pick(s, UI.skipPick) : null;
  const week = h.days(0);
  const scheduled = s.videos
    .filter((v) => !v.archived)
    .flatMap((v) =>
      v.platforms
        .map((p) => ({ v, slot: h.schedule(v, p).slot || "" }))
        .filter((x) => x.slot),
    );
  const byDay = week.map((d) => ({
    d,
    items: [
      ...new Map(
        scheduled
          .filter((x) => x.slot.startsWith(h.dayKey(d)))
          .map((x) => [x.v.id, x.v]),
      ).values(),
    ],
  }));
  const ideas = s.bank
    .filter((c) => !c.archived && !s.videos.some((v) => v.ideaId === c.id))
    .slice(0, 3);
  const today = new Date().toLocaleDateString("en", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  return (
    <>
      <Header eyebrow={today} title="What should you make next?">
        <Action act="person" icon={UI.person === "Team" ? Users : User}>
          {UI.person === "Team" ? "Whole team" : "Assigned to me"}
        </Action>
      </Header>
      <div className="two-columns">
        <div className="stack">
          {pick ? (
            <section className="ai-panel" aria-labelledby="pick-title">
              <AiLabel>My pick for today</AiLabel>
              <div className="space-y-1">
                <h2 id="pick-title" className="text-xl font-semibold">
                  {pick.title}
                </h2>
                <p className="text-foreground/80 leading-snug">{pick.reason}</p>
              </div>
              <div className="row">
                {pick.tags.map((t) => (
                  <Tag key={t}>{t}</Tag>
                ))}
              </div>
              <div className="row">
                <Action act="develop" id={pick.id} variant="default" icon={ArrowRight}>
                  Make this video
                </Action>
                <Action act="skipPick">Show another</Action>
                <LinkButton to="New" variant="ghost">
                  Something else
                </LinkButton>
              </div>
            </section>
          ) : (
            <Section
              title="Start something new"
              description="Describe an idea and get a few ways to make it, or start from your ideas."
            >
              <div className="row">
                <LinkButton to="New" primary icon={Plus}>
                  New video
                </LinkButton>
                <LinkButton to="Ideas">Browse ideas</LinkButton>
              </div>
            </Section>
          )}
          <Section title="Keep going">
            <div className="-my-2">
              {active.map((v) => {
                const next = M.nextStep(v);
                return (
                  <a
                    key={v.id}
                    href={"#" + h.openVideo(v, next.step)}
                    className="flex items-center gap-3 border-b last:border-0 py-2.5 hover:bg-muted/50 -mx-2 px-2 rounded-md"
                  >
                    <div className="min-w-0 flex-1 space-y-0">
                      <h3 className="font-medium leading-snug">{h.titleOf(v)}</h3>
                      <p className="text-xs text-muted-foreground">
                        Next: <span className="text-foreground font-medium">{next.label}</span>
                        {v.blocked ? " · Blocked: " + v.blocked : ""}
                        {UI.person === "Team" ? " · " + (v.assignee || "You") : ""}
                      </p>
                    </div>
                    <Progress v={v} />
                    <span className="hidden sm:inline-flex text-xs font-medium text-primary items-center gap-1">
                      Continue <ArrowRight className="size-3.5" />
                    </span>
                  </a>
                );
              })}
            </div>
            {!active.length && <Empty>Nothing in progress. Start a video above.</Empty>}
          </Section>
        </div>
        <div className="stack">
          <Section title="This week">
            <div className="flex flex-col gap-1.5">
              {byDay.map(({ d, items }) => (
                <div key={h.dayKey(d)} className="flex items-center gap-3">
                  <span
                    className={
                      "w-14 shrink-0 text-xs " +
                      (h.dayKey(d) === h.dayKey(new Date())
                        ? "font-semibold text-primary"
                        : "text-muted-foreground")
                    }
                  >
                    {d.toLocaleDateString("en", { weekday: "short", day: "numeric" })}
                  </span>
                  {items.length ? (
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      {items.map((v) => (
                        <a
                          key={v.id}
                          href={"#" + h.openVideo(v, "Post")}
                          className="block truncate rounded-md bg-accent px-2 py-1 text-xs font-medium text-primary"
                        >
                          {h.titleOf(v)}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              ))}
            </div>
            <LinkButton to="Videos" icon={CalendarDays}>
              Calendar
            </LinkButton>
          </Section>
          <Section title="From your ideas">
            {ideas.map((c) => (
              <div className="list-row py-2" key={c.id}>
                <span className="min-w-0">{c.title}</span>
                <Action act="develop" id={c.id}>
                  Make
                </Action>
              </div>
            ))}
            {!ideas.length && <Empty>No unused ideas yet.</Empty>}
            <QuickCapture />
          </Section>
        </div>
      </div>
    </>
  );
}
function QuickCapture() {
  const UI = store().read().UI;
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        store().dispatch("quickIdea");
      }}
    >
      <Label htmlFor="quick-idea" className="sr-only">
        Quick capture
      </Label>
      <Input
        id="quick-idea"
        placeholder="Jot an idea and press Enter"
        value={UI.newTitle}
        onChange={(e) => store().setField("ui.newTitle", e.target.value)}
      />
      <Button type="submit" variant="outline" size="sm" className="h-9">
        Add
      </Button>
    </form>
  );
}
// One new version of this concept at a time, steered by an optional note. It's
// added to the set under this concept. A note that reads like a standing rule
// ("never…", "always…") is offered as a style rule, after asking.
function MoreLikeThis({ index }: { index: number }) {
  const [steer, setSteer] = useState("");
  const busy = store().read().UI.busy;
  return (
    <form
      className="flex flex-wrap gap-2 items-center border-t pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        store().dispatch(store().helpers.aiBlocked() ? "iterateLocal" : "iterate", index + "|" + steer.trim());
        setSteer("");
      }}
    >
      <Label htmlFor={"steer-" + index} className="sr-only">
        What should the new version change?
      </Label>
      <Input
        id={"steer-" + index}
        value={steer}
        maxLength={200}
        onChange={(e) => setSteer(e.target.value)}
        placeholder="Change something: aim it at beginners, punchier hooks, make it a carousel…"
        className="flex-1 min-w-56"
      />
      <Button type="submit" size="sm" variant="outline" disabled={!!busy}>
        <Sparkles />
        {busy === "iterate" ? "Claude is writing…" : (steer.trim() ? "Make this version" : "Another version") + (store().helpers.aiBlocked() ? " (no AI)" : "")}
      </Button>
    </form>
  );
}
export function NewVideo({ state }: PageProps) {
  const { s, UI } = state,
    { helpers: h } = store();
  return (
    <>
      <Header eyebrow="Start a video" title="What's the video about?">
        {s.bank.some((c) => c.concept && !c.archived) && (
          <Button
            variant="outline"
            onClick={() => {
              store().dispatch("banktab", "Concepts");
              location.hash = "Ideas";
            }}
          >
            <Bookmark />
            Saved concepts ({s.bank.filter((c) => c.concept && !c.archived).length})
          </Button>
        )}
      </Header>
      <div className="stack max-w-4xl">
        <Section>
          <div className="space-y-2">
            <Label htmlFor="about">
              Say it however it comes out. A sentence or two is plenty.
            </Label>
            <Textarea
              id="about"
              rows={3}
              value={UI.about}
              placeholder="e.g. Outlining a novel is like a training plan. You don't run a marathon on day one."
              onChange={(e) => store().setField("ui.about", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Kind of video (optional). Leave it open to get three different kinds.</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind of video">
              {Object.entries(store().library.purposes).map(([name, p]) => (
                <Button
                  key={name}
                  size="sm"
                  title={p.leaves}
                  variant={UI.purpose === name ? "default" : "outline"}
                  aria-pressed={UI.purpose === name}
                  onClick={() => store().dispatch("purposeFilter", name)}
                >
                  {name}
                </Button>
              ))}
            </div>
          </div>
          <AiStatus state={state} />
          <div className="grid gap-3 sm:grid-cols-[200px_1fr] items-end">
            <Choice label="Goal" path="s.goal" value={s.goal} options={goals} />
            <div className="row sm:justify-end">
              {store().helpers.aiBlocked() ? (
                <Action act="directionsLocal" variant="outline" disabled={!!UI.busy}>
                  Use built-in templates (no AI)
                </Action>
              ) : (
                <Action act="directions" variant="default" icon={Sparkles} disabled={!!UI.busy}>
                  <Busy act="directions">{UI.directions.length ? "Give me 3 new concepts with Claude" : "Give me 3 concepts with Claude"}</Busy>
                </Action>
              )}
              <LinkButton to="Ideas">Pick from my ideas</LinkButton>
              <Action act="startBlank" variant="ghost" icon={Plus}>
                Start blank
              </Action>
            </div>
          </div>
        </Section>
        {UI.directions.length > 0 && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
              <h2 className="text-lg font-semibold">
                {UI.directions.length === 3 ? "3 concepts to choose from" : UI.directions.length + " concepts and versions"}
              </h2>
              <p className="text-xs text-muted-foreground">
                <span
                  className={
                    "mr-1 rounded-full px-2 py-0.5 font-semibold " +
                    (UI.directionSource === "Claude" ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-900")
                  }
                >
                  {UI.directionSource === "Claude" ? "Written by Claude" : "Built-in templates, not AI"}
                </span>
                pick a hook, ask for new versions of any concept, then start
              </p>
            </div>
            {UI.directions.map((d, i) => {
              const L = store().library;
              const hooks = d.hooks?.length ? d.hooks : [{ style: d.hookStyle || "", text: d.hook }];
              const pick = d.pick || 0;
              const unit = L.formats[d.format || ""]?.unit || "beat";
              return (
                <Section key={d.approach + i} className={d.recommended ? "border-primary border-2" : ""}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold text-primary">
                        {d.variantOf ? "Variation of “" + d.variantOf + "”" : "Concept " + (i + 1)}
                        {d.recommended ? " · Recommended" : ""}
                        {d.steer ? <span className="font-normal text-muted-foreground"> · “{d.steer}”</span> : null}
                      </p>
                      <h3 className="text-lg font-semibold leading-snug">{d.title}</h3>
                      {d.angle && <p className="leading-snug">{d.angle}</p>}
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-sm">
                    {[
                      ["Format", d.format || "Short video"],
                      ["Kind", d.purpose || ""],
                      ["Structure", d.approach],
                      ["Filming", L.formats[d.format || ""]?.needsShots === false ? "Not needed" : d.filmingStyle || ""],
                    ].map(([k, val]) => (
                      <div key={k}>
                        <dt className="text-xs text-muted-foreground">{k}</dt>
                        <dd className="font-medium">{val || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">3 ways to open</h4>
                      <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={"Hooks for concept " + (i + 1)}>
                        {hooks.map((x, j) => (
                          <button
                            key={j}
                            type="button"
                            role="radio"
                            aria-checked={pick === j}
                            onClick={() => store().dispatch("conceptHook", i + "|" + j)}
                            className={
                              "text-left rounded-lg border p-2.5 transition-colors " +
                              (pick === j ? "border-primary bg-primary/5" : "hover:border-primary/40")
                            }
                          >
                            {x.style && <span className="block text-xs font-medium text-primary">{x.style}</span>}
                            <span className="block leading-snug">“{x.text}”</span>
                            {x.cover && x.cover !== x.text && (
                              <span className="block text-xs text-muted-foreground mt-0.5">
                                Cover text: <span className="font-semibold text-foreground">{x.cover}</span>
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        The {unit === "slide" ? "slides" : unit === "paragraph" ? "post" : unit === "section" ? "sections" : "script"}, {d.approach.toLowerCase()} structure
                      </h4>
                      <ol className="space-y-1.5 text-sm">
                        {(d.outline?.length ? d.outline : d.beats.map((label) => ({ label, line: "" }))).map((o, n) => (
                          <li key={n} className="leading-snug">
                            <span className="font-medium">
                              {n + 1}. {o.label}
                            </span>
                            <span className="text-muted-foreground block">
                              {n === 0 ? hooks[pick]?.text : o.line || "You'll write this in Make."}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                  {d.why && <p className="muted leading-snug">Why this works: {d.why}</p>}
                  {d.ruleBreak && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-snug">
                      <span className="font-semibold">Breaks one of your rules on purpose:</span> {d.ruleBreak}
                    </p>
                  )}
                  <div className="row">
                    <Action act="useDirection" id={i} variant={d.recommended ? "default" : "outline"} icon={ArrowRight}>
                      Start with this concept
                    </Action>
                    <Action act="saveConcept" id={i} variant={d.savedId ? "secondary" : "outline"} icon={d.savedId ? Check : Bookmark}>
                      {d.savedId ? "Saved to Ideas" : "Save for later"}
                    </Action>
                    <Action act="passDirection" id={i} variant="ghost">
                      Not for me
                    </Action>
                  </div>
                  <MoreLikeThis index={i} />
                </Section>
              );
            })}
            <p className="text-sm text-muted-foreground">
              Not quite right? Add more detail above and ask again, or start blank and choose everything yourself.
            </p>
          </>
        )}
        {!UI.sample && (
          <p className="text-sm text-muted-foreground">
            Suggestions are off. Start blank to plan everything yourself, or turn
            suggestions on from the sidebar.
          </p>
        )}
        {(() => {
          const recent = s.videos.filter((v) => !v.archived).slice(0, 3);
          return recent.length ? (
            <p className="text-xs text-muted-foreground">
              Recently started:{" "}
              {recent.map((v, i) => (
                <React.Fragment key={v.id}>
                  {i > 0 && ", "}
                  <a className="text-primary" href={"#" + h.openVideo(v)}>
                    {h.titleOf(v)}
                  </a>
                </React.Fragment>
              ))}
            </p>
          ) : null;
        })()}
      </div>
    </>
  );
}
export function Bank({ state }: PageProps) {
  const { s, UI } = state,
    { helpers: h, assist: A } = store();
  const ideas = [...s.bank, ...s.analogies].filter(
    (c) =>
      !c.archived &&
      (UI.bank === "All types" ||
        (UI.bank === "Concepts" ? !!c.concept :
        UI.bank === "Ready to make"
          ? A.ideaReady(c) && h.ideaType(c) !== "Analogy"
          : UI.bank === "Needs an angle"
            ? !A.ideaReady(c)
            : h.ideaType(c) === UI.bank)) &&
      (c.title + " " + h.ideaDescription(c))
        .toLowerCase()
        .includes(UI.filter.toLowerCase()),
  );
  return (
    <>
      <Header eyebrow="Collect now. Make when you're ready." title="Ideas">
        <Action act="capture">Add with details</Action>
      </Header>
      <div className="stack">
        <Section>
          <QuickCapture />
        </Section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="row" role="group" aria-label="Filter ideas">
            {["All types", "Concepts", "Ready to make", "Needs an angle", "Idea", "Analogy", "Series"].map(
              (f) => (
                <Button
                  key={f}
                  size="sm"
                  variant={UI.bank === f ? "default" : "outline"}
                  aria-pressed={UI.bank === f}
                  onClick={() => store().dispatch("banktab", f)}
                >
                  {f === "All types" ? "All" : f}
                </Button>
              ),
            )}
          </div>
          <div className="w-full sm:w-64">
            <Label htmlFor="idea-search" className="sr-only">
              Search ideas
            </Label>
            <Input
              id="idea-search"
              placeholder="Search ideas"
              value={UI.filter}
              onChange={(e) => store().setField("ui.filter", e.target.value)}
            />
          </div>
        </div>
        <div className="cards">
          {ideas.map((c) => {
            const linked = s.videos.find((v) => v.ideaId === c.id && !v.archived);
            const ready = A.ideaReady(c);
            const type = h.ideaType(c);
            return (
              <Section
                key={c.id}
                className="py-3 [&>[data-slot=card-content]]:px-3 [&>[data-slot=card-content]]:space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-xs font-semibold " +
                      (ready
                        ? "bg-emerald-50 text-[var(--good)]"
                        : "bg-amber-50 text-[var(--warn)]")
                    }
                  >
                    {ready ? "Ready to make" : "Needs an angle"}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{type}</span>
                    <OverflowMenu
                      label={"Actions for " + c.title}
                      items={[
                        { label: "Edit idea", act: "editIdea", id: c.id },
                        { label: "Archive idea", act: "archiveIdea", id: c.id },
                      ]}
                    />
                  </div>
                </div>
                <div className="space-y-0">
                  <h2 className="text-base font-semibold leading-snug break-words">
                    {c.title}
                  </h2>
                  <div className="rich-content prose-preview leading-snug">
                    {c.description ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: h.richDescription(c.description),
                        }}
                      />
                    ) : (
                      <p>{h.ideaDescription(c) || "No description yet."}</p>
                    )}
                  </div>
                </div>
                {c.concept && (
                  <div className="rounded-lg border bg-muted/40 p-2.5 text-sm space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {[c.concept.format, c.concept.purpose, c.concept.approach].filter(Boolean).join(" · ")}
                    </p>
                    <p className="leading-snug">“{c.concept.hooks?.[c.concept.pick || 0]?.text || c.concept.hook}”</p>
                    <details>
                      <summary className="cursor-pointer text-xs text-primary">
                        {(c.concept.hooks?.length || 1) + " hooks · " + (c.concept.outline?.length || c.concept.beats.length) + " beats"}
                      </summary>
                      <ul className="mt-1 space-y-0.5 text-muted-foreground">
                        {c.concept.hooks?.map((x, j) => <li key={"h" + j}>Hook: {x.text}{x.cover ? " (cover: " + x.cover + ")" : ""}</li>)}
                        {c.concept.outline?.map((o, j) => <li key={"o" + j}>{j + 1}. {o.label}: {o.line}</li>)}
                      </ul>
                    </details>
                  </div>
                )}
                {!ready && UI.sample && !c.concept && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-primary">Suggest angles</summary>
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                      {A.angles(c).map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="row">
                  {linked ? (
                    <LinkButton to={h.openVideo(linked)} icon={ArrowRight}>
                      Open video
                    </LinkButton>
                  ) : type === "Analogy" ? (
                    <Action act="editIdea" id={c.id}>
                      Edit analogy
                    </Action>
                  ) : (
                    <Action act="develop" id={c.id} variant="default">
                      {c.concept ? "Start from this concept" : "Make this"}
                    </Action>
                  )}
                </div>
              </Section>
            );
          })}
        </div>
        {!ideas.length && (
          <Section>
            <Empty>No ideas match. Add an idea or change your filters.</Empty>
          </Section>
        )}
      </div>
    </>
  );
}
const columns: { phase: Phase; title: string }[] = [
  { phase: "Plan", title: "Plan" },
  { phase: "Make", title: "Make" },
  { phase: "Post", title: "Post" },
  { phase: "Posted", title: "Posted" },
];
export function Videos({ state }: PageProps) {
  const { s, UI } = state,
    { model: M, helpers: h } = store();
  const videos = s.videos.filter(
    (v) =>
      !v.archived &&
      (UI.domain === "All" || v.domain === UI.domain) &&
      (UI.platform === "All" || v.platforms.includes(UI.platform)) &&
      (UI.type === "All" || v.approach === UI.type) &&
      (!UI.owner ||
        (v.assignee || "You").toLowerCase().includes(UI.owner.toLowerCase())),
  );
  const filtered =
    UI.domain !== "All" || UI.platform !== "All" || UI.type !== "All" || !!UI.owner;
  return (
    <>
      <Header eyebrow="Every video, with the one thing it needs next" title="Videos">
        <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="View">
          {(
            [
              ["Board", Columns3],
              ["Calendar", CalendarDays],
              ["List", List],
            ] as const
          ).map(([view, Icon]) => (
            <Button
              key={view}
              size="sm"
              variant={UI.view === view ? "outline" : "ghost"}
              aria-pressed={UI.view === view}
              onClick={() => store().dispatch("setView", view)}
            >
              <Icon />
              {view}
            </Button>
          ))}
        </div>
        <LinkButton to="New" primary icon={Plus}>
          New video
        </LinkButton>
      </Header>
      <details className="mb-4" open={filtered}>
        <summary className="cursor-pointer text-sm font-medium">
          Filter{filtered ? " (on)" : ""}
        </summary>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-3">
          <Choice label="Domain" path="ui.domain" value={UI.domain} options={["All", ...M.domains]} />
          <Choice
            label="Platform"
            path="ui.platform"
            value={UI.platform}
            options={["All", ...M.platforms]}
          />
          <Choice
            label="Approach"
            path="ui.type"
            value={UI.type}
            options={["All", ...Object.keys(store().config.approaches)]}
          />
          <Field label="Assignee" path="ui.owner" value={UI.owner} />
        </div>
      </details>
      {UI.view === "Calendar" ? (
        <CalendarView state={state} />
      ) : UI.view === "List" ? (
        <Section>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Video</TableHead>
                <TableHead>Next step</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Assignee</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {videos.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    <a className="font-medium hover:text-primary" href={"#" + h.openVideo(v)}>
                      {h.titleOf(v)}
                    </a>
                  </TableCell>
                  <TableCell>{M.nextStep(v).label}</TableCell>
                  <TableCell className="text-muted-foreground">{M.stage(v)}</TableCell>
                  <TableCell className="text-muted-foreground">{v.assignee || "You"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 items-start">
          {columns.map((col) => {
            const list = videos.filter((v) => M.phase(v) === col.phase);
            return (
              <section key={col.phase} className="rounded-xl bg-muted/70 p-2.5 flex flex-col gap-2">
                <div className="flex justify-between items-center px-1">
                  <h2 className="text-sm font-semibold">{col.title}</h2>
                  <span className="text-xs text-muted-foreground">{list.length}</span>
                </div>
                {list.map((v) => {
                  const next = M.nextStep(v);
                  const due = v.filmBy && col.phase !== "Posted" ? v.filmBy : "";
                  return (
                    <a
                      key={v.id}
                      href={"#" + h.openVideo(v, next.step)}
                      className="rounded-lg border bg-card p-3 hover:border-primary/50 transition-colors space-y-1"
                    >
                      <h3 className="font-medium leading-snug">{h.titleOf(v)}</h3>
                      {col.phase !== "Posted" && (
                        <p className="text-xs font-medium text-primary">→ {next.label}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {M.stage(v)} · {v.assignee || "You"}
                        {due ? " · film by " + due : ""}
                      </p>
                      {v.blocked && <Tag>Blocked: {v.blocked}</Tag>}
                    </a>
                  );
                })}
                {!list.length && (
                  <p className="px-1 py-3 text-xs text-muted-foreground">
                    {col.phase === "Posted"
                      ? "Posted videos land here."
                      : "Nothing here."}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
function CalendarView({ state }: PageProps) {
  const { s, UI } = state,
    { model: M, helpers: h } = store(),
    week = h.days(),
    videos = s.videos.filter((v) => !v.archived);
  return (
    <div className="stack">
      <div className="row">
        <Action act="week" id="-1" icon={ChevronLeft} iconOnly>
          Previous week
        </Action>
        <Action act="week" id="0">
          This week
        </Action>
        <Action act="week" id="1" icon={ChevronRight} iconOnly>
          Next week
        </Action>
        {UI.week !== 0 && (
          <span className="text-xs text-muted-foreground">
            Week of {week[0].toLocaleDateString()}
          </span>
        )}
      </div>
      <Section>
        <div className="overflow-x-auto">
          <Table className="min-w-[850px]">
            <TableCaption>Week of {week[0].toLocaleDateString()}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Platform</TableHead>
                {week.map((d) => (
                  <TableHead key={h.dayKey(d)}>
                    {d.toLocaleDateString("en", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {M.platforms.map((p) => (
                <TableRow key={p}>
                  <TableHead>{p}</TableHead>
                  {week.map((d) => (
                    <TableCell
                      key={h.dayKey(d)}
                      className="align-top h-20 max-w-40"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        store().scheduleVideo(
                          e.dataTransfer.getData("text/plain"),
                          p,
                          h.dayKey(d) + "T12:00",
                        );
                      }}
                    >
                      {videos
                        .filter(
                          (v) =>
                            v.platforms.includes(p) &&
                            h.schedule(v, p).slot?.startsWith(h.dayKey(d)),
                        )
                        .map((v) => (
                          <a
                            className="block rounded-md bg-accent p-2 text-xs mb-2"
                            key={v.id}
                            href={"#" + h.openVideo(v, "Post")}
                          >
                            {v.title}
                            {M.stages.indexOf(M.stage(v)) < 5 && (
                              <span className="block text-destructive mt-1">At risk</span>
                            )}
                          </a>
                        ))}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>
      <Section title="Ready, not scheduled">
        {videos
          .filter((v) => M.stage(v) === "Ready to post")
          .map((v) => (
            <div
              key={v.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", v.id)}
            >
              <LinkButton to={h.openVideo(v, "Post")}>{v.title}</LinkButton>
              <p className="muted mt-2">
                Drag to a platform and day, or open Post to pick a time.
              </p>
            </div>
          ))}
        {!videos.some((v) => M.stage(v) === "Ready to post") && (
          <Empty>No finished packages waiting for a date.</Empty>
        )}
      </Section>
    </div>
  );
}
export function Search({ state }: PageProps) {
  const { s, UI } = state,
    h = store().helpers;
  const results: {
    id: string;
    title: string;
    type: string;
    action?: React.ReactNode;
  }[] = [
    ...s.videos
      .filter((v) => !v.archived)
      .map((v) => ({
        id: v.id,
        title: v.title,
        type: "Video",
        action: <LinkButton to={h.openVideo(v)}>Open</LinkButton>,
      })),
    ...[...s.bank, ...s.analogies]
      .filter((c) => !c.archived)
      .map((c) => ({
        id: c.id,
        title: c.title,
        type: h.ideaType(c),
        action: (
          <Action act="editIdea" id={c.id}>
            Edit
          </Action>
        ),
      })),
    ...[...store().config.shots, ...(s.shots || [])].map((title) => ({
      id: title,
      title,
      type: "Shot",
    })),
  ].filter((c) => c.title.toLowerCase().includes(UI.q.toLowerCase()));
  return (
    <>
      <Header eyebrow="Find something in your workspace" title="Search" />
      <Field
        label="Search videos, ideas, analogies and shots"
        path="ui.q"
        value={UI.q}
        placeholder="Start typing…"
      />
      {UI.q.trim() && (
        <div className="mt-5">
          <Section title="Matches">
            {results.map((c) => (
              <div className="list-row" key={c.type + c.id}>
                <div className="row">
                  <Tag>{c.type}</Tag>
                  <span>{c.title}</span>
                </div>
                {c.action}
              </div>
            ))}
            {!results.length && <Empty>No matches.</Empty>}
          </Section>
        </div>
      )}
    </>
  );
}
function Feedback({ state }: PageProps) {
  return state.sharedMessage &&
    state.sharedScope === (state.route[0] || "Account") ? (
    <Alert
      variant={state.sharedKind === "error" ? "destructive" : "default"}
      role={state.sharedKind === "error" ? "alert" : "status"}
    >
      {state.sharedKind === "error" ? <AlertCircle /> : <CheckCircle2 />}
      <AlertDescription>{state.sharedMessage}</AlertDescription>
    </Alert>
  ) : null;
}
function Email({ state }: PageProps) {
  const [email, setEmail] = useState(
    state.emailDraft || localStorage.getItem("hookline.link-email") || "",
  );
  return (
    <div className="space-y-2">
      <Label htmlFor="workspace-email">Email address</Label>
      <Input
        id="workspace-email"
        type="email"
        autoComplete="email"
        value={email}
        disabled={state.emailBusy}
        onChange={(e) => {
          setEmail(e.target.value);
          store().setEmail(e.target.value);
        }}
      />
    </div>
  );
}
export function Account({ state }: PageProps) {
  const hasLink = location.search.includes("mode=signIn");
  return (
    <>
      <Header
        eyebrow="Your workspace identity"
        title={state.cloud ? "Account" : "Sign in"}
      />
      <div className="max-w-xl stack">
        {state.cloud ? (
          <>
            <Section title="Signed in">
              <div className="copy-group">
                <p className="font-medium break-all">
                  {state.cloud.user.email}
                </p>
                <p className="muted">
                  You are using the shared {store().config.name} workspace.
                </p>
              </div>
              <Action act="logout" disabled={state.accountBusy}>
                {state.accountBusy ? "Signing out…" : "Sign out"}
              </Action>
              <Feedback state={state} />
            </Section>
            <Section
              title="Workspace access"
              description="Invite teammates from the Team page."
            >
              <LinkButton to="Team" icon={Users}>
                Manage invitations
              </LinkButton>
            </Section>
          </>
        ) : (
          <Section
            title={hasLink ? "Finish signing in" : "Connect to your workspace"}
            description="Use an invited email address to access the shared workspace."
          >
            <Email state={state} />
            {hasLink ? (
              <Action act="finishLink" variant="default">
                Finish email sign-in
              </Action>
            ) : (
              <>
                <div className="row">
                  <Action act="google" disabled={state.emailBusy} icon={LogIn}>
                    Continue with Google
                  </Action>
                  <Action act="emailLink" disabled={state.emailBusy}>
                    {state.emailBusy
                      ? "Sending link…"
                      : "Email me a sign-in link"}
                  </Action>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workspace-password">Password</Label>
                  <Input
                    id="workspace-password"
                    type="password"
                    autoComplete="current-password"
                  />
                </div>
                <Action
                  act="password"
                  variant="default"
                  disabled={state.emailBusy}
                  icon={LogIn}
                >
                  Sign in with password
                </Action>
              </>
            )}
            <Feedback state={state} />
          </Section>
        )}
        <Taste state={state} />
      </div>
    </>
  );
}
export function Team({ state }: PageProps) {
  return (
    <>
      <Header eyebrow={store().config.name} title="Team" />
      <div className="max-w-xl">
        <Section
          title={
            state.cloud ? "Invite a teammate" : "Sign in to invite teammates"
          }
          description={
            state.cloud
              ? "They will receive a sign-in link and be able to edit this workspace."
              : undefined
          }
        >
          {state.cloud ? (
            <>
              <Email state={state} />
              <Action act="invite" variant="default" disabled={state.emailBusy}>
                {state.emailBusy ? "Sending invitation…" : "Send invitation"}
              </Action>
              <Feedback state={state} />
            </>
          ) : (
            <LinkButton to="Account">Go to sign in</LinkButton>
          )}
        </Section>
      </div>
    </>
  );
}

// Edited as free text, saved as a list when the field loses focus (so new lines aren't dropped mid-typing).
function RulesField({ rules }: { rules: string[] }) {
  const [text, setText] = useState(rules.join("\n"));
  const saved = rules.join("\n");
  const [last, setLast] = useState(saved);
  if (saved !== last) {
    setLast(saved);
    setText(saved);
  }
  return (
    <div className="space-y-2">
      <Label htmlFor="style-rules">Your style rules</Label>
      <Textarea
        id="style-rules"
        rows={Math.max(3, rules.length + 1)}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => store().setField("prefs.rules", text)}
        placeholder="One rule per line, e.g. Every hook names the topic. No questions as hooks."
      />
    </div>
  );
}
// What Hookline has learned. Visible and editable, so a person stays in control.
function Taste({ state }: PageProps) {
  const p = state.s.prefs;
  const summary = store().assist.prefsSummary({ ...(p || store().assist.emptyPrefs()), rules: [] }, 2000);
  return (
    <Section
      title="What Hookline has learned"
      description="Your choices nudge which approaches, hook styles and shots come first. Claude gets this short summary too."
    >
      <RulesField rules={p?.rules || []} />
      <p className="text-xs text-muted-foreground -mt-2">
        Claude follows these on every suggestion, and only breaks one when it's confident that helps your growth, and it tells you when it does. When your feedback sounds like a rule, Hookline asks before adding it here. Up to 12.
      </p>
      <p className="whitespace-pre-line text-sm text-muted-foreground">
        {summary || "Nothing yet. Pick a few directions, hooks and shots and this fills in."}
      </p>
      <Field
        label="I like"
        path="prefs.likes"
        value={p?.likes || ""}
        type="area"
        placeholder="One per line, e.g. short punchy hooks, personal stories, calm pacing"
      />
      <Field
        label="Avoid"
        path="prefs.dislikes"
        value={p?.dislikes || ""}
        type="area"
        placeholder="One per line, e.g. clickbait, skits, the word hack"
      />
      <Action act="resetPrefs" variant="ghost">
        Reset what it learned
      </Action>
    </Section>
  );
}
