import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import React, { useId } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "./ui/select";
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip";
import {
  Plus,
  ArrowRight,
  Archive,
  Trash2,
  Check,
  RefreshCw,
  Pin,
  Save,
  Film,
  Send,
  Printer,
  ArrowUp,
  ArrowDown,
  Undo2,
  Sparkles,
  Pencil,
  Users,
  LogOut,
  Mail,
  LayoutList,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Eye,
  Scissors,
  Subtitles,
  Video,
} from "lucide-react";
export const store = () => window.HooklineStore;
export const icons: Record<string, import("lucide-react").LucideIcon> = {
  capture: Plus,
  editIdea: Pencil,
  develop: Video,
  archiveIdea: Archive,
  archiveVideo: Archive,
  discard: Trash2,
  removeBeat: Trash2,
  save: Save,
  pin: Pin,
  generate: Sparkles,
  rehook: RefreshCw,
  draftEmpty: Sparkles,
  beatDraft: RefreshCw,
  captionSet: Sparkles,
  coverSet: Sparkles,
  accept: Check,
  acceptAll: Check,
  addBeat: Plus,
  up: ArrowUp,
  down: ArrowDown,
  film: Film,
  edit: Scissors,
  subs: Subtitles,
  post: Send,
  print: Printer,
  undo: Undo2,
  restore: Undo2,
  team: Users,
  logout: LogOut,
  invite: Send,
  emailLink: Mail,
  startVideo: Plus,
  riff: Sparkles,
  libraryShot: Plus,
  shotDone: Check,
};
type ButtonProps = React.ComponentProps<typeof Button>;
type ActionProps = Omit<ButtonProps, "id" | "children"> & {
  act: string;
  id?: string | number;
  children: React.ReactNode;
  icon?: import("lucide-react").LucideIcon;
  iconOnly?: boolean;
};
type LinkProps = Omit<ButtonProps, "children"> & {
  to: string;
  children: React.ReactNode;
  primary?: boolean;
  icon?: import("lucide-react").LucideIcon;
};
type SectionProps = {
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
};
type FieldProps = {
  label: string;
  path: string;
  value?: string | number;
  type?: React.HTMLInputTypeAttribute | "area";
  placeholder?: string;
  min?: string;
  max?: string;
};
type ChoiceProps = { label: string; value?: string; options: string[] } & (
  | { path: string; onChange?: never }
  | { path?: never; onChange: (value: string) => void }
);
export function Action({
  act,
  id = "",
  children,
  icon,
  iconOnly = false,
  variant = "outline",
  ...props
}: ActionProps) {
  const Icon = icon || icons[act];
  const button = (
    <Button
      type="button"
      variant={variant}
      size={iconOnly ? "icon-sm" : "sm"}
      aria-label={iconOnly ? String(children) : undefined}
      onClick={() => store().dispatch(act, String(id))}
      {...props}
    >
      {Icon && <Icon />}
      {!iconOnly && children}
    </Button>
  );
  return iconOnly ? (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  ) : (
    button
  );
}
export function LinkButton({
  to,
  children,
  primary = false,
  icon: Icon,
  ...props
}: LinkProps) {
  return (
    <Button
      variant={primary ? "default" : "outline"}
      size="sm"
      asChild
      {...props}
    >
      <a href={"#" + to}>
        {Icon && <Icon />}
        {children}
      </a>
    </Button>
  );
}
export function Header({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">{title}</h1>
      </div>
      <div className="row no-print">{children}</div>
    </header>
  );
}
export function Section({
  title,
  description,
  children,
  className = "",
}: SectionProps) {
  return (
    <Card className={"gap-5 py-5 shadow-none " + className}>
      {title && (
        <CardHeader className="px-5 gap-1.5">
          <CardTitle className="text-base font-semibold">
            <h2>{title}</h2>
          </CardTitle>
          {description && <p className="muted">{description}</p>}
        </CardHeader>
      )}
      {children && (
        <CardContent className="px-5 space-y-5">{children}</CardContent>
      )}
    </Card>
  );
}
export function Field({
  label,
  path,
  value,
  type = "text",
  ...props
}: FieldProps) {
  const id = useId();
  const Component = type === "area" ? Textarea : Input;
  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Component
        id={id}
        type={type === "area" ? undefined : type}
        value={value ?? ""}
        onChange={(e) => store().setField(path, e.target.value)}
        {...props}
      />
    </div>
  );
}
export function Choice({ label, path, value, options, onChange }: ChoiceProps) {
  const id = useId();
  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || "__empty"}
        onValueChange={(v) =>
          onChange
            ? onChange(v === "__empty" ? "" : v)
            : store().setField(path!, v === "__empty" ? "" : v)
        }
      >
        <SelectTrigger id={id} className="w-full bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem value={o || "__empty"} key={o}>
              {o || "Choose…"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function Tag({ children }: React.PropsWithChildren) {
  return (
    <Badge variant="secondary" className="font-medium">
      {children}
    </Badge>
  );
}
export function Empty({ children }: React.PropsWithChildren) {
  return <p className="empty">{children}</p>;
}
export function IdeaStart({ idea }: { idea: Idea }) {
  const existing = store()
    .read()
    .s.videos.find((v) => v.ideaId === idea.id && !v.archived);
  return existing ? (
    <LinkButton to={store().helpers.openVideo(existing)} icon={ArrowRight}>
      Open video
    </LinkButton>
  ) : (
    <Action act="develop" id={idea.id}>
      New video
    </Action>
  );
}
export function Audit({ item }: { item: Video | Idea }) {
  return item._audit ? (
    <p className="text-xs text-muted-foreground">
      Created by {item._audit.creator || item._audit.createdBy} · Last edited by{" "}
      {item._audit.editor || item._audit.updatedBy}
    </p>
  ) : null;
}

export function OverflowMenu({
  label,
  items,
}: {
  label: string;
  items: {
    label: string;
    act?: string;
    id?: string | number;
    to?: string;
    disabled?: boolean;
  }[];
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="relative z-10 shrink-0"
              aria-label={label}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            disabled={item.disabled}
            onSelect={() => {
              if (item.to) location.hash = item.to;
              else if (item.act)
                store().dispatch(item.act, String(item.id ?? ""));
            }}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AiLabel({ children }: React.PropsWithChildren) {
  return (
    <p className="ai-label">
      <Sparkles className="size-3.5" aria-hidden="true" />
      {children}
    </p>
  );
}
const statusIcon: Record<CheckStatus, React.ReactNode> = {
  good: <Check className="size-4 shrink-0 text-[var(--good)]" aria-label="Done" />,
  warn: (
    <span className="w-4 shrink-0 text-center font-bold text-[var(--warn)]" aria-label="Could be better">
      !
    </span>
  ),
  todo: (
    <span className="w-4 shrink-0 text-center font-bold text-muted-foreground" aria-label="To do">
      ○
    </span>
  ),
};
// Renders a plan or script check. Each fixable item gets one apply button.
export function CheckList({
  report,
  kind,
}: {
  report: CheckReport;
  kind: "plan" | "script" | "review";
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="space-y-0">
        <p className="text-base font-semibold">{report.verdict}</p>
        {report.summary && <p className="muted">{report.summary}</p>}
      </div>
      <ul className="flex flex-col gap-2">
        {report.items.map((item) => (
          <li
            key={item.id}
            className={
              "flex gap-2 leading-snug " +
              (item.status === "warn" && item.fix
                ? "rounded-lg border bg-card p-2.5"
                : "")
            }
          >
            {statusIcon[item.status]}
            <div className="min-w-0 space-y-1">
              <p className={item.status === "good" ? "" : "font-medium"}>{item.text}</p>
              {item.detail && <p className="text-muted-foreground">{item.detail}</p>}
              {item.fix?.value && item.fix.field?.startsWith("v.") && (
                <p className="text-muted-foreground">Try: “{item.fix.value}”</p>
              )}
              {item.fix && (
                <Action
                  act="applyFix"
                  id={kind + "|" + item.id}
                  variant={item.status === "warn" ? "default" : "outline"}
                  icon={Check}
                >
                  {item.fix.label}
                </Action>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
