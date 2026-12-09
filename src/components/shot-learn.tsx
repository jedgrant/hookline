import React from "react";
import { ArrowLeft, BookOpen, Info } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup, SelectLabel } from "./ui/select";
import { Label } from "./ui/label";
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip";
import { store } from "./shared";

const L = () => store().library;
const shotName = (value: string) => {
  const s = L().shotFor(value);
  return s ? s.id + " " + s.name : value;
};
export function shotLabel(value: string) {
  return value ? shotName(value) : "";
}

// Grouped select of library shots. Keeps a custom (legacy) value visible.
export function ShotPicker({ index, value }: { index: number; value: string }) {
  const lib = L();
  const id = "shot-" + index;
  const known = lib.shotFor(value);
  const current = known ? known.id : value;
  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id}>Shot</Label>
      <div className="flex items-center gap-1">
        <Select value={current || "__empty"} onValueChange={(v) => store().dispatch("pickShot", index + "|" + (v === "__empty" ? "" : v))}>
          <SelectTrigger id={id} className="w-full bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__empty">Choose a shot…</SelectItem>
            {value && !known && <SelectItem value={value}>{value} (custom)</SelectItem>}
            {lib.families.map((f) => (
              <SelectGroup key={f}>
                <SelectLabel>{f}</SelectLabel>
                {lib.shotList
                  .filter((s) => s.family === f)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.id} {s.name}
                    </SelectItem>
                  ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        {known && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={"Learn this shot: " + known.name} onClick={() => store().dispatch("learn", known.id)}>
                <Info />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Learn this shot</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

function TermButton({ id, label }: { id: string; label?: string }) {
  const t = L().glossary[id];
  if (!t) return null;
  return (
    <button
      type="button"
      className="rounded-full border px-2 py-0.5 text-xs hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2"
      onClick={() => store().dispatch("learn", "term:" + id)}
    >
      {label || t.term}
    </button>
  );
}
function ShotLink({ id }: { id: string }) {
  const s = L().shots[id];
  return s ? (
    <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => store().dispatch("learn", id)}>
      {s.id} {s.name}
    </button>
  ) : null;
}
function Block({ title, children }: React.PropsWithChildren<{ title: string }>) {
  return (
    <div className="space-y-0 leading-snug">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  );
}

// "Learn this shot" panel and glossary. Fully written into the library, so it needs no AI.
export function LearnDialog({ v }: { v?: Video }) {
  const { UI } = store().read();
  const lib = L();
  const open = !!UI.learn;
  const key = UI.learn || "";
  const term = key.startsWith("term:") ? lib.glossary[key.slice(5)] : null;
  const shot = lib.shots[key];
  const mine = v?.beats.filter((b) => lib.shotFor(b.shot)?.id === shot?.id && b.direction) || [];
  return (
    <Dialog open={open} onOpenChange={(o) => !o && store().dispatch("learn", "")}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {shot && (
          <>
            <DialogHeader className="gap-0">
              <DialogTitle>
                {shot.id} {shot.name}
              </DialogTitle>
              <DialogDescription>{shot.summary}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <TermButton id={lib.framingTerm[shot.framing] || "framing"} label={shot.framing} />
                {shot.terms
                  .filter((t) => t !== lib.framingTerm[shot.framing])
                  .map((t) => (
                    <TermButton key={t} id={t} />
                  ))}
              </div>
              <Block title="Why it matters">
                <p className="text-muted-foreground">{shot.job}</p>
              </Block>
              <Block title="How to get it on a phone">
                <p className="text-muted-foreground">{shot.how}</p>
              </Block>
              <Block title="Example">
                <p className="text-muted-foreground">{shot.example}</p>
                {mine.map((b) => (
                  <p key={b.uid} className="text-muted-foreground">
                    In this video: {b.direction}
                  </p>
                ))}
              </Block>
              <Block title="Common mistakes">
                <ul className="list-disc pl-5 text-muted-foreground">
                  {shot.mistakes.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Block>
              {(shot.before.length > 0 || shot.after.length > 0) && (
                <Block title="Goes well with">
                  <p className="text-muted-foreground flex flex-wrap gap-x-3">
                    {shot.before.length > 0 && <span>After: {shot.before.map((id) => <ShotLink key={id} id={id} />)}</span>}
                    {shot.after.length > 0 && (
                      <span className="flex flex-wrap gap-x-2">
                        Before:
                        {shot.after.map((id) => (
                          <ShotLink key={id} id={id} />
                        ))}
                      </span>
                    )}
                  </p>
                </Block>
              )}
              <p className="text-xs text-muted-foreground">
                {shot.framing} · {shot.angle} · {shot.movement} · usually {shot.seconds}
              </p>
              <Button variant="ghost" size="sm" onClick={() => store().dispatch("learn", "glossary")}>
                <BookOpen />
                Glossary
              </Button>
            </div>
          </>
        )}
        {term && (
          <>
            <DialogHeader className="gap-0">
              <DialogTitle>{term.term}</DialogTitle>
              <DialogDescription>{term.meaning}</DialogDescription>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Shots that use it:{" "}
              {lib.shotList
                .filter((s) => s.terms.includes(key.slice(5)) || lib.framingTerm[s.framing] === key.slice(5))
                .map((s) => (
                  <span key={s.id} className="mr-2">
                    <ShotLink id={s.id} />
                  </span>
                ))}
            </p>
            <Button variant="ghost" size="sm" onClick={() => store().dispatch("learn", "glossary")}>
              <ArrowLeft />
              All terms
            </Button>
          </>
        )}
        {key === "glossary" && (
          <>
            <DialogHeader className="gap-0">
              <DialogTitle>Glossary</DialogTitle>
              <DialogDescription>Plain meanings for the filming terms used in Hookline.</DialogDescription>
            </DialogHeader>
            <dl className="space-y-2">
              {Object.entries(lib.glossary)
                .sort((a, b) => a[1].term.localeCompare(b[1].term))
                .map(([id, t]) => (
                  <div key={id} className="leading-snug">
                    <dt className="font-semibold">{t.term}</dt>
                    <dd className="text-muted-foreground">{t.meaning}</dd>
                  </div>
                ))}
            </dl>
            <div className="space-y-1">
              <h3 className="font-semibold">Three rules for every shot</h3>
              <ul className="list-disc pl-5 text-muted-foreground">
                {lib.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
