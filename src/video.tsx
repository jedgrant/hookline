import React, { useState } from "react";
import { CircleHelp, ArrowRight, ArrowLeft, Check, FileText, Sparkles, Loader2 } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "./components/ui/tooltip";
import { Button } from "./components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "./components/ui/select";
import { Label } from "./components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./components/ui/dialog";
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
import { ShotPicker, LearnDialog, shotLabel } from "./components/shot-learn";
const goals = ["Saves", "Shares", "Comments", "Follows"];
const steps: { step: Step; hint: string }[] = [
  { step: "Plan", hint: "Idea, approach, hook" },
  { step: "Make", hint: "Script and shots" },
  { step: "Post", hint: "Caption and schedule" },
];
function Busy({ act, children }: { act: string; children: React.ReactNode }) {
  return store().read().UI.busy === act ? (
    <>
      <Loader2 className="animate-spin" />
      Claude is writing…
    </>
  ) : (
    <>{children}</>
  );
}
function Done({ when }: { when: boolean }) {
  return when ? (
    <span className="text-xs font-medium text-[var(--good)] flex items-center gap-1">
      <Check className="size-3.5" />
      Done
    </span>
  ) : null;
}
function Plan({ v, state }: VideoProps) {
  const { model: M, helpers: h, config, assist: A } = store();
  const [guide, setGuide] = useState<string | null>(null);
  const { UI } = state;
  const L = store().library;
  const fit = A.ranked(v.goal || "Saves", v.purpose || "");
  const all = UI.showAll ? fit : fit.slice(0, 3);
  // Once an approach is picked, only that card shows until the creator asks for the rest.
  const picked = !!(v.approach && config.approaches[v.approach]);
  const compact = picked && !UI.showAll;
  const shown = compact ? [v.approach] : [...new Set([...(picked ? [v.approach] : []), ...all])];
  const [moreHooks, setMoreHooks] = useState(false);
  const hookCompact = !!v.hook.trim() && !moreHooks;
  const fmt = v.contentFormat || "Short video";
  const fmtFit = v.approach ? A.formatsFor(v.approach) : [];
  const choices = A.hookChoices(v, 4);
  const options = v.options || choices.map((c) => c.text);
  const optionStyles = v.options ? v.optionStyles || [] : choices.map((c) => c.style);
  const styleList = [
    ...(config.approaches[v.approach]?.hookStyles || []),
    ...Object.keys(L.hookStyles),
  ].filter((x, i, list) => list.indexOf(x) === i);
  const analogies = [...state.s.bank, ...state.s.analogies].filter(
    (item) => h.ideaType(item) === "Analogy" && !item.archived,
  );
  const linked = [...state.s.bank, ...state.s.analogies].find((item) => item.id === v.analogyId);
  const detail = guide ? config.approaches[guide] : null;
  const ideaDone = !!(v.audience?.trim() && v.takeaway?.trim());
  const current = !ideaDone ? "idea" : !v.approach ? "approach" : !v.hook.trim() ? "hook" : "";
  const focus = (key: string) => (current === key ? "ring-2 ring-primary/30 border-primary/50" : "");
  return (
    <div className="single-column">
      <div className="stack">
        <Section className={focus("idea")}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">The idea</h2>
            <Done when={ideaDone} />
          </div>
          <Field label="Working title" path="v.title" value={v.title} />
          <div className="field-grid">
            <Field
              label="Who it's for"
              path="v.audience"
              value={v.audience}
              type="area"
              placeholder="Who is this for, and what are they struggling with?"
            />
            <Field
              label="What they walk away with"
              path="v.takeaway"
              value={v.takeaway}
              type="area"
              placeholder="What should someone understand or be able to do afterward?"
            />
          </div>
          <div className="field-grid">
            <Choice label="Goal" path="v.goal" value={v.goal} options={goals} />
            <Choice label="Topic" path="v.domain" value={v.domain} options={M.domains} />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Format</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Format">
              {Object.entries(L.formats).map(([name, f]) => (
                <Tooltip key={name}>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant={fmt === name ? "default" : "outline"}
                      aria-pressed={fmt === name}
                      onClick={() => store().dispatch("contentFormat", name)}
                    >
                      {name}
                      {fmtFit[0] === name && fmt !== name && UI.sample && <span className="text-xs text-primary">· suits {v.approach}</span>}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{f.description}</TooltipContent>
                </Tooltip>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{L.formatOf(v).description}</p>
          </div>
        </Section>
        <Section className={focus("approach")}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">How you'll tell it</h2>
            <Done when={!!v.approach} />
          </div>
          {!compact && <div className="space-y-1">
            <p className="text-xs text-muted-foreground">What kind of video? Optional, it narrows the list.</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Purpose">
              {Object.entries(L.purposes).map(([name, p]) => (
                <Tooltip key={name}>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant={v.purpose === name ? "default" : "outline"}
                      aria-pressed={v.purpose === name}
                      onClick={() => store().dispatch("purpose", name)}
                    >
                      {name}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{p.leaves}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>}
          <div className="flex flex-col gap-2">
            {shown.map((name) => {
              const item = config.approaches[name];
              const recommended = name === fit[0];
              return (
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
                    <span className="font-semibold block">
                      {name}
                      {recommended && UI.sample && (
                        <span className="ml-2 text-xs font-medium text-primary">
                          Recommended for {v.goal}
                        </span>
                      )}
                    </span>
                    <span className="text-muted-foreground leading-snug block">{item.description}</span>
                    <span className="text-xs text-muted-foreground block">{item.purposes.join(" · ")}</span>
                    {v.approach === name && (
                      <span className="text-xs text-foreground/80 block mt-1">
                        {(item.beats || []).join(" → ")}
                      </span>
                    )}
                  </button>
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    {v.approach === name && <Check className="size-4 text-primary" aria-label="Selected" />}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon-sm" onClick={() => setGuide(name)} aria-label={"About " + name}>
                          <CircleHelp />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>About {name}</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
          <Action act="showAll" variant="ghost">
            {compact
              ? "Show other approaches"
              : UI.showAll
                ? picked
                  ? "Show only my approach"
                  : "Show fewer approaches"
                : `See all ${fit.length} ${v.purpose ? v.purpose + " " : ""}approaches`}
          </Action>
        </Section>
        <Section className={focus("hook")}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Your hook</h2>
            <Done when={!!v.hook.trim()} />
          </div>
          <Field
            label="Opening line"
            path="v.hook"
            value={v.hook}
            type="area"
            placeholder="What will make the right viewer keep watching?"
          />
          {hookCompact ? (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => setMoreHooks(true)}>
              Show other hooks
            </Button>
          ) : (
          <>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Hook style">
            <span className="text-xs text-muted-foreground mr-1">Style</span>
            {styleList.slice(0, 3).map((name) => (
              <Tooltip key={name}>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant={v.hookStyle === name ? "default" : "outline"}
                    aria-pressed={v.hookStyle === name}
                    onClick={() => store().dispatch("hookStyle", name)}
                  >
                    {name}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{L.hookStyles[name].description}</TooltipContent>
              </Tooltip>
            ))}
            <Select value={styleList.slice(0, 3).includes(v.hookStyle || "") ? "__more" : v.hookStyle || "__more"} onValueChange={(x) => x !== "__more" && store().dispatch("hookStyle", x)}>
              <SelectTrigger size="sm" className="h-8 w-auto" aria-label="More hook styles">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__more">More styles…</SelectItem>
                {styleList.slice(3).map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {v.hookStyle && L.hookStyles[v.hookStyle] && (
            <p className="text-xs text-muted-foreground">
              {L.hookStyles[v.hookStyle].description} Example: “{L.hookStyles[v.hookStyle].example}”
            </p>
          )}
          {UI.sample && (
            <>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Or start from one of these
              </p>
              <div className="flex flex-col gap-2">
                {options.map((t, i) =>
                  t === v.hook ? null : (
                    <div key={t + i} className="flex items-center gap-3 rounded-lg border p-2.5">
                      <div className="flex-1 space-y-0">
                        {optionStyles[i] && <span className="text-xs font-medium text-primary block">{optionStyles[i]}</span>}
                        <p className="leading-snug">{t}</p>
                      </div>
                      <Action act="hook" id={i}>
                        Use
                      </Action>
                    </div>
                  ),
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto] items-end">
                <Field
                  label="Steer the options (optional)"
                  path="v.steer"
                  value={v.steer}
                  placeholder="e.g. more personal, shorter, a question"
                />
                <Action act="suggestHooks" icon={Sparkles} disabled={!!UI.busy}>
                  <Busy act="suggestHooks">New options</Busy>
                </Action>
              </div>
            </>
          )}
          {!!v.hook.trim() && (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => setMoreHooks(false)}>
              Hide other hooks
            </Button>
          )}
          </>
          )}
        </Section>
        <details className="rounded-xl border bg-card px-5 py-4">
          <summary className="cursor-pointer font-semibold">
            Analogy{" "}
            <span className="font-normal text-muted-foreground">
              · optional · {linked ? linked.title : "none linked"}
            </span>
          </summary>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="linked-analogy">Analogy from Ideas</Label>
              <Select
                value={v.analogyId || "__none"}
                onValueChange={(id) => store().dispatch("linkAnalogy", id === "__none" ? "" : id)}
              >
                <SelectTrigger id="linked-analogy" className="w-full">
                  <SelectValue placeholder="Choose an analogy" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No analogy</SelectItem>
                  {v.analogyId && !analogies.some((a) => a.id === v.analogyId) && (
                    <SelectItem value={v.analogyId}>{linked?.title || "Unavailable analogy"}</SelectItem>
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
              <div className="space-y-2 rounded-lg border p-3">
                <h3 className="font-semibold">{linked.title}</h3>
                {linked.description ? (
                  <div
                    className="rich-content prose-preview"
                    dangerouslySetInnerHTML={{ __html: h.richDescription(linked.description) }}
                  />
                ) : (
                  <p className="muted">{h.ideaDescription(linked) || "Add an explanation and examples to this analogy."}</p>
                )}
                {linked.archived ? (
                  <p className="muted">This analogy is archived. Choose another to replace it.</p>
                ) : (
                  <Action act="editIdea" id={linked.id}>
                    Edit analogy
                  </Action>
                )}
              </div>
            )}
            {v.analogyId && !linked && (
              <p role="status" className="muted">
                The linked analogy is unavailable. Choose another or remove the link.
              </p>
            )}
            {v.analogy && (
              <div className="space-y-0">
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
          </div>
        </details>
        <details className="rounded-xl border bg-card px-5 py-4">
          <summary className="cursor-pointer font-semibold">
            Platforms and dates{" "}
            <span className="font-normal text-muted-foreground">
              · {v.platforms.join(", ") || "no platforms"} · {v.format}
              {v.filmBy ? " · film by " + v.filmBy : ""}
            </span>
          </summary>
          <div className="mt-4 space-y-4">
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
            <div className="field-grid">
              <Choice label="Aspect ratio" path="v.format" value={v.format} options={["9:16", "4:5", "1:1", "16:9"]} />
              <Field label="Assignee" path="v.assignee" value={v.assignee || "You"} />
              <Field label="Film by" path="v.filmBy" value={v.filmBy} type="date" />
              <Field label="Edit by" path="v.editBy" value={v.editBy} type="date" />
            </div>
          </div>
        </details>
        <div className="flex justify-end">
          <LinkButton to={h.openVideo(v, "Make")} primary icon={ArrowRight}>
            {v.beats.some((b) => b.say.trim()) ? "Go to script" : "Draft the script"}
          </LinkButton>
        </div>
      </div>
      <Dialog open={!!detail} onOpenChange={(open) => !open && setGuide(null)}>
        <DialogContent className="gap-3 p-5">
          <DialogHeader className="gap-0">
            <DialogTitle>{guide}</DialogTitle>
            <DialogDescription>{detail?.description}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3">
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">When to use it</h3>
                <p className="text-muted-foreground leading-snug">{detail.bestFor}</p>
              </div>
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">Example</h3>
                <p>{detail.example}</p>
              </div>
              <div className="space-y-0 leading-snug">
                <h3 className="font-semibold">Script outline</h3>
                <p className="text-muted-foreground leading-snug">{detail.beats.join(" → ")}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Adapt this starting structure to your audience and test the result. No approach guarantees performance.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
// Make adapts to the format: beats with shots for video, slides for a carousel,
// paragraphs for a text post. The data stays the same list of beats.
function Make({ v, state }: VideoProps) {
  const { helpers: h, config } = store();
  const { UI } = state;
  const L = store().library;
  const f = L.formatOf(v);
  const unit = (n = 1) => L.unitName(v, n);
  const Unit = unit().replace(/^./, (c) => c.toUpperCase());
  const fs = v.filmingStyle || config.approaches[v.approach]?.filming[0] || "";
  const filming = L.filmingStyles[fs];
  const unplanned = v.beats.some((b) => !b.shot.trim());
  let time = 0;
  const total = v.beats.reduce((n, b) => n + (Number(b.seconds) || 5), 0);
  const target = f.targetSeconds || 0;
  const clock = (n: number) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  const chars = v.beats.reduce((n, b) => n + b.say.length, 0);
  const empty = v.beats.some((b) => !b.say.trim());
  const heading = { beat: "Script and shots", slide: "Slides", section: "Sections", paragraph: "Post" }[f.unit];
  const blurb = {
    beat: "Each beat is one shot.",
    slide: "One idea per slide. The first slide is the cover.",
    section: "Each section is a chapter of the video.",
    paragraph: "Short paragraphs read best. The first line is the hook.",
  }[f.unit];
  const meter = target
    ? { text: clock(total) + " of " + clock(target), pct: total / target, over: total > target }
    : f.slides
      ? { text: v.beats.length + " slides · " + f.slides[0] + "–" + f.slides[1] + " works best", pct: v.beats.length / f.slides[1], over: v.beats.length > f.slides[1] }
      : f.chars
        ? { text: chars + " of " + f.chars + " characters", pct: chars / f.chars, over: chars > f.chars }
        : null;
  return (
    <div className="single-column">
      <div className="stack">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0">
            <h2 className="text-base font-semibold">{heading}</h2>
            <p className="muted">
              {[v.contentFormat || "Short video", v.approach].filter(Boolean).join(" · ")}. {blurb} Edits save automatically.
            </p>
          </div>
          {meter && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">{meter.text}</span>
              <span className="block h-1.5 w-28 rounded-full bg-border overflow-hidden" aria-hidden="true">
                <span
                  className={"block h-full " + (meter.over ? "bg-[var(--warn)]" : "bg-primary")}
                  style={{ width: Math.min(100, meter.pct * 100) + "%" }}
                />
              </span>
            </div>
          )}
        </div>
        {f.needsShots && (
          <Section className="py-4 [&>[data-slot=card-content]]:space-y-2">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_1fr] items-end">
              <div className="space-y-2">
                <Label htmlFor="filming-style">Filming style</Label>
                <Select value={fs || "__none"} onValueChange={(x) => x !== "__none" && store().dispatch("filmingStyle", x)}>
                  <SelectTrigger id="filming-style" className="w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {!fs && <SelectItem value="__none">Choose…</SelectItem>}
                    {Object.keys(L.filmingStyles).map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                        {config.approaches[v.approach]?.filming.includes(name) ? " · suits " + v.approach : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground leading-snug">
                {filming ? filming.description + " " + filming.setup : "How it looks on camera. It shapes the shot suggestions."}
              </p>
            </div>
            {v.beats.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Action act="planShots" icon={Sparkles} variant={unplanned ? "default" : "outline"} disabled={!!UI.busy}>
                  <Busy act="planShots">{unplanned ? "Suggest shots" : "Suggest shots again"}</Busy>
                </Action>
                <Button variant="ghost" size="sm" onClick={() => store().dispatch("learn", "glossary")}>
                  Filming glossary
                </Button>
              </div>
            )}
          </Section>
        )}
        {UI.sample && empty && v.beats.length > 0 && (
          <div className="ai-panel flex-row items-center justify-between flex-wrap">
            <p className="leading-snug">Some {unit(2)} are empty. Want a first draft to edit?</p>
            <Action act="draftScript" variant="default" icon={Sparkles} disabled={!!UI.busy}>
              <Busy act="draftScript">Draft empty {unit(2)}</Busy>
            </Action>
          </div>
        )}
        {v.beats.map((b, i) => {
          const start = time;
          time += Number(b.seconds) || 5;
          const complete = !!(b.say.trim() && (!f.needsScreen || b.screen.trim()));
          return (
            <Section key={b.uid} className="py-4 [&>[data-slot=card-content]]:space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0">
                  <h3 className="font-semibold">
                    {f.unit === "slide" ? "Slide " + (i + 1) + " · " : i + 1 + ". "}
                    {b.label}
                  </h3>
                  {target > 0 && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {target > 120 ? clock(start) + "–" + clock(time) : start + "–" + time + "s"}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {complete &&
                    (b.accepted ? (
                      <span className="text-xs font-medium text-[var(--good)]">✓ Reviewed</span>
                    ) : (
                      <Action act="accept" id={i} icon={Check}>
                        Mark reviewed
                      </Action>
                    ))}
                  <OverflowMenu
                    label={"Actions for " + unit() + " " + (i + 1)}
                    items={[
                      ...(UI.sample ? [{ label: "Try another draft", act: "beatDraft", id: i }] : []),
                      { label: "Move up", act: "up", id: i, disabled: i === 0 },
                      { label: "Move down", act: "down", id: i, disabled: i === v.beats.length - 1 },
                      { label: "Remove " + unit(), act: "removeBeat", id: i },
                    ]}
                  />
                </div>
              </div>
              {f.unit === "slide" ? (
                <>
                  <Field label="Headline" path={"beat." + i + ".screen"} value={b.screen} placeholder={i === 0 ? "The cover line that makes them swipe" : "One idea, a few words"} />
                  <Field label="Body text" path={"beat." + i + ".say"} value={b.say} type="area" placeholder={"Under " + f.wordsPerUnit + " words"} />
                  <Field label="Visual" path={"beat." + i + ".direction"} value={b.direction || ""} placeholder="Photo, icon, screenshot or plain colour" />
                </>
              ) : f.unit === "paragraph" ? (
                <Field label={i === 0 ? "Opening line" : "Paragraph"} path={"beat." + i + ".say"} value={b.say} type="area" />
              ) : (
                <>
                  <Field label="Spoken line" path={"beat." + i + ".say"} value={b.say} type="area" />
                  <div className="field-grid">
                    <Field label="On-screen text" path={"beat." + i + ".screen"} value={b.screen} />
                    <ShotPicker index={i} value={b.shot} />
                  </div>
                  {b.shot && L.shotFor(b.shot) && (
                    <div className="space-y-1">
                      <Field label="Shot direction" path={"beat." + i + ".direction"} value={b.direction || ""} placeholder={L.shotFor(b.shot)!.template} />
                      {b.shotReason && <p className="text-xs text-muted-foreground">Why: {b.shotReason}</p>}
                    </div>
                  )}
                </>
              )}
              <details>
                <summary className="text-xs text-muted-foreground cursor-pointer">
                  {Unit} details
                  {f.needsShots ? " · " + ([b.audio, b.source].filter(Boolean).join(" · ") || "audio, source, timing") : ""}
                </summary>
                <div className="field-grid mt-3">
                  <Field label={Unit + " name"} path={"beat." + i + ".label"} value={b.label} />
                  {target > 0 && (
                    <Field
                      label="Duration (seconds)"
                      path={"beat." + i + ".seconds"}
                      value={b.seconds || 5}
                      type="number"
                      min="1"
                      max="3600"
                    />
                  )}
                  {f.needsShots && (
                    <>
                      <Choice
                        label="Audio"
                        path={"beat." + i + ".audio"}
                        value={b.audio || ""}
                        options={["", "Voiceover", "Live sound", "Music", "Silent"]}
                      />
                      <Field label="Source or link" path={"beat." + i + ".source"} value={b.source} />
                      <Field label="Custom shot" path={"beat." + i + ".shot"} value={b.shot} />
                      <div className="flex items-end">
                        <Action act="libraryShot" id={i}>
                          Add shot to library
                        </Action>
                      </div>
                    </>
                  )}
                  {f.unit === "slide" && <Field label="Source or link" path={"beat." + i + ".source"} value={b.source} />}
                </div>
              </details>
            </Section>
          );
        })}
        {!v.beats.length && (
          <Section>
            <Empty>Choose an approach in Plan to get an outline, or add your first {unit()}.</Empty>
          </Section>
        )}
        <div className="row">
          <Action act="addBeat">Add {unit()}</Action>
          <LinkButton to={h.openVideo(v, "Plan")} variant="ghost">
            Change approach
          </LinkButton>
        </div>
        {f.needsShots && v.beats.length > 0 && (
          <details className="rounded-xl border bg-card px-5 py-4">
            <summary className="cursor-pointer font-semibold">
              Shoot list{" "}
              <span className="font-normal text-muted-foreground">
                · {v.beats.filter((b) => b.filmed).length} of {v.beats.length} filmed
              </span>
            </summary>
            <div className="mt-3 flex flex-col gap-2">
              {v.beats.map((b, i) => (
                <label key={b.uid} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--primary)]"
                    checked={!!b.filmed}
                    onChange={() => store().dispatch("shotDone", String(i))}
                  />
                  <span>
                    {shotLabel(b.shot) || "Shot not chosen"} <span className="text-muted-foreground">· beat {i + 1}</span>
                  </span>
                </label>
              ))}
              <LinkButton to={h.openVideo(v, "Brief")} icon={FileText}>
                Open brief for filming
              </LinkButton>
            </div>
          </details>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <LinkButton to={h.openVideo(v, "Plan")} icon={ArrowLeft}>
            Plan
          </LinkButton>
          <div className="row">
            {f.production && <Action act="film">{v.markFilmed ? "Undo " + f.doneLabel.replace("Mark ", "") : f.doneLabel}</Action>}
            <LinkButton to={h.openVideo(v, "Post")} primary icon={ArrowRight}>
              Caption and post
            </LinkButton>
          </div>
        </div>
      </div>
      <LearnDialog v={v} />
    </div>
  );
}
function Post({ v, state }: VideoProps) {
  const { helpers: h, assist: A } = store();
  const { UI } = state;
  const p = UI.pack && v.platforms.includes(UI.pack) ? UI.pack : "";
  const d = h.schedule(v, p || v.platforms[0]);
  const same = new Set(v.platforms.map((x) => v.captions[x] || "")).size <= 1;
  const shared = v.captions[v.platforms[0]] || "";
  const slot = A.slot(state.s);
  const slotLabel = new Date(slot).toLocaleString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const f = store().library.formatOf(v);
  const titleLabel = v.platforms.includes("YouTube") ? "YouTube title" : "Shorts title";
  const scheduled = v.platforms.length > 0 && v.platforms.every((x) => h.schedule(v, x).slot);
  return (
    <div className="single-column">
      <div className="stack">
        <Section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Caption</h2>
            <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="Platform">
              {["", ...v.platforms].map((x) => (
                <Button
                  key={x || "all"}
                  size="sm"
                  variant={p === x ? "outline" : "ghost"}
                  aria-pressed={p === x}
                  onClick={() => store().dispatch("packTab", x)}
                >
                  {x || "All platforms"}
                </Button>
              ))}
            </div>
          </div>
          {!v.platforms.length ? (
            <Empty>Choose platforms in Plan › Platforms and dates.</Empty>
          ) : p ? (
            <>
              <Field label={"Caption for " + p} path={"caption." + p} value={v.captions[p]} type="area" />
              <p className="text-xs text-muted-foreground">{(v.captions[p] || "").length} characters</p>
              <div className="field-grid">
                <Field label="Keywords" path={"delivery." + p + ".keywords"} value={d.keywords} />
                <Field
                  label="Title"
                  path={p === "Shorts" || p === "YouTube" ? "v.shortsTitle" : "delivery." + p + ".title"}
                  value={p === "Shorts" || p === "YouTube" ? v.shortsTitle : d.title}
                />
              </div>
              <Field label="Description" path={"delivery." + p + ".description"} value={d.description} type="area" />
            </>
          ) : (
            <>
              <Field label="Caption for every platform" path="captionAll" value={same ? shared : ""} type="area" />
              <p className="text-xs text-muted-foreground">
                {same
                  ? shared.length + " characters"
                  : "Platforms have different captions. Typing here replaces all of them; pick a platform to edit one."}
              </p>
              {(v.platforms.includes("Shorts") || v.platforms.includes("YouTube")) && (
                <Field label={titleLabel} path="v.shortsTitle" value={v.shortsTitle} />
              )}
            </>
          )}
          {UI.sample && v.platforms.length > 0 && (
            <Action act="draftCaption" icon={Sparkles} disabled={!!UI.busy}>
              <Busy act="draftCaption">{shared ? "Redraft caption" : "Draft caption from script"}</Busy>
            </Action>
          )}
        </Section>
        {f.production && (
          <Section title={f.needsShots ? "Filming and editing" : "Design"}>
            {f.needsShots && <Field label="Raw footage" path="v.footage" value={v.footage} placeholder="Folder or link" />}
            <div className="row">
              <Action act="film">{v.markFilmed ? "Undo " + f.doneLabel.replace("Mark ", "") : f.doneLabel}</Action>
            </div>
            <Field label={f.cutLabel} path="v.cut" value={v.cut} placeholder="File name or link" />
            <div className="row">
              <Action act="edit">{v.markEdited ? "Undo final" : "Mark final"}</Action>
              {f.needsShots && (
                <Action act="subs" variant={v.subtitles ? "secondary" : "outline"} aria-pressed={!!v.subtitles}>
                  Subtitles burned in
                </Action>
              )}
            </div>
          </Section>
        )}
        {f.needsShots && <Section title="Cover">
          <div className="field-grid">
            <Field label="Cover text" path="v.cover" value={v.cover} />
            <Field label="Frame" path="v.frame" value={v.frame} placeholder="Which moment to use as the cover" />
          </div>
          {UI.sample && <Action act="draftCover">Suggest cover</Action>}
        </Section>}
        <Section title="When to post">
          {scheduled ? (
            <p>
              Scheduled for{" "}
              {v.platforms
                .map((x) => x + " " + new Date(h.schedule(v, x).slot!).toLocaleString("en", { weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))
                .join(", ")}
              .
            </p>
          ) : (
            <div className="row">
              <Action act="scheduleAll" id={slot} variant="default">
                Schedule {slotLabel}
              </Action>
              <span className="text-xs text-muted-foreground">Next open evening on your calendar</span>
            </div>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-medium">Times and links per platform</summary>
            <div className="mt-3 flex flex-col gap-4">
              {v.platforms.map((x) => {
                const dx = h.schedule(v, x);
                return (
                  <div key={x} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
                    <Field label={x + " post time"} path={"delivery." + x + ".slot"} value={dx.slot} type="datetime-local" />
                    <Field label={x + " published URL"} path={"delivery." + x + ".link"} value={dx.link} type="url" />
                    <Action act="post" id={x}>
                      {dx.posted ? "Undo posted" : "Mark posted"}
                    </Action>
                  </div>
                );
              })}
            </div>
          </details>
        </Section>
        <div className="flex justify-start">
          <LinkButton to={h.openVideo(v, "Make")} icon={ArrowLeft}>
            Make
          </LinkButton>
        </div>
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
              {[shotLabel(b.shot), b.direction, b.audio, b.source].filter(Boolean).join(" · ")}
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
              {shotLabel(b.shot) || b.label}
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
const makeHint = { beat: "Script and shots", slide: "Write the slides", section: "Script and sections", paragraph: "Write the post" };
export function VideoWorkspace({ state }: PageProps) {
  const { helpers: h, model: M, library: L } = store(),
    v = state.s.videos.find((v) => v.id === state.route[1]),
    tab = state.route[2] || "Plan";
  if (!v)
    return (
      <>
        <Header title="Video not found" />
        <LinkButton to="Videos">Back to videos</LinkButton>
      </>
    );
  const Page = { Plan, Make, Post, Brief, History }[tab] || Plan;
  const phase = M.phase(v);
  const done = (st: Step) =>
    ["Plan", "Make", "Post", "Posted"].indexOf(phase) > ["Plan", "Make", "Post"].indexOf(st);
  return (
    <>
      <div className="no-print mb-1">
        <a href="#Videos" className="text-sm text-primary">
          ← Videos
        </a>
      </div>
      <Header
        eyebrow={[v.contentFormat || "Short video", v.approach, v.goal && "Goal: " + v.goal, v.platforms.join(", "), v.assignee || "You"]
          .filter(Boolean)
          .join(" · ")}
        title={h.titleOf(v)}
      >
        <LinkButton to={h.openVideo(v, "Brief")} icon={FileText}>
          Brief
        </LinkButton>
        <OverflowMenu
          label="More for this video"
          items={[
            { label: "Suggestion history", to: h.openVideo(v, "History") },
            { label: "Archive video", act: "archiveVideo" },
          ]}
        />
      </Header>
      {v.blocked && (
        <div className="mb-3">
          <Tag>Blocked · {v.blocked}</Tag>
        </div>
      )}
      <nav aria-label="Video steps" className="grid grid-cols-3 gap-2 mb-5 no-print">
        {steps.map(({ step, hint }, i) => (
          <a
            key={step}
            href={"#" + h.openVideo(v, step)}
            aria-current={tab === step ? "step" : undefined}
            className={
              "flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2 " +
              (tab === step ? "step-current" : "hover:border-primary/40")
            }
          >
            <span
              className={
                "size-6 shrink-0 rounded-full border flex items-center justify-center text-xs font-semibold " +
                (done(step)
                  ? "bg-primary border-primary text-white"
                  : tab === step
                    ? "border-primary text-primary"
                    : "text-muted-foreground")
              }
            >
              {done(step) ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold leading-tight">{step}</span>
              <span className="hidden sm:block text-xs text-muted-foreground truncate">
                {step === "Make" ? makeHint[L.formatOf(v).unit] : hint}
              </span>
            </span>
          </a>
        ))}
      </nav>
      <Page v={v} state={state} />
      <details className="mt-6 border rounded-lg p-4 no-print">
        <summary className="font-medium cursor-pointer">Video details</summary>
        <div className="mt-4 space-y-4">
          <Audit item={v} />
          <Field label="Blocked reason" path="v.blocked" value={v.blocked} />
          <Field label="Notes for the editor" path="v.notes" value={v.notes} type="area" />
        </div>
      </details>
    </>
  );
}
