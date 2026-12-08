import React, { useState } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Italic,
  Underline,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Save,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./ui/dialog";
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip";
import { Toggle } from "./ui/toggle";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Alert, AlertDescription } from "./ui/alert";
import { Separator } from "./ui/separator";
import { Choice, store } from "./shared";
export function IdeaEditor({ draft }: { draft: IdeaDraft }) {
  const [title, setTitle] = useState(draft.title || ""),
    [type, setType] = useState(draft.ideaType || "Idea"),
    [notes, setNotes] = useState(draft.notes || ""),
    [error, setError] = useState("");
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: false }),
    ],
    content: draft.description || {
      type: "doc",
      content: [
        {
          type: "paragraph",
          ...(draft.legacyText
            ? { content: [{ type: "text", text: draft.legacyText }] }
            : {}),
        },
      ],
    },
    editorProps: {
      attributes: {
        class: "rich-content",
        role: "textbox",
        "aria-label": "Description",
        "aria-multiline": "true",
      },
    },
  });
  const state =
    useEditorState({
      editor,
      selector: ({ editor: e }) =>
        e
          ? {
              bold: e.isActive("bold"),
              italic: e.isActive("italic"),
              underline: e.isActive("underline"),
              heading: e.isActive("heading"),
              bulletList: e.isActive("bulletList"),
              orderedList: e.isActive("orderedList"),
              blockquote: e.isActive("blockquote"),
              undo: e.can().undo(),
              redo: e.can().redo(),
            }
          : {},
    }) || {};
  const controls: [
    string,
    import("lucide-react").LucideIcon,
    (
      | "bold"
      | "italic"
      | "underline"
      | "heading"
      | "bulletList"
      | "orderedList"
      | "blockquote"
    ),
    (
      c: import("@tiptap/core").ChainedCommands,
    ) => import("@tiptap/core").ChainedCommands,
  ][] = [
    ["Bold", Bold, "bold", (c) => c.toggleBold()],
    ["Italic", Italic, "italic", (c) => c.toggleItalic()],
    ["Underline", Underline, "underline", (c) => c.toggleUnderline()],
    ["Heading", Heading2, "heading", (c) => c.toggleHeading({ level: 2 })],
    ["Bulleted list", List, "bulletList", (c) => c.toggleBulletList()],
    ["Numbered list", ListOrdered, "orderedList", (c) => c.toggleOrderedList()],
    ["Quote", Quote, "blockquote", (c) => c.toggleBlockquote()],
  ];
  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!editor) return;
    if (!title.trim()) {
      setError("Enter a title for this idea.");
      return;
    }
    try {
      store().saveIdea({
        ...draft,
        title,
        notes,
        ideaType: type,
        description: editor.getJSON(),
        descriptionText: editor.getText(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this idea.");
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) store().closeEditor();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{draft.id ? "Edit idea" : "Add idea"}</DialogTitle>
          <DialogDescription>
            Give your idea a title and room to grow.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="idea-title">Title</Label>
            <Input
              id="idea-title"
              value={title}
              maxLength={300}
              autoFocus
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value.trim()) setError("");
              }}
              aria-invalid={!!error}
            />
          </div>
          <Choice
            label="Idea Type"
            value={type}
            options={["Idea", "Analogy", "Series"]}
            onChange={(value) => {
              if (value === "Idea" || value === "Analogy" || value === "Series")
                setType(value);
            }}
          />
          <p className="text-xs text-muted-foreground">
            {type === "Series"
              ? "Plan a collection of related videos. Individual episode management is coming later."
              : type === "Analogy"
                ? "Connect your topic to a familiar concept or experience."
                : "A topic or starting point for an individual video."}
          </p>
          <div className="space-y-2">
            <Label>Description</Label>
            <div className="border rounded-lg overflow-hidden bg-card">
              <div
                role="toolbar"
                aria-label="Description formatting"
                className="flex flex-wrap items-center gap-0.5 border-b p-1.5 bg-muted/40"
              >
                {controls.map(([label, Icon, mark, command]) => (
                  <Tooltip key={mark}>
                    <TooltipTrigger asChild>
                      <Toggle
                        size="sm"
                        className="size-8 p-0"
                        pressed={!!state[mark]}
                        aria-label={label}
                        onMouseDown={(e) => e.preventDefault()}
                        onPressedChange={() =>
                          editor && command(editor.chain().focus()).run()
                        }
                      >
                        <Icon className="size-4" />
                      </Toggle>
                    </TooltipTrigger>
                    <TooltipContent>{label}</TooltipContent>
                  </Tooltip>
                ))}
                <Separator orientation="vertical" className="mx-1 h-5" />
                {(
                  [
                    ["Undo", Undo2, "undo"],
                    ["Redo", Redo2, "redo"],
                  ] as const
                ).map(([label, Icon, key]) => (
                  <Tooltip key={key}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={label}
                        disabled={!state[key]}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus()[key]().run()}
                      >
                        <Icon />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{label}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
              <EditorContent editor={editor} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="idea-notes">Notes and examples</Label>
            <Textarea
              id="idea-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Examples, references, and limitations of the comparison"
            />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => store().closeEditor()}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!editor}>
              <Save />
              Save idea
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
