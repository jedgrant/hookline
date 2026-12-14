import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Check, X, Send, PanelRightClose, Loader2, RotateCcw, CheckCircle2, Circle } from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { CheckList, store } from "./shared";

// Reasons offered after a discard. The answer is optional and kept short,
// because the last few travel with every Claude request (docs/ai.md).
const reasons = ["Not my style", "Wrong for this audience", "Done it before", "Too generic"];
// Say what a tap will do, so "use" is never ambiguous.
const kindLabel: Record<string, [string, string]> = {
  approach: ["Structure", "Switch to this"],
  format: ["Format", "Switch format"],
  hookStyle: ["Hook style", "Use this style"],
  hook: ["Hook", "Use this hook"],
  filming: ["Filming", "Use this"],
  purpose: ["Kind", "Use this"],
  field: ["Wording", "Put it in"],
  act: ["Do it for me", "Do it"],
  open: ["Next step", "Open video"],
  develop: ["Idea", "Start video"],
  idea: ["New idea", "Save idea"],
};
const readyNames: Record<string, string> = {
  script: "Script",
  shots: "Shots planned",
  filmed: "Made",
  edited: "Final file",
  captions: "Caption",
  title: "Title",
  cover: "Cover",
};

function Rec({ msgId, rec }: { msgId: string; rec: ConsultRec }) {
  const [why, setWhy] = useState("");
  const id = msgId + "|" + rec.id;
  const asking = rec.status === "discarded" && rec.reason === undefined;
  const reason = (text: string) => store().dispatch("consultReason", id + "|" + text);
  return (
    <li
      className={
        "rounded-lg border bg-card p-2.5 space-y-1.5 " +
        (rec.status === "accepted" ? "border-[var(--good)]/40" : rec.status === "discarded" && !asking ? "opacity-70" : "")
      }
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{kindLabel[rec.kind]?.[0] || "Suggestion"}</p>
      <p className="font-medium leading-snug">{rec.label}</p>
      {rec.why && rec.status === "open" && <p className="text-xs text-muted-foreground leading-snug">{rec.why}</p>}
      {rec.status === "open" && (
        <div className="flex gap-1.5">
          <Button size="sm" onClick={() => store().dispatch("consultAccept", id)}>
            <Check />
            {kindLabel[rec.kind]?.[1] || "Apply"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => store().dispatch("consultDiscard", id)}>
            <X />
            Not this
          </Button>
        </div>
      )}
      {rec.status === "accepted" && (
        <p className="text-xs font-medium text-[var(--good)] flex items-center gap-1">
          <Check className="size-3.5" /> Applied
        </p>
      )}
      {rec.status === "discarded" && !asking && (
        <p className="text-xs text-muted-foreground">Passed{rec.reason && rec.reason !== "skipped" ? " · " + rec.reason : ""}</p>
      )}
      {asking && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Got it. What made it a no? I'll remember for next time.</p>
          <div className="flex flex-wrap gap-1">
            {reasons.map((r) => (
              <Button key={r} size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => reason(r)}>
                {r}
              </Button>
            ))}
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => reason("")}>
              Skip
            </Button>
          </div>
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (why.trim()) reason(why);
            }}
          >
            <Input
              value={why}
              maxLength={80}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Or say why in a few words"
              aria-label="Why you passed"
              className="h-7 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={!why.trim()}>
              Save
            </Button>
          </form>
        </div>
      )}
    </li>
  );
}

function Message({ m }: { m: ConsultMessage }) {
  if (m.role === "user")
    return <p className="self-end max-w-[85%] rounded-lg bg-primary text-primary-foreground px-3 py-2 leading-snug">{m.text}</p>;
  return (
    <div className="space-y-2">
      <p className="leading-snug">
        {m.text}
        {m.source && <span className="ml-1.5 text-[11px] text-muted-foreground">· {m.source === "Claude" ? "Claude" : "built-in"}</span>}
      </p>
      {!!m.recs?.length && (
        <ul className="flex flex-col gap-2">
          {m.recs.map((r) => (
            <Rec key={r.id} msgId={m.id} rec={r} />
          ))}
        </ul>
      )}
    </div>
  );
}

// Where things stand: the current step's checks for a video, the pipeline otherwise.
function Status({ state }: PageProps) {
  const { helpers: h, model: M, assist: A, library: L } = store();
  const { page, v } = h.consultPage();
  if (!v) {
    const active = state.s.videos.filter((x) => !x.archived);
    const live = active.filter((x) => M.phase(x) !== "Posted").length;
    const ideas = state.s.bank.filter((c) => !c.archived).length;
    return (
      <p className="text-xs text-muted-foreground">
        {live} in progress · {active.length - live} posted · {ideas} ideas
      </p>
    );
  }
  const checks = M.checks(v);
  const done = Object.values(checks).filter(Boolean).length;
  const f = L.formatOf(v);
  return (
    <details className="group">
      <summary className="cursor-pointer text-xs text-muted-foreground list-none flex items-center justify-between gap-2">
        <span className="truncate">
          {v.contentFormat || "Short video"} · {page} · next: {M.nextStep(v).label}
        </span>
        <span className="shrink-0 font-medium text-primary">
          {done}/{Object.keys(checks).length} ready
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        {page === "Plan" && <CheckList report={A.planCheck(v)} kind="plan" />}
        {page === "Make" && <CheckList report={A.scriptCheck(v)} kind="script" />}
        {page !== "Plan" && page !== "Make" && (
          <ul className="flex flex-col gap-1.5">
            {Object.entries(checks)
              .filter(([name]) => f.production || !["filmed", "edited"].includes(name))
              .map(([name, ok]) => (
                <li key={name} className="flex items-center gap-2">
                  {ok ? <CheckCircle2 className="size-4 text-[var(--good)]" /> : <Circle className="size-4 text-muted-foreground" />}
                  {name === "filmed" ? f.doneLabel.replace("Mark ", "").replace(/^./, (c) => c.toUpperCase()) : readyNames[name] || name}
                </li>
              ))}
          </ul>
        )}
      </div>
    </details>
  );
}

export function Consultant({ state }: PageProps) {
  const api = store();
  const { UI } = state;
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const log = api.helpers.readLog();
  const live = UI.sample ? api.helpers.liveConsult() : null;
  const { page, v } = api.helpers.consultPage();
  const busy = UI.busy === "consult";
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [log.length, busy, page]);
  const send = () => {
    if (!text.trim() || UI.busy) return;
    api.setField("ui.consultInput", text);
    api.dispatch("consultAsk");
    setText("");
  };
  if (!UI.consultOpen)
    return (
      <Button
        className="fixed bottom-4 right-4 z-30 shadow-lg xl:static xl:m-3 xl:shadow-none no-print"
        onClick={() => api.dispatch("consultOpen")}
        aria-label="Open consultant"
      >
        <Sparkles />
        <span className="xl:hidden">Consultant</span>
      </Button>
    );
  return (
    <aside
      aria-label="Consultant"
      className="no-print fixed inset-y-0 right-0 z-30 w-[360px] max-w-full shadow-xl xl:shadow-none xl:static xl:z-auto xl:w-auto xl:sticky xl:top-0 h-screen border-l bg-[var(--ai-surface)] flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
        <div className="ai-label">
          <Sparkles className="size-3.5" />
          Consultant
          <span className="font-normal text-muted-foreground">· {v ? v.title || "This video" : page}</span>
        </div>
        <div className="flex items-center">
          {log.length > 0 && (
            <Button variant="ghost" size="icon-sm" aria-label="Clear this chat" title="Clear this chat" onClick={() => api.dispatch("consultClear")}>
              <RotateCcw />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" aria-label="Close consultant" onClick={() => api.dispatch("consultOpen")}>
            <PanelRightClose />
          </Button>
        </div>
      </div>
      <div className="px-4 pb-3 border-b">
        <Status state={state} />
      </div>
      {!UI.sample ? (
        <div className="p-4 space-y-3">
          <p className="text-muted-foreground leading-snug">
            Suggestions are off. Everything still works by hand; the checklist above keeps track of what's left.
          </p>
          <Button variant="outline" size="sm" onClick={() => api.dispatch("toggleAssist")}>
            Turn suggestions on
          </Button>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4" aria-live="polite">
            {log.map((m) => (
              <Message key={m.id} m={m} />
            ))}
            {live && <Message m={live} />}
            {busy && (
              <p className="text-muted-foreground flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Claude is thinking…
              </p>
            )}
            <div ref={end} />
          </div>
          <div className="border-t p-3 space-y-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              disabled={!!UI.busy}
              onClick={() => api.dispatch("consultRefresh")}
            >
              <Sparkles />
              {api.helpers.canAskClaude() ? "Ask Claude about this page" : "Suggest for this page"}
            </Button>
            <form
              className="flex gap-2 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
                maxLength={500}
                placeholder={v ? "Ask about this video, or ask for other options" : "Ask what to work on next"}
                aria-label="Message the consultant"
                className="min-h-0 resize-none bg-card"
              />
              <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim() || !!UI.busy}>
                <Send />
              </Button>
            </form>
          </div>
        </>
      )}
    </aside>
  );
}
