import React, { useEffect, useSyncExternalStore, useState } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { Button } from "./components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "./components/ui/alert-dialog";
import { Home, NewVideo, Bank, Videos, Search, Account, Team, SignIn } from "./pages";
import { VideoWorkspace } from "./video";
import { IdeaEditor } from "./components/idea-editor";
import { Consultant } from "./components/consultant";
import { RuleAsk } from "./components/rule-ask";
import { AiStatus, AiFailed } from "./components/ai-status";
import { Action, LinkButton, store } from "./components/shared";
import {
  Home as HomeIcon,
  Lightbulb,
  Columns3,
  Sparkles,
  Search as SearchIcon,
  Users,
  UserRound,
  Plus,
  Clapperboard,
  Cloud,
  CloudOff,
  Loader2,
  CheckCircle2,
  Menu,
  X,
} from "lucide-react";
const pages: Record<string, React.ComponentType<PageProps>> = {
  Home,
  New: NewVideo,
  Ideas: Bank,
  Videos,
  Search,
  Account,
  Team,
  video: VideoWorkspace,
};
export function App() {
  const api = store();
  const [menuOpen, setMenuOpen] = useState(false);
  useSyncExternalStore(api.subscribe, api.getSnapshot, api.getSnapshot);
  const state = api.read(),
    route = state.route[0] || "Home",
    Page = pages[route] || Home;
  // New video is its own AI flow (3 concepts), so the consultant stays out of the way there.
  const consult = route !== "New" && !state.connecting;
  useEffect(() => setMenuOpen(false), [route]);
  useEffect(() => {
    const v = state.s.videos.find((v) => v.id === state.route[1]);
    document.title =
      (route === "video"
        ? v?.title || "Video"
        : route === "New"
          ? "New video"
          : route) + " · Hookline";
  }, [
    route,
    state.route[1],
    state.s.videos.find((v) => v.id === state.route[1])?.title,
  ]);
  useEffect(() => {
    // Cmd+K / Ctrl+K opens search from anywhere.
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        location.hash = "Search";
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const n = state.noticeState;
    if (!n) {
      toast.dismiss("workspace-action");
      return;
    }
    const loading = n.kind === "info" && n.text.startsWith("Saving");
    const fn = loading
      ? toast.loading
      : n.kind === "error"
        ? toast.error
        : n.kind === "success"
          ? toast.success
          : toast;
    fn(n.text, {
      id: "workspace-action",
      duration:
        loading || n.kind === "error" ? Infinity : n.canUndo ? 8000 : 4000,
      action: n.canUndo
        ? {
            label: "Undo",
            onClick: (event) => {
              event.preventDefault();
              api.dispatch("undo");
            },
          }
        : undefined,
      onAutoClose: () => {
        if (api.read().noticeState === n) api.dismissNotice();
      },
      onDismiss: () => {
        if (api.read().noticeState === n) api.dismissNotice();
      },
    });
  }, [state.noticeState]);
  // Signed out on the hosted app: only the sign-in screen, nothing that looks like a workspace.
  // (Opening the built files directly, as the tests do, keeps the local preview.)
  if (!state.cloud && typeof location !== "undefined" && location.protocol !== "file:")
    return (
      <TooltipProvider delayDuration={300}>
        <main id="content" className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
          <div className="w-full max-w-md space-y-5">
            <div className="flex items-center gap-2 font-semibold text-lg tracking-tight">
              <span className="size-8 bg-primary text-white rounded-lg flex items-center justify-center">
                <Clapperboard className="size-4" />
              </span>
              Hookline
            </div>
            {state.connecting ? (
              <div className="flex items-center gap-3 py-10">
                <Loader2 className="size-5 animate-spin text-primary" />
                <p>Signing you in…</p>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <h1 className="text-2xl font-semibold">You're signed out</h1>
                  <p className="text-muted-foreground">Sign in to open your workspace. Nothing is shown or saved until you do.</p>
                </div>
                <SignIn state={state} />
              </>
            )}
          </div>
        </main>
        <Toaster position="bottom-center" closeButton visibleToasts={2} toastOptions={{ className: "text-sm" }} />
      </TooltipProvider>
    );
  return (
    <TooltipProvider delayDuration={300}>
      <a
        href="#content"
        className="skip"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip navigation
      </a>
      <div
        className={
          "min-h-screen md:grid md:grid-cols-[224px_minmax(0,1fr)] " +
          (!consult ? "" : state.UI.consultOpen ? "xl:grid-cols-[224px_minmax(0,1fr)_360px]" : "xl:grid-cols-[224px_minmax(0,1fr)_auto]")
        }
      >
        <aside className="border-b md:border-b-0 md:border-r bg-card md:sticky md:top-0 md:h-screen p-4 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <a
              href="#Home"
              className="flex items-center gap-2 px-2 py-2 font-semibold text-lg tracking-tight"
            >
              <span className="size-8 bg-primary text-white rounded-lg flex items-center justify-center">
                <Clapperboard className="size-4" />
              </span>
              Hookline
            </a>
            <Button
              className="md:hidden"
              variant="ghost"
              size="icon"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X /> : <Menu />}
            </Button>
          </div>
          <LinkButton
            to="New"
            primary
            icon={Plus}
            className="w-full h-9 hidden md:inline-flex"
          >
            New video
          </LinkButton>
          <a
            href="#Search"
            className="hidden md:flex h-9 items-center justify-between rounded-md border bg-background px-3 text-sm text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <SearchIcon className="size-4" />
              Search
            </span>
            <kbd className="text-xs">⌘K</kbd>
          </a>
          <nav
            aria-label="Main navigation"
            className={
              (menuOpen ? "grid" : "hidden") +
              " grid-cols-2 md:grid md:grid-cols-1 gap-1"
            }
          >
            {(
              [
                ["Home", HomeIcon, "Home"],
                ["Ideas", Lightbulb, "Ideas"],
                ["Videos", Columns3, "Videos"],
                ["Search", SearchIcon, "Search"],
              ] as const
            ).map(([label, Icon, to]) => (
              <Button
                key={to}
                asChild
                variant={route === to ? "secondary" : "ghost"}
                className={
                  (to === "Search" ? "md:hidden " : "") +
                  "justify-start px-3 " +
                  (route === to ? "text-primary" : "text-muted-foreground")
                }
              >
                <a
                  href={"#" + to}
                  aria-current={route === to ? "page" : undefined}
                >
                  <Icon />
                  {label}
                </a>
              </Button>
            ))}
          </nav>
          <div
            className={
              (menuOpen ? "block" : "hidden") +
              " md:block md:mt-auto space-y-1 border-t pt-3"
            }
          >
            <div className="md:hidden mb-3">
              <LinkButton to="New" primary icon={Plus}>
                New video
              </LinkButton>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              aria-pressed={state.UI.sample}
              onClick={() => api.dispatch("toggleAssist")}
            >
              <Sparkles />
              AI suggestions: {state.UI.sample ? "on" : "off"}
            </Button>
            <div className="px-3 pb-1 text-muted-foreground">
              <AiStatus state={state} compact />
            </div>
            <Button
              asChild
              variant={route === "Team" ? "secondary" : "ghost"}
              className="w-full justify-start text-muted-foreground"
            >
              <a href="#Team">
                <Users />
                Team
              </a>
            </Button>
            <Button
              asChild
              variant={route === "Account" ? "secondary" : "ghost"}
              className="w-full justify-start text-muted-foreground"
            >
              <a href="#Account">
                <UserRound />
                {state.cloud ? "Account" : "Sign in"}
              </a>
            </Button>
            <div className="px-3 pt-4 space-y-2 text-xs text-muted-foreground">
              <p className="font-medium">{api.config.name}</p>
              <div role="status" className="flex items-center gap-2">
                {state.cloud ? (
                  state.pending ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : state.failed ? (
                    <CloudOff className="size-3" />
                  ) : (
                    <Cloud className="size-3" />
                  )
                ) : (
                  <UserRound className="size-3" />
                )}
                {state.cloud
                  ? state.failed
                    ? "Save interrupted"
                    : state.pending
                      ? "Saving changes…"
                      : "Shared workspace · Synced"
                  : "Local preview"}
              </div>
              {state.failed && <Action act="retrySync">Retry save</Action>}
            </div>
          </div>
        </aside>
        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 px-4 py-6 sm:p-8 lg:px-10 lg:py-9 max-w-[1600px] w-full mx-auto"
        >
          {state.connecting ? (
            <div className="flex items-center gap-3 py-16 justify-center">
              <Loader2 className="size-5 animate-spin text-primary" />
              <h1>Opening workspace…</h1>
            </div>
          ) : (
            <>
            {state.UI.aiFailed && <AiFailed failed={state.UI.aiFailed} />}
            {state.UI.ruleAsk && <RuleAsk key={state.UI.ruleAsk.text} ask={state.UI.ruleAsk} />}
            <ErrorBoundary
              area={"page " + route}
              key={route === "video" ? state.route.slice(0, 3).join("/") : route}
            >
              <Page state={state} />
            </ErrorBoundary>
            </>
          )}
        </main>
        {consult && (
          <ErrorBoundary area="consultant" key={"consult-" + state.route.slice(0, 2).join("/")}>
            <Consultant state={state} />
          </ErrorBoundary>
        )}
      </div>
      {state.editorDraft && (
        <IdeaEditor
          key={state.editorDraft.id || "new"}
          draft={state.editorDraft}
        />
      )}
      <AlertDialog
        open={!!state.confirmation}
        onOpenChange={(open) => {
          if (!open) api.cancelConfirmation();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace script structure?</AlertDialogTitle>
            <AlertDialogDescription>
              This replaces the current beats with the selected approach. You
              can undo the change afterward.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current beats</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                api.dispatch("confirmApproach", state.confirmation!.id)
              }
            >
              Replace structure
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Toaster
        position="bottom-center"
        closeButton
        visibleToasts={2}
        toastOptions={{ className: "text-sm" }}
      />
    </TooltipProvider>
  );
}
class ErrorBoundary extends React.Component<
  React.PropsWithChildren<{ area?: string }>,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Hookline] " + (this.props.area || "app") + " crashed:", error, info.componentStack);
  }
  render() {
    // A page crash keeps the sidebar and the rest of the app working.
    if (this.state.error && this.props.area)
      return (
        <div className="max-w-lg space-y-3" role="alert">
          <h1 className="text-xl font-semibold">This page hit a problem</h1>
          <p className="text-muted-foreground">
            Your work is saved. Try again, or go to another page from the sidebar. Details are in the browser console.
          </p>
          <div className="flex gap-2">
            <Button onClick={() => this.setState({ error: null })}>Try again</Button>
            <Button variant="outline" onClick={() => location.reload()}>
              Reload
            </Button>
          </div>
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap">{this.state.error.message}</pre>
        </div>
      );
    return this.state.error ? (
      <div className="max-w-lg m-8 space-y-4">
        <h1 className="text-xl font-semibold">This screen could not load</h1>
        <p>Your saved workspace is still available. Reload to try again.</p>
        <Button onClick={() => location.reload()}>Reload workspace</Button>
        <pre className="text-xs text-muted-foreground">
          {this.state.error.message}
        </pre>
      </div>
    ) : (
      this.props.children
    );
  }
}
if (typeof document !== "undefined" && document.getElementById("root"))
  createRoot(document.getElementById("root")!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
