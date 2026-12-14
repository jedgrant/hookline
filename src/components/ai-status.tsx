import React from "react";
import { AlertTriangle, CircleCheck, Loader2, CircleSlash } from "lucide-react";
import { Button } from "./ui/button";
import { store } from "./shared";

// One line that always says whether Claude is actually in use, and why not.
export function AiStatus({ state, compact = false }: PageProps & { compact?: boolean }) {
  const api = store();
  const blocked = api.helpers.aiBlocked();
  const check = state.UI.aiCheck;
  const checking = check.state === "checking";
  const ok = !blocked && check.state === "ready";
  const fix = !state.cloud ? (
    <a href="#Account" className="text-primary font-medium">
      Sign in
    </a>
  ) : !state.UI.sample ? (
    <button type="button" className="text-primary font-medium" onClick={() => api.dispatch("toggleAssist")}>
      Turn on
    </button>
  ) : (
    <button type="button" className="text-primary font-medium" onClick={() => api.dispatch("checkAI")}>
      Check again
    </button>
  );
  return (
    <div role="status" className={"flex items-start gap-2 " + (compact ? "text-xs" : "text-sm")}>
      {checking ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
      ) : ok ? (
        <CircleCheck className="size-4 shrink-0 text-[var(--good)]" />
      ) : blocked ? (
        <CircleSlash className="size-4 shrink-0 text-[var(--warn)]" />
      ) : (
        <CircleCheck className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="leading-snug">
        {checking
          ? "Checking the connection to Claude…"
          : ok
            ? "Claude is connected."
            : blocked
              ? <>Claude isn't available: {blocked}. {fix}</>
              : <>Claude should be available. {fix}</>}
      </span>
    </div>
  );
}

// A Claude request failed. Nothing changed; the person decides what happens next.
export function AiFailed({ failed }: { failed: { act: string; reason: string } }) {
  const api = store();
  return (
    <div role="alert" className="sticky top-2 z-20 mb-5 max-w-4xl rounded-xl border border-amber-300 bg-amber-50 shadow-md p-4 space-y-2 no-print">
      <p className="flex items-center gap-2 font-medium">
        <AlertTriangle className="size-4 text-[var(--warn)]" />
        Claude couldn't help: {failed.reason}.
      </p>
      <p className="text-sm text-muted-foreground">Nothing was changed. Try again, or use the built-in templates (not AI).</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => api.dispatch("aiRetry")}>
          Try Claude again
        </Button>
        <Button size="sm" variant="outline" onClick={() => api.dispatch("aiLocal")}>
          Use built-in templates
        </Button>
        <Button size="sm" variant="ghost" onClick={() => api.dispatch("aiDismiss")}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
