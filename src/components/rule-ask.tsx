import React, { useState } from "react";
import { BookCheck } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { store } from "./shared";

// Shown when feedback reads like a standing rule. Nothing is added without a yes.
export function RuleAsk({ ask }: { ask: { text: string; from: string } }) {
  const [text, setText] = useState(ask.text);
  return (
    <div role="status" className="sticky top-2 z-20 mb-5 max-w-4xl rounded-xl border border-primary/30 bg-[color-mix(in_oklab,var(--primary)_6%,white)] shadow-md p-4 space-y-2 no-print">
      <p className="flex items-center gap-2 font-medium">
        <BookCheck className="size-4 text-primary" />
        Should this be a rule for all your content?
      </p>
      <p className="text-sm text-muted-foreground">
        From {ask.from}. If yes, every suggestion follows it from now on. You can edit or remove it in Account.
      </p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          store().dispatch("ruleAdd", text);
        }}
      >
        <Input value={text} maxLength={140} onChange={(e) => setText(e.target.value)} aria-label="Rule" className="flex-1 min-w-56 bg-card" />
        <Button type="submit" size="sm" disabled={!text.trim()}>
          Add as a rule
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => store().dispatch("ruleDismiss")}>
          Just this time
        </Button>
      </form>
    </div>
  );
}
