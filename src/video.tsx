import { CircleHelp } from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "./components/ui/tooltip";
import React, { useState } from "react";
import { Button } from "./components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "./components/ui/select";
import { Label } from "./components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./components/ui/dialog";
import {
  Header,
  Section,
  Field,
  Choice,
  Tag,
  Empty,
  Action,
  LinkButton,
  Audit,
  OverflowMenu,
  store,
} from "./components/shared";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Check, CheckCircle2, Circle, FileText } from "lucide-react";
function Plan({ v, state }: VideoProps) {
  const { model: M, helpers: h, config } = store();
  const [guide, setGuide] = useState<string | null>(null);
  const options = v.options || h.hooks(v);
  const analogies = [...state.s.bank, ...state.s.analogies].filter(
    (item) => h.ideaType(item) === "Analogy" && !item.archived,
  );
  const linked = [...state.s.bank, ...state.s.analogies].find(
    (item) => item.id === v.analogyId,
  );
  const selected = config.approaches[v.approach];
  const detail = guide ? config.approaches[guide] : null;
  return (
    <div className="stack">
      <Section
        title="1 · Shape the idea"
        description="Decide what you want to say and why it matters before choosing how to tell it."
      >
        <Field
          label="Working title"
          path="v.title"
          value={v.title}
          placeholder="A specific promise or subject"
        />
        <div className="field-grid">
          <Field
            label="Audience"
            path="v.audience"
            value={v.audience}
            placeholder="Who is this for, and what are they struggling with?"
            type="area"
          />
          <Field
            label="Angle"
            path="v.angle"
            value={v.angle}
            placeholder="What is your specific perspective on this topic?"
            type="area"
          />
        </div>
        <Field
          label="Viewer takeaway"
          path="v.takeaway"
          value={v.takeaway}
          placeholder="What should someone understand, feel, or be able to do afterward?"
          type="area"
        />
        <div className="field-grid">
          <Choice
            label="Domain"
            path="v.domain"
            value={v.domain}
            options={M.domains}
          />
          <Choice
            label="Goal"
            path="v.goal"
            value={v.goal}
            options={["Saves", "Shares", "Comments", "Follows"]}
          />
        </div>
      </Section>
      <div className="two-columns">
        <div className="stack">
          <Section
            title="2 · Choose an approach"
            className="gap-3 [&>[data-slot=card-header]]:gap-0"
            description="Choose the storytelling structure that serves your idea. Explore each approach for guidance and an example."
          >
            <div className="flex flex-col gap-2">
              {Object.entries(config.approaches)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([name, item]) => (
                  <div
                    key={name}
                    className={
                      "relative rounded-lg border p-3 pr-20 transition-colors hover:border-primary/40 " +
                      (v.approach === name ? "border-primary bg-primary/5" : "")
                    }
                  >
                    <button
                      type="button"
                      aria-label={"Select " + name}
                      aria-pressed={v.approach === name}
                      className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2"
                      onClick={() => store().dispatch("approach", name)}
                    >
                      <span className="font-semibold block">{name}</span>
                      <span className="text-muted-foreground leading-snug block">
                        {item.description}
                      </span>
                    </button>
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      {v.approach === name && (
                        <Check
                          className="size-4 text-primary"
                          aria-label="Selected"
                        />
                      )}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setGuide(name)}
                            aria-label={"About " + name}
                          >
                            <CircleHelp />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>About {name}</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ))}
            </div>
            {v.approach && (
              <div className="copy-group">
                <h3 className="font-medium">Script outline · {v.approach}</h3>
                <p className="muted">
                  {(selected?.beats || M.structures[v.approach] || []).join(
                    " → ",
                  )}
                </p>
              </div>
            )}
          </Section>
          <Section
            title="3 · Write the hook"
            description="Write the opening line that earns attention and sets up the payoff promised by your idea."
          >
            <Field
              label="Your hook"
              path="v.hook"
              value={v.hook}
              type="area"
              placeholder="What will make the right viewer want to keep watching?"
            />
            {state.UI.sample && (
              <>
                <div className="space-y-3">
                  {options.map((t, i) => (
                    <div key={t + i} className="flex items-start gap-3">
                      <Action
                        act="hook"
                        id={i}
                        variant={v.hook === t ? "secondary" : "outline"}
                      >
                        {v.hook === t ? "Selected" : "Pick"}
                      </Action>
                      <p className="pt-1.5">{t}</p>
                    </div>
                  ))}
                </div>
                <Field
                  label="Steer suggestions"
                  path="v.steer"
                  value={v.steer}
                />
                <Action act="rehook">Regenerate unpicked</Action>
              </>
            )}
          </Section>
        </div>
        <div className="stack">
          <Section
            title="Linked analogy"
            description="Use a familiar comparison to explain the idea. The explanation stays connected to its Idea Bank record."
          >
            <div className="space-y-2">
              <Label htmlFor="linked-analogy">Analogy from Idea Bank</Label>
              <Select
                value={v.analogyId || "__none"}
                onValueChange={(id) =>
                  store().dispatch("linkAnalogy", id === "__none" ? "" : id)
                }
              >
                <SelectTrigger id="linked-analogy" className="w-full">
                  <SelectValue placeholder="Choose an analogy" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No analogy</SelectItem>
                  {v.analogyId &&
                    !analogies.some((a) => a.id === v.analogyId) && (
                      <SelectItem value={v.analogyId}>
                        {linked?.title || "Unavailable analogy"}
                      </SelectItem>
                    )}
                  {analogies.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {linked && (
              <div className="space-y-4 rounded-lg border p-4">
                <div className="copy-group">
                  <h3 className="font-semibold">{linked.title}</h3>
                  {linked.description ? (
                    <div
                      className="rich-content prose-preview"
                      dangerouslySetInnerHTML={{
                        __html: h.richDescription(linked.description),
                      }}
                    />
                  ) : (
                    <p className="muted">
                      {h.ideaDescription(linked) ||
                        "Add an explanation and examples to this analogy."}
                    </p>
                  )}
                </div>
                {linked.notes && (
                  <div className="copy-group">
                    <h4 className="font-medium">Notes</h4>
                    <p className="muted whitespace-pre-wrap">{linked.notes}</p>
                  </div>
                )}
                {linked.archived ? (
                  <p className="muted">
                    This analogy is archived. Choose another to replace it.
                  </p>
                ) : (
                  <Action act="editIdea" id={linked.id}>
                    Edit analogy
                  </Action>
                )}
              </div>
            )}
            {v.analogyId && !linked && (
              <p role="status" className="muted">
                The linked analogy is unavailable. Choose another or remove the
                link.
              </p>
            )}
            {v.analogy && (
              <div className="copy-group">
                <h3 className="font-medium">Earlier analogy note</h3>
                <p className="muted">{v.analogy}</p>
              </div>
            )}
            <Field
              label="How this analogy connects to this video"
              path="v.analogyApplication"
              value={v.analogyApplication}
              type="area"
              placeholder="Map the comparison to your point. Where does it stop being useful?"
            />
            <LinkButton to="Ideabank">Manage ideas and analogies</LinkButton>
          </Section>
          <Section title="Deliverables">
            <div className="row">
              {M.platforms.map((p) => (
                <Action
                  act="platform"
                  id={p}
                  key={p}
                  variant={v.platforms.includes(p) ? "secondary" : "outline"}
                  aria-pressed={v.platforms.includes(p)}
                >
                  {p}
                </Action>
              ))}
            </div>
            <Choice
              label="Format"
              path="v.format"
              value={v.format}
              options={["9:16", "16:9", "1:1"]}
            />
            <Field
              label="Assignee"
              path="v.assignee"
              value={v.assignee || "You"}
            />
            <div className="field-grid">
              <Field
                label="Film by"
                path="v.filmBy"
                value={v.filmBy}
                type="date"
              />
              <Field
                label="Edit by"
                path="v.editBy"
                value={v.editBy}
                type="date"
              />
            </div>
          </Section>
        </div>
      </div>
      <Dialog
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setGuide(null);
        }}
      >
        <DialogContent className="gap-3 p-5">
          <DialogHeader className="gap-0">
            <DialogTitle>{guide}</DialogTitle>
            <DialogDescription>{detail?.description}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3">
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">When to use it</h3>
                <p className="text-muted-foreground leading-snug">
                  {detail.bestFor}
                </p>
              </div>
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">Example</h3>
                <p>{detail.example}</p>
              </div>
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">Script outline</h3>
                <p className="text-muted-foreground leading-snug">
                  {detail.beats.join(" → ")}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                Adapt this starting structure to your audience and test the
                result. No approach guarantees performance.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
function Script({ v, state }: VideoProps) {
  let time = 0;
  const outline = store().model.structures[v.approach] || [];
  const customized =
    v.beats.length !== outline.length ||
    v.beats.some((b, i) => b.label !== outline[i]);
  const reviewNeeded = v.beats.some(
    (b) => b.say.trim() && b.screen.trim() && !b.accepted,
  );
  return (
    <div className="stack">
      <Section
        title={v.approach ? "Script · " + v.approach : "Script"}
        description={
          v.approach
            ? "These beats start from your Plan approach. Edit them to fit your story."
            : "Choose an approach in Plan to create your script outline."
        }
      >
        {outline.length > 0 && (
          <p className="muted">
            {outline.join(" → ")}
            {customized && (
              <span className="block text-xs mt-1.5">
                Your script has a customized outline.
              </span>
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            All edits save automatically.{" "}
            {state.failed
              ? "Sync failed — use Retry in the workspace status."
              : state.pending
                ? "Syncing changes…"
                : state.cloud
                  ? "Synced to workspace."
                  : "Saved in this browser."}
          </p>
          <LinkButton to={store().helpers.openVideo(v, "Plan")}>
            Change approach in Plan
          </LinkButton>
        </div>
      </Section>
      <div className="two-columns">
        <div className="stack">
          {v.beats.map((b, i) => {
            const start = time;
            time += Number(b.seconds) || 5;
            const complete = !!(b.say.trim() && b.screen.trim());
            return (
              <Section key={b.uid}>
                <div className="flex items-start justify-between gap-3">
                  <div className="copy-group">
                    <h2 className="font-semibold text-lg">
                      {i + 1}. {b.label}
                    </h2>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {start}–{time}s <span className="mx-2">·</span>
                      {complete
                        ? b.accepted
                          ? "Ready"
                          : "Suggested draft · review needed"
                        : "In progress"}
                    </p>
                  </div>
                  <OverflowMenu
                    label={"Actions for beat " + (i + 1)}
                    items={[
                      ...(state.UI.sample
                        ? [
                            {
                              label: "Try another draft",
                              act: "beatDraft",
                              id: i,
                            },
                          ]
                        : []),
                      { label: "Move up", act: "up", id: i, disabled: i === 0 },
                      {
                        label: "Move down",
                        act: "down",
                        id: i,
                        disabled: i === v.beats.length - 1,
                      },
                      { label: "Remove beat", act: "removeBeat", id: i },
                    ]}
                  />
                </div>
                <Field
                  label="Spoken script"
                  path={"beat." + i + ".say"}
                  value={b.say}
                  type="area"
                />
                <Field
                  label="On-screen text"
                  path={"beat." + i + ".screen"}
                  value={b.screen}
                />
                <details>
                  <summary className="text-xs text-muted-foreground cursor-pointer">
                    Beat name and timing
                  </summary>
                  <div className="field-grid mt-4">
                    <Field
                      label="Beat name"
                      path={"beat." + i + ".label"}
                      value={b.label}
                    />
                    <Field
                      label="Duration (seconds)"
                      path={"beat." + i + ".seconds"}
                      value={b.seconds || 5}
                      type="number"
                      min="1"
                      max="3600"
                    />
                  </div>
                </details>
                {complete && !b.accepted && (
                  <div className="copy-group">
                    <p className="text-xs text-muted-foreground">
                      This suggested draft is saved. Review it before marking it
                      ready.
                    </p>
                    <Action act="accept" id={i}>
                      Mark reviewed
                    </Action>
                  </div>
                )}
              </Section>
            );
          })}
          {!v.beats.length && (
            <Section>
              <Empty>Choose an approach in Plan, or add your first beat.</Empty>
            </Section>
          )}
          <div>
            <Action act="addBeat">Add beat</Action>
          </div>
        </div>
        <div className="stack">
          <Section
            title="Script overview"
            description={`${v.beats.filter((b) => b.accepted && b.say.trim() && b.screen.trim()).length} of ${v.beats.length} beats ready · ${time}s`}
          >
            {state.UI.sample && v.beats.some((b) => !b.say.trim()) && (
              <Action act="draftEmpty">Suggest empty beats</Action>
            )}
            {reviewNeeded && (
              <Action act="acceptAll">Mark suggested drafts reviewed</Action>
            )}
          </Section>
          <Section title="Voice notes" description={store().config.voice} />
        </div>
      </div>
    </div>
  );
}
function Shots({ v, state }: VideoProps) {
  return (
    <Section title="Shot plan">
      {v.beats.map((b, i) => (
        <div
          key={b.uid}
          className="space-y-4 border-b last:border-0 pb-6 last:pb-0"
        >
          <div className="copy-group">
            <h3 className="font-semibold">{b.label}</h3>
            <p className="muted">{b.say}</p>
          </div>
          <Field
            label="Shot description"
            path={"beat." + i + ".shot"}
            value={b.shot}
          />
          <div className="field-grid">
            <Choice
              label="Audio"
              path={"beat." + i + ".audio"}
              value={b.audio || ""}
              options={["", "Voiceover", "Live sound", "Music", "Silent"]}
            />
            <Field
              label="Source or link"
              path={"beat." + i + ".source"}
              value={b.source}
            />
          </div>
          <div className="row">
            {[...store().config.shots, ...(state.s.shots || [])].map((t) => (
              <Action key={t} act="pickShot" id={i + "|" + t}>
                {t}
              </Action>
            ))}
            <Action act="libraryShot" id={i}>
              Add to shot library
            </Action>
          </div>
        </div>
      ))}
      {!v.beats.length && <Empty>Add script beats to plan shots.</Empty>}
    </Section>
  );
}
function Package({ v, state }: VideoProps) {
  const p =
      state.UI.pack && v.platforms.includes(state.UI.pack)
        ? state.UI.pack
        : v.platforms[0],
    d = store().helpers.schedule(v, p),
    checks = store().model.checks(v);
  return (
    <div className="two-columns">
      <div className="stack">
        <Section title="Platform package">
          {p ? (
            <>
              <Tabs
                value={p}
                onValueChange={(value) => store().dispatch("packTab", value)}
              >
                <TabsList>
                  {v.platforms.map((t) => (
                    <TabsTrigger key={t} value={t}>
                      {t}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <Field
                label={"Caption for " + p}
                path={"caption." + p}
                value={v.captions[p]}
                type="area"
              />
              <p className="text-xs text-muted-foreground">
                {(v.captions[p] || "").length} characters
              </p>
              <Field
                label="Keywords"
                path={"delivery." + p + ".keywords"}
                value={d.keywords}
              />
              <Field
                label="Title"
                path={
                  p === "Shorts" ? "v.shortsTitle" : "delivery." + p + ".title"
                }
                value={p === "Shorts" ? v.shortsTitle : d.title}
              />
              <Field
                label="Description"
                path={"delivery." + p + ".description"}
                value={d.description}
                type="area"
              />
              {state.UI.sample && (
                <Action act="captionSet" id={p}>
                  Suggest captions
                </Action>
              )}
              {(d.options || []).map((t, i) => (
                <div className="flex gap-3" key={i}>
                  <Action act="useCaption" id={p + "|" + i}>
                    Use
                  </Action>
                  <p>{t}</p>
                </div>
              ))}
              <div className="field-grid">
                <Field
                  label="Post date and time"
                  path={"delivery." + p + ".slot"}
                  value={d.slot}
                  type="datetime-local"
                />
                <Field
                  label="Published URL"
                  path={"delivery." + p + ".link"}
                  value={d.link}
                  type="url"
                />
              </div>
              <Action act="post" id={p} variant="default">
                {d.posted ? "Undo posted" : "Mark posted"}
              </Action>
            </>
          ) : (
            <Empty>Choose a platform in Plan.</Empty>
          )}
        </Section>
        <Section title="Cover">
          <Field label="Frame description" path="v.frame" value={v.frame} />
          <Field label="Cover text" path="v.cover" value={v.cover} />
          {state.UI.sample && (
            <Action act="coverSet">Suggest cover text</Action>
          )}
          {(v.coverOptions || []).map((t, i) => (
            <div className="flex gap-3" key={i}>
              <Action act="useCover" id={i}>
                Use
              </Action>
              <p>{t}</p>
            </div>
          ))}
        </Section>
      </div>
      <div className="stack">
        <Section title="Readiness">
          {Object.entries(checks).map(([name, ok]) => (
            <div key={name} className="flex items-center gap-2">
              {ok ? (
                <CheckCircle2 className="size-4 text-emerald-600" />
              ) : (
                <Circle className="size-4 text-muted-foreground" />
              )}
              <span className="capitalize">{name}</span>
              <span className="sr-only">{ok ? "Complete" : "Incomplete"}</span>
            </div>
          ))}
        </Section>
        <Section title="Production">
          <Field
            label="Raw footage reference"
            path="v.footage"
            value={v.footage}
          />
          <Action act="film">
            {v.markFilmed ? "Undo filmed" : "Mark filmed"}
          </Action>
          <Field
            label="Final cut link or filename"
            path="v.cut"
            value={v.cut}
          />
          <div className="row">
            <Action act="edit">
              {v.markEdited ? "Undo edited" : "Mark edited"}
            </Action>
            <Action
              act="subs"
              variant={v.subtitles ? "secondary" : "outline"}
              aria-pressed={!!v.subtitles}
            >
              Subtitles burned in
            </Action>
          </div>
        </Section>
      </div>
    </div>
  );
}
function Brief({ v }: { v: Video }) {
  return (
    <div className="stack">
      <Section title="Production brief">
        <p className="muted">
          {v.format} · {v.platforms.join(", ")} · {v.goal}
        </p>
        <div className="copy-group">
          <h3 className="font-semibold">Hook</h3>
          <p>{v.hook || "No hook yet."}</p>
        </div>
      </Section>
      <Section title="Script by shot">
        {v.beats.map((b, i) => (
          <div className="space-y-4 border-b last:border-0 pb-4" key={b.uid}>
            <div className="copy-group">
              <h3 className="font-semibold">
                {i + 1}. {b.label} · {b.seconds || 5}s
              </h3>
              <p>{b.say || "No spoken line yet."}</p>
            </div>
            <p className="muted">On screen · {b.screen || "—"}</p>
            <p className="text-xs text-muted-foreground">
              {[b.shot, b.audio, b.source].filter(Boolean).join(" · ")}
            </p>
          </div>
        ))}
      </Section>
      <Section title="Shoot list">
        <div className="row">
          {v.beats.map((b, i) => (
            <Action
              act="shotDone"
              id={i}
              key={b.uid}
              variant={b.filmed ? "secondary" : "outline"}
              aria-pressed={!!b.filmed}
            >
              {b.shot || b.label}
            </Action>
          ))}
        </div>
        <Action act="film">
          {v.markFilmed ? "Undo filmed" : "Mark filmed"}
        </Action>
      </Section>
      <Section title="Edit notes">
        <Field
          label="Notes for the editor"
          path="v.notes"
          value={v.notes}
          type="area"
        />
      </Section>
      <Section title="Package">
        {v.platforms.map((p) => (
          <p key={p}>
            <strong>{p}</strong> · {v.captions[p] || "Caption pending"}
          </p>
        ))}
        <p>
          {v.frame} {v.cover}
        </p>
      </Section>
      <div className="no-print">
        <Action act="print">Print / export PDF</Action>
      </div>
    </div>
  );
}
function History({ v }: { v: Video }) {
  return (
    <Section title="Suggestion history">
      {v.history
        .slice()
        .reverse()
        .map((g, j) => (
          <div key={g.at + j} className="space-y-3 border-b last:border-0 pb-4">
            <h3 className="font-medium">
              {g.kind}{" "}
              <span className="text-xs text-muted-foreground">
                {new Date(g.at).toLocaleString()}
              </span>
            </h3>
            {g.options.map((t, i) => (
              <div className="list-row" key={i}>
                <span>{t}</span>
                <Action act="restore" id={v.history.length - 1 - j + "|" + i}>
                  Restore
                </Action>
              </div>
            ))}
          </div>
        ))}
      {!v.history.length && <Empty>No generations yet.</Empty>}
    </Section>
  );
}
export function VideoWorkspace({ state }: PageProps) {
  const { helpers: h, model: M } = store(),
    v = state.s.videos.find((v) => v.id === state.route[1]),
    tab = state.route[2] || "Plan";
  if (!v)
    return (
      <>
        <Header title="Video not found" />
        <LinkButton to="Pipeline">Back to pipeline</LinkButton>
      </>
    );
  const Page = { Plan, Script, Shots, Package, Brief, History }[tab] || Plan;
  return (
    <>
      <Header
        eyebrow={M.stage(v) + " · " + (v.assignee || "You")}
        title={h.titleOf(v)}
      >
        <LinkButton to={h.openVideo(v, "Brief")} icon={FileText}>
          Open brief
        </LinkButton>
      </Header>
      <div className="row mb-5">
        <Tag>{v.domain}</Tag>
        <Tag>{v.format}</Tag>
        {v.platforms.map((p) => (
          <Tag key={p}>{p}</Tag>
        ))}
        {v.blocked && <Tag>Blocked · {v.blocked}</Tag>}
      </div>
      <Tabs
        value={tab}
        onValueChange={(t) => (location.hash = h.openVideo(v, t))}
        className="mb-6"
      >
        <div className="overflow-x-auto">
          <TabsList>
            {["Plan", "Script", "Shots", "Package", "Brief", "History"].map(
              (t) => (
                <TabsTrigger key={t} value={t}>
                  {t}
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </div>
      </Tabs>
      <Page v={v} state={state} />
      <details className="mt-6 border rounded-lg p-5 no-print">
        <summary className="font-medium cursor-pointer">Video details</summary>
        <div className="mt-4 space-y-4">
          <Audit item={v} />
          <Field label="Blocked reason" path="v.blocked" value={v.blocked} />
          <Action act="archiveVideo">Archive video</Action>
        </div>
      </details>
    </>
  );
}
