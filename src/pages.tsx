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
  IdeaStart,
  OverflowMenu,
  Audit,
  store,
} from "./components/shared";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Alert, AlertDescription } from "./components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableCaption,
} from "./components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs";
import {
  Plus,
  ArrowRight,
  ArrowLeft,
  CalendarDays,
  Columns3,
  List,
  Users,
  User,
  CheckCircle2,
  AlertCircle,
  Mail,
  LogIn,
  Sparkles,
  Pin,
  ChevronLeft,
  ChevronRight,
  Search as SearchIcon,
} from "lucide-react";
export function Home({ state }: PageProps) {
  const { s, UI } = state,
    { helpers: h, model: M } = store();
  const active = s.videos
    .filter(
      (v) =>
        !v.archived &&
        M.stage(v) !== "Posted" &&
        (UI.person === "Team" || (v.assignee || "You") === h.editingAs()),
    )
    .sort((a, b) => h.priority(a).localeCompare(h.priority(b)));
  const week = h.days(0),
    scheduled = s.videos
      .filter((v) => !v.archived)
      .flatMap((v) => v.platforms.map((p) => h.schedule(v, p).slot))
      .filter(
        (d): d is string =>
          !!d &&
          d.slice(0, 10) >= h.dayKey(week[0]) &&
          d.slice(0, 10) <= h.dayKey(week[6]),
      );
  return (
    <>
      <Header eyebrow="Your workspace at a glance" title="Up next">
        <Action act="person" icon={UI.person === "Team" ? Users : User}>
          {UI.person === "Team" ? "Whole team" : "Assigned to me"}
        </Action>
        <LinkButton to="New" primary icon={Plus}>
          New
        </LinkButton>
      </Header>
      <div className="two-columns">
        <div className="stack">
          <Section title="Pipeline">
            {active.map((v) => (
              <a
                key={v.id}
                href={"#" + h.openVideo(v, h.nextTab(v))}
                className="flex items-center gap-4 rounded-lg p-3 -mx-2 hover:bg-muted transition-colors"
              >
                <span className="size-10 rounded-lg bg-accent flex items-center justify-center shrink-0">
                  <ArrowRight className="size-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium">{h.titleOf(v)}</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {v.blocked || M.stage(v)} · {v.assignee || "You"}
                  </p>
                </div>
                <Tag>{h.nextTab(v)}</Tag>
              </a>
            ))}
            {!active.length && <Empty>No active videos.</Empty>}
            <LinkButton to="Pipeline" icon={ArrowRight}>
              Open pipeline
            </LinkButton>
          </Section>
          <Section title="Idea bank">
            {s.bank
              .filter(
                (c) => !c.archived && !s.videos.some((v) => v.ideaId === c.id),
              )
              .slice(0, 3)
              .map((c) => (
                <div className="list-row" key={c.id}>
                  <span>{c.title}</span>
                  <IdeaStart idea={c} />
                </div>
              ))}
            <LinkButton to="Ideabank">Browse ideas</LinkButton>
          </Section>
        </div>
        <div className="stack">
          <Section title="This week">
            <div className="grid grid-cols-7 gap-1">
              {week.map((d) => (
                <div
                  className={
                    "text-center rounded-lg py-3 " +
                    (h.dayKey(d) === h.dayKey(new Date())
                      ? "bg-accent text-primary"
                      : "bg-muted/50")
                  }
                  key={h.dayKey(d)}
                >
                  <p className="text-xs mb-2">
                    {d.toLocaleDateString("en", { weekday: "narrow" })}
                  </p>
                  <p className="font-semibold">{d.getDate()}</p>
                  <span
                    className={
                      "mx-auto mt-2 block size-1 rounded-full " +
                      (scheduled.some((t) => t.startsWith(h.dayKey(d)))
                        ? "bg-primary"
                        : "bg-border")
                    }
                  />
                </div>
              ))}
            </div>
            <p className="muted">{scheduled.length} deliverables scheduled</p>
            <LinkButton to="Calendar" icon={CalendarDays}>
              Open calendar
            </LinkButton>
          </Section>
          <Section title="Pipeline by stage">
            {M.stages.map((st) => (
              <div
                key={st}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-muted-foreground">{st}</span>
                <Tag>
                  {
                    s.videos.filter((v) => !v.archived && M.stage(v) === st)
                      .length
                  }
                </Tag>
              </div>
            ))}
          </Section>
        </div>
      </div>
    </>
  );
}
export function NewVideo({ state }: PageProps) {
  const { s, UI } = state,
    { model: M, helpers: h } = store();
  return (
    <>
      <Header eyebrow="Start a video" title="New" />
      <div className="stack">
        <Section
          title="What is your video about?"
          description="Enter a working title to start planning. Your video will appear in Pipeline."
        >
          <Field label="Working title" path="ui.newTitle" value={UI.newTitle} />
          <div className="row">
            <Action act="startVideo" variant="default">
              Start video
            </Action>
            <LinkButton to="Ideabank">Choose from idea bank</LinkButton>
          </div>
        </Section>
        <Section
          title="Need a starting point?"
          description="Choose topics to influence the sample suggestions. AI generation is not connected in this preview."
        >
          <div className="row">
            {M.domains.map((d, i) => (
              <Action
                key={d}
                act="weight"
                id={i}
                variant={s.weights[i] ? "secondary" : "outline"}
              >
                {d}
                {s.weights[i] ? ` · ${s.weights[i]}` : ""}
              </Action>
            ))}
          </div>
          <div className="field-grid">
            <Choice
              label="Goal"
              path="s.goal"
              value={s.goal}
              options={["Shares", "Saves", "Comments", "Follows"]}
            />
            <Field label="Topic or inspiration" path="s.seed" value={s.seed} />
          </div>
          <Field
            label="Direction for suggestions"
            path="s.steer"
            value={s.steer}
          />
          <div className="row">
            {UI.sample && (
              <Action act="generate" variant="default">
                Suggest 6 sample ideas
              </Action>
            )}
            <Action act="samples">
              {UI.sample ? "Hide suggestions" : "Show suggestions"}
            </Action>
          </div>
        </Section>
        {UI.sample && (
          <>
            <h2 className="text-lg font-semibold">Suggested ideas</h2>
            <div className="cards">
              {s.concepts.map((c) => (
                <Section key={c.id}>
                  <div className="copy-group">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold">{c.title}</h3>
                      <OverflowMenu
                        label={"Actions for " + c.title}
                        items={[
                          {
                            label: s.bank.some(
                              (x) => x.id === c.id && !x.archived,
                            )
                              ? "Saved to idea bank"
                              : "Save to idea bank",
                            act: "save",
                            id: c.id,
                            disabled: s.bank.some(
                              (x) => x.id === c.id && !x.archived,
                            ),
                          },
                          {
                            label: c.pinned
                              ? "Unpin suggestion"
                              : "Pin suggestion",
                            act: "pin",
                            id: c.id,
                          },
                          {
                            label: "Discard suggestion",
                            act: "discard",
                            id: c.id,
                          },
                        ]}
                      />
                    </div>
                    <p className="muted">{c.angle}</p>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium">
                      Hook options
                    </summary>
                    <div className="space-y-2 mt-3 text-muted-foreground">
                      {(c.hooks || h.hooks(c)).slice(0, 3).map((t) => (
                        <p key={t}>{t}</p>
                      ))}
                    </div>
                  </details>
                  <div className="row">
                    <IdeaStart idea={c} />
                    <div className="ml-auto row">
                      <Tag>{c.domain}</Tag>
                      {c.pinned && (
                        <span className="text-xs text-muted-foreground">
                          Pinned
                        </span>
                      )}
                    </div>
                  </div>
                </Section>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
export function Bank({ state }: PageProps) {
  const { s, UI } = state,
    h = store().helpers;
  const ideas = [...s.bank, ...s.analogies].filter(
    (c) =>
      !c.archived &&
      (UI.bank === "All types" || h.ideaType(c) === UI.bank) &&
      (c.title + " " + h.ideaDescription(c))
        .toLowerCase()
        .includes(UI.filter.toLowerCase()),
  );
  return (
    <>
      <Header
        eyebrow="Collect now. Create when you’re ready."
        title="Idea bank"
      >
        <Action act="capture" variant="default">
          Add idea
        </Action>
      </Header>
      <div className="grid sm:grid-cols-[200px_1fr] gap-4 mb-6">
        <Choice
          label="Idea Type"
          path="ui.bank"
          value={UI.bank}
          options={["All types", "Idea", "Analogy", "Series"]}
        />
        <Field
          label="Search"
          path="ui.filter"
          value={UI.filter}
          placeholder="Search titles and descriptions…"
        />
      </div>
      <div className="cards">
        {ideas.map((c) => {
          const linked = s.videos.find((v) => v.ideaId === c.id && !v.archived);
          const target = linked ? h.openVideo(linked) : undefined;
          return (
            <Section
              key={c.id}
              className="relative py-3 [&>[data-slot=card-content]]:px-3 [&>[data-slot=card-content]]:space-y-2 hover:border-primary/40 transition-colors"
            >
              <div className="space-y-0">
                <div className="pr-10">
                  <h2 className="text-base font-semibold leading-snug break-words">
                    {target ? (
                      <a
                        href={"#" + target}
                        className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 after:rounded-xl"
                        aria-label={"Open video: " + c.title}
                      >
                        {c.title}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2"
                        onClick={() => store().dispatch("editIdea", c.id)}
                        aria-label={"Edit idea: " + c.title}
                      >
                        {c.title}
                      </button>
                    )}
                  </h2>
                  <div className="absolute right-2 top-2">
                    <OverflowMenu
                      label={"Actions for " + c.title}
                      items={[
                        { label: "Edit idea", act: "editIdea", id: c.id },
                        ...(target
                          ? [{ label: "Open video", to: target }]
                          : h.ideaType(c) === "Analogy"
                            ? [
                                {
                                  label: "Use for suggestions",
                                  act: "riff",
                                  id: c.id,
                                },
                              ]
                            : [
                                {
                                  label: "New video",
                                  act: "develop",
                                  id: c.id,
                                },
                              ]),
                        { label: "Archive idea", act: "archiveIdea", id: c.id },
                      ]}
                    />
                  </div>
                </div>
                <div className="rich-content prose-preview leading-snug pointer-events-none">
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
              <div className="pointer-events-none">
                <Tag>{h.ideaType(c)}</Tag>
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
    </>
  );
}
export function Pipeline({ state }: PageProps) {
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
  return (
    <>
      <Header eyebrow="From first thought to published video" title="Pipeline">
        <Action act="view" icon={UI.list ? Columns3 : List}>
          {UI.list ? "Board view" : "List view"}
        </Action>
        <LinkButton to="New" primary icon={Plus}>
          New
        </LinkButton>
      </Header>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Choice
          label="Domain"
          path="ui.domain"
          value={UI.domain}
          options={["All", ...M.domains]}
        />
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
          options={["All", ...Object.keys(M.structures)]}
        />
        <Field label="Assignee" path="ui.owner" value={UI.owner} />
      </div>
      <div className={UI.list ? "stack" : "overflow-x-auto pb-4"}>
        <div className={UI.list ? "stack" : "flex gap-4 min-w-max"}>
          {M.stages.map((stage) => (
            <section
              key={stage}
              className={
                UI.list
                  ? "rounded-xl border p-4"
                  : "w-64 rounded-xl bg-muted/70 p-3"
              }
            >
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-sm font-medium">{stage}</h2>
                <Tag>{videos.filter((v) => M.stage(v) === stage).length}</Tag>
              </div>
              <div className="stack">
                {videos
                  .filter((v) => M.stage(v) === stage)
                  .map((v) => (
                    <a
                      key={v.id}
                      href={"#" + h.openVideo(v, h.nextTab(v))}
                      className="rounded-lg border bg-card p-4 shadow-xs hover:border-primary/50 transition-colors"
                    >
                      <h3 className="font-medium leading-snug">
                        {h.titleOf(v)}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        {v.domain} · {v.assignee || "You"}
                      </p>
                      {v.blocked && (
                        <div className="mt-3">
                          <Tag>Blocked: {v.blocked}</Tag>
                        </div>
                      )}
                    </a>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
export function Calendar({ state }: PageProps) {
  const { s } = state,
    { model: M, helpers: h } = store(),
    week = h.days(),
    videos = s.videos.filter((v) => !v.archived);
  return (
    <>
      <Header eyebrow="Publishing schedule" title="Calendar">
        <Action act="week" id="-1" icon={ChevronLeft} iconOnly>
          Previous week
        </Action>
        <Action act="week" id="0">
          Today
        </Action>
        <Action act="week" id="1" icon={ChevronRight} iconOnly>
          Next week
        </Action>
      </Header>
      <Section>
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
                    className="align-top h-24 max-w-40"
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
                          href={"#" + h.openVideo(v, "Package")}
                        >
                          {v.title}
                          {M.stages.indexOf(M.stage(v)) < 5 && (
                            <span className="block text-destructive mt-1">
                              At risk
                            </span>
                          )}
                        </a>
                      ))}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
      <div className="mt-5">
        <Section title="Ready, not scheduled">
          {videos
            .filter((v) => M.stage(v) === "Ready to post")
            .map((v) => (
              <div
                key={v.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", v.id)}
              >
                <LinkButton to={h.openVideo(v, "Package")}>
                  {v.title}
                </LinkButton>
                <p className="muted mt-2">
                  Drag to a platform and day, or open the package to set a time.
                </p>
              </div>
            ))}
          {!videos.some((v) => M.stage(v) === "Ready to post") && (
            <Empty>No finished packages waiting for a date.</Empty>
          )}
        </Section>
      </div>
    </>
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
