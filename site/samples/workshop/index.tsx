import { Activity, AmountInput, AppearanceToggle, AppShell, Avatar, Badge, BarChart, Board, BoardCard, Button, Card, ChartHeader, CommandPalette, CommentBox, ConfirmDialog, DateInput, Delta, EmptyState, EventCalendar, Facts, Field, FieldRow, FilterBar, FilterSelect, Form, FormActions, FormSection, IconButton, Input, Kbd, Menu, MenuItem, MenuSeparator, MobileNav, PageHeader, Panel, PanelSection, Person, Progress, SearchInput, Segmented, Select, Sidebar, SidebarGroup, SidebarLink, Sparkline, Stat, StatGrid, SubmitButton, Switch, Table, Tag, TagPicker, Ticker, ToggleButton, TopBar, morph, toast, type BoardMove, type TableColumn } from "@bisel/react";
import { ArrowLeft, CalendarClock, CalendarDays, Check, Clock, Columns3, Hammer, LayoutDashboard, List, MoreHorizontal, Plus, Search, Settings2, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { ThemePanel } from "../../parts/theme-panel.js";
import { Mark } from "../../parts/mark.js";
import { SampleFrame } from "../../parts/sample.js";
import { events, jobs as start, stage, stages, tags, timbers, type Job, type Stage } from "./data.js";
import { Link } from "../../router.js";
import { useLocale } from "../../locale.js";

const places = [
  { id: "today", label: "Today", icon: <LayoutDashboard aria-hidden /> },
  { id: "jobs", label: "Jobs", icon: <Hammer aria-hidden /> },
  { id: "calendar", label: "Calendar", icon: <CalendarDays aria-hidden /> },
  { id: "settings", label: "Settings", icon: <Settings2 aria-hidden /> },
] as const;
type Place = (typeof places)[number]["id"];

const usePlace = (): Place => {
  const hash = useSyncExternalStore((changed) => (addEventListener("hashchange", changed), () => removeEventListener("hashchange", changed)), () => location.hash.slice(1), () => "");
  return places.find((place) => place.id === hash)?.id ?? "today";
};

const money = (amount: number) => `$${amount.toLocaleString("en-US")}`;
/** The same piece as a card and as a row, so one turns into the other. */
const Piece = ({ job }: { job: Job }) => <span className="inline-block max-w-full" style={{ viewTransitionName: `piece-${job.id}` }}>{job.piece}</span>;
const useDay = () => {
  const locale = useLocale();
  return (date: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
};
const place = (jobs: Job[], job: Job, to: BoardMove): Job[] => {
  const rest = jobs.filter((each) => each.id !== job.id);
  const at = to.before ? rest.findIndex((each) => each.id === to.before) : rest.length;
  return rest.toSpliced(at, 0, { ...job, stage: to.column as Stage, late: to.column === "delivered" ? false : job.late });
};

export default function Workshop() {
  const at = usePlace();
  const [jobs, setJobs] = useState(start);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState(false);
  const open = jobs.find((job) => job.id === openId) ?? null;
  const change = (id: string, to: Partial<Job>) => setJobs((now) => now.map((job) => (job.id === id ? { ...job, ...to } : job)));
  const move = (job: Job, to: BoardMove) => setJobs((now) => place(now, job, to));
  const props = { jobs, onOpen: setOpenId, onMove: move, onAdd: () => setAdding(true) };
  return (
    <SampleFrame slug="workshop" app>
      <AppShell
        className="h-full"
        skipLink={false}
        sidebar={
          <Sidebar
            header={<Link href="/" aria-label="Holt & Kane, back to Bisel" className="focus-ring flex items-center gap-3 rounded-item"><Mark /><span className="text-title font-semibold text-ink rail:hidden">Holt &amp; Kane</span></Link>}
            footer={<Link href="/components" className="focus-ring-inset flex h-9 items-center gap-3 overflow-hidden rounded-item px-2.5 text-body whitespace-nowrap text-ink-3 hover:bg-surface-3 hover:text-ink"><ArrowLeft aria-hidden className="size-4.5 shrink-0" /><span className="rail:hidden">Back to the docs</span></Link>}
          >
            <SidebarGroup label="Workshop">
              {places.slice(0, 3).map((each) => <SidebarLink key={each.id} href={`#${each.id}`} icon={each.icon} current={at === each.id} count={each.id === "jobs" ? jobs.filter((job) => job.stage !== "delivered").length : undefined}>{each.label}</SidebarLink>)}
            </SidebarGroup>
            <SidebarGroup label="Yours"><SidebarLink href="#settings" icon={places[3].icon} current={at === "settings"}>Settings</SidebarLink></SidebarGroup>
          </Sidebar>
        }
        topBar={
          <TopBar
            actions={
              <>
                <AppearanceToggle />
                <Menu label="Account" trigger={<button type="button" aria-label="Account" className="press focus-ring cursor-pointer rounded-full"><Avatar name="Maren Holt" decorative /></button>}>
                  <MenuItem href="#settings" icon={<Settings2 aria-hidden />}>Settings</MenuItem>
                  <MenuItem href="/" icon={<ArrowLeft aria-hidden />}>Back to Bisel</MenuItem>
                </Menu>
              </>
            }
          >
            <button type="button" onClick={() => setFinding(true)} className="press focus-ring raised flex h-control-md min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-control px-3.5 text-body text-ink-3 hover:bg-control-hover sm:max-w-72"><Search aria-hidden className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-start">Search jobs and pages</span><Kbd className="max-sm:hidden">⌘K</Kbd></button>
          </TopBar>
        }
        mobileNav={<MobileNav label="Main" items={places.map(({ id, ...each }) => ({ ...each, href: `#${id}`, current: at === id }))} />}
      >
        {at === "today" && <Today {...props} />}
        {at === "jobs" && <Jobs {...props} />}
        {at === "calendar" && <div className="grid grid-cols-[minmax(0,1fr)] gap-6"><PageHeader title="Calendar" /><EventCalendar month="2027-02-01" events={events(jobs).map((event) => (jobs.some((job) => job.id === event.id) ? { ...event, onSelect: () => setOpenId(event.id) } : event))} /></div>}
        {at === "settings" && <Settings />}
      </AppShell>
      <Details job={open} onClose={() => setOpenId(null)} onChange={(to) => open && change(open.id, to)} onDelete={(job) => { setOpenId(null); setJobs((now) => now.filter((each) => each.id !== job.id)); toast(`${job.piece} deleted`, { action: { label: "Undo", onSelect: () => setJobs((now) => [job, ...now]) } }); }} />
      <NewJob open={adding} onClose={() => setAdding(false)} onAdd={(job) => { setJobs((now) => [job, ...now]); setAdding(false); toast.good(`${job.piece} added`, { action: { label: "Open it", onSelect: () => setOpenId(job.id) } }); }} />
      <CommandPalette
        open={finding}
        onOpenChange={setFinding}
        placeholder="Go to a job or a page"
        commands={[
          { id: "new", label: "New job", group: "Do", icon: <Plus aria-hidden />, onSelect: () => setAdding(true) },
          ...places.map((each) => ({ id: each.id, label: each.label, group: "Pages", icon: each.icon, onSelect: () => { location.hash = each.id; } })),
          ...jobs.map((job) => ({ id: job.id, label: job.piece, detail: job.client, keywords: `${job.id} ${job.timber}`, group: "Jobs", onSelect: () => setOpenId(job.id) })),
        ]}
      />
    </SampleFrame>
  );
}

type PageProps = { jobs: Job[]; onOpen: (id: string) => void; onMove: (job: Job, to: BoardMove) => void; onAdd: () => void };
const AddButton = ({ onAdd }: { onAdd: () => void }) => <Button variant="primary" icon={<Plus aria-hidden />} onClick={onAdd}>New job</Button>;

function Today({ jobs, onOpen, onAdd }: PageProps) {
  const day = useDay();
  const quoted = jobs.filter((job) => job.stage === "quoted");
  const shop = jobs.filter((job) => job.stage === "shop");
  const next = jobs.filter((job) => job.stage !== "delivered").toSorted((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <PageHeader title="Good morning, Maren" description={shop.some((job) => job.late) ? "One job is late and the mill has the boards for it." : "Nothing is late."} actions={<AddButton onAdd={onAdd} />} />
      <StatGrid>
        <Stat label="Waiting for an answer" value={money(quoted.reduce((sum, job) => sum + job.price, 0))} note={`${quoted.length} quotes`} href="#jobs" />
        <Stat label="In the shop" value={money(shop.reduce((sum, job) => sum + job.price, 0))} note={`${shop.reduce((sum, job) => sum + job.hours, 0)} hours of work`} href="#jobs" />
        <Stat label="Enquiries, 12 weeks" value="47" note={<Delta value={0.09} />} aside={<Sparkline label="Rising since October" values={[3, 2, 4, 3, 5, 3, 4, 6, 4, 5, 7, 6]} />} />
      </StatGrid>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <ChartHeader title="Hours at the bench, by week" value="432" note={<Delta value={0.062}>on the six weeks before</Delta>} />
          <BarChart label="Hours each week, split between the bench and the office." stacked height={190} series={[{ name: "Bench" }, { name: "Office" }]} data={["W46", "W47", "W48", "W49", "W50", "W51"].map((label, index) => ({ label, values: [[62, 71, 68, 80, 74, 77][index], [14, 11, 16, 9, 13, 12][index]] }))} />
        </Card>
        <Card flush title="Due next">
          <ul className="divide-y divide-line">
            {next.map((job) => (
              <li key={job.id}><button type="button" onClick={() => onOpen(job.id)} className="focus-ring-inset flex w-full cursor-pointer items-center gap-4 px-5 py-3 text-start hover:bg-surface-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-body font-medium text-ink">{job.piece}</span><span className="block truncate text-small text-ink-3">{job.client}</span></span>
                {job.late ? <Badge tone="bad">Late</Badge> : <span className="shrink-0 text-small text-ink-2 tabular-nums">{day(job.due)}</span>}
              </button></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Jobs({ jobs, onOpen, onMove, onAdd }: PageProps) {
  const day = useDay();
  const [view, setView] = useState("board");
  const [text, setText] = useState("");
  const [timber, setTimber] = useState("");
  const [late, setLate] = useState(false);
  const wanted = text.trim().toLowerCase();
  const shown = jobs.filter((job) => (!wanted || `${job.piece} ${job.client} ${job.id}`.toLowerCase().includes(wanted)) && (!timber || job.timber === timber) && (!late || job.late));
  const clear = () => { setText(""); setTimber(""); setLate(false); };
  const columns: TableColumn<Job>[] = [
    { id: "piece", header: "Piece", cell: (job) => <Piece job={job} />, sortBy: (job) => job.piece },
    { id: "client", header: "Client", cell: (job) => job.client, sortBy: (job) => job.client, hideBelow: "md" },
    { id: "stage", header: "Stage", cell: (job) => <Badge dot tone={job.late ? "bad" : stage(job.stage).tone}>{job.late ? "Late" : stage(job.stage).title}</Badge>, sortBy: (job) => stages.findIndex((each) => each.id === job.stage) },
    { id: "owner", header: "Whose", cell: (job) => <Person name={job.owner} />, hideBelow: "lg" },
    { id: "due", header: "Due", cell: (job) => day(job.due), sortBy: (job) => job.due, numeric: true, hideBelow: "md" },
    { id: "price", header: "Price", cell: (job) => money(job.price), sortBy: (job) => job.price, numeric: true, footer: money(shown.reduce((sum, job) => sum + job.price, 0)) },
  ];
  return (
    <div className="flex min-h-full flex-col gap-5">
      <PageHeader title="Jobs" actions={<><Segmented label="View" value={view} onValueChange={(to) => morph(() => setView(to))} options={[{ value: "board", label: "Board", icon: <Columns3 aria-hidden /> }, { value: "list", label: "List", icon: <List aria-hidden /> }]} /><AddButton onAdd={onAdd} /></>} />
      <FilterBar active={Boolean(text || timber || late)} onClear={clear} aside={<Ticker>{`${shown.length} of ${jobs.length}`}</Ticker>}>
        <SearchInput value={text} onValueChange={setText} placeholder="Piece, client or number" className="w-full sm:w-64" />
        <FilterSelect label="Timber" all="All" value={timber} onValueChange={setTimber} options={timbers.map((value) => ({ value, label: value }))} />
        <ToggleButton pressed={late} onPressedChange={setLate} icon={<Clock aria-hidden />} count={jobs.filter((job) => job.late).length} className="text-small">Late</ToggleButton>
      </FilterBar>
      {view === "board" ? (
        <Board
          className="h-[34rem]"
          label="Jobs"
          columns={stages.map((each) => ({ ...each, summary: <span className="flex justify-between">Worth <Ticker className="font-medium text-ink-2">{money(shown.filter((job) => job.stage === each.id).reduce((sum, job) => sum + job.price, 0))}</Ticker></span> }))}
          cards={shown.map((job) => ({ ...job, column: job.stage }))}
          cardName={(job) => job.piece}
          onMove={onMove}
          menu={(job) => <MenuItem onSelect={() => onOpen(job.id)}>Open</MenuItem>}
          renderCard={(job) => (
            <BoardCard
              title={<Piece job={job} />}
              onOpen={() => onOpen(job.id)}
              subtitle={job.client}
              meta={<>{job.late && <Badge tone="bad">Late</Badge>}<span className="inline-flex items-center gap-1"><CalendarClock aria-hidden className="size-3.5" />{day(job.due)}</span>{job.tags.map((name) => <Tag key={name} color={tags.find((tag) => tag.name === name)?.color}>{name}</Tag>)}</>}
              value={money(job.price)}
              action={job.stage === "shop" ? <Button size="sm" icon={<Check aria-hidden />} onClick={() => { onMove(job, { column: "delivered", before: null }); toast.good(`${job.piece} delivered`); }}>Deliver</Button> : <Avatar size="sm" name={job.owner} />}
            />
          )}
        />
      ) : (
        <Card flush>
          <Table
            label="Jobs"
            columns={columns}
            rows={shown}
            rowId={(job) => job.id}
            onOpen={(job) => onOpen(job.id)}
            defaultSort={{ column: "due", direction: "asc" }}
            narrow={(job) => <div className="mt-1 flex items-center justify-between gap-3 text-small text-ink-3"><span className="truncate">{job.client}</span><span className="font-medium text-ink tabular-nums">{money(job.price)}</span></div>}
            empty={<EmptyState icon={<Hammer aria-hidden />} title="No jobs like that" action={<Button onClick={clear}>Clear the filters</Button>}>Nothing matches all of the filters at once.</EmptyState>}
          />
        </Card>
      )}
    </div>
  );
}

function Details({ job, onClose, onChange, onDelete }: { job: Job | null; onClose: () => void; onChange: (to: Partial<Job>) => void; onDelete: (job: Job) => void }) {
  const day = useDay();
  const [asking, setAsking] = useState(false);
  // Kept while it slides away, so it doesn't empty on the way out.
  const [last, setLast] = useState<Job | null>(null);
  if (job && job !== last) setLast(job);
  const shown = job ?? last;
  if (!shown) return null;
  const at = stages.findIndex((each) => each.id === shown.stage);
  const next = stages[at + 1];
  return (
    <>
      <Panel
        dismissible
        open={job !== null}
        onClose={onClose}
        icon={<Hammer aria-hidden />}
        eyebrow={`JOB-${shown.id}`}
        title={shown.piece}
        context={<span className="flex flex-wrap items-center gap-2"><Badge dot tone={shown.late ? "bad" : stage(shown.stage).tone}>{shown.late ? "Late" : stage(shown.stage).title}</Badge>{shown.client}</span>}
        supporting={<>Price <span className="font-semibold text-ink tabular-nums">{money(shown.price)}</span></>}
        actions={
          <>
            <Menu label="More" trigger={<IconButton label="More" variant="secondary"><MoreHorizontal aria-hidden /></IconButton>}>
              {stages.filter((each) => each.id !== shown.stage).map((each) => <MenuItem key={each.id} onSelect={() => onChange({ stage: each.id })}>Move to {each.title.toLowerCase()}</MenuItem>)}
              <MenuSeparator />
              <MenuItem tone="bad" icon={<Trash2 aria-hidden />} onSelect={() => setAsking(true)}>Delete…</MenuItem>
            </Menu>
            {next ? <Button variant="primary" onClick={() => { onChange({ stage: next.id, late: next.id === "delivered" ? false : shown.late }); toast.good(`Moved to ${next.title.toLowerCase()}`); }}>Move to {next.title.toLowerCase()}</Button> : <Button onClick={onClose}>Close</Button>}
          </>
        }
      >
        <PanelSection title="The piece"><Facts items={[{ label: "Timber", value: shown.timber }, { label: "Hours quoted", value: shown.hours }, { label: "Promised for", value: day(shown.due) }, { label: "Whose", value: <Person name={shown.owner} /> }]} /></PanelSection>
        {shown.stage === "shop" && <PanelSection title="How far along"><Progress detailed label="Hours used" value={62} /></PanelSection>}
        <PanelSection title="Tags"><TagPicker aria-label="Tags" options={tags} value={shown.tags} onValueChange={(value) => onChange({ tags: value })} /></PanelSection>
        <PanelSection title="What happened">
          <div className="grid gap-5">
            <Activity label={shown.piece} items={shown.notes} />
            <CommentBox onSend={(comment) => onChange({ notes: [...shown.notes, { id: crypto.randomUUID(), person: { name: "Maren Holt" }, date: new Date().toISOString(), comment }] })} />
          </div>
        </PanelSection>
      </Panel>
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} tone="danger" title={`Delete ${shown.piece}?`} description="Its hours and comments go with it." confirmLabel="Delete it" onConfirm={() => { setAsking(false); onDelete(shown); }} />
    </>
  );
}

function NewJob({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (job: Job) => void }) {
  return (
    <Panel
      open={open}
      onClose={onClose}
      icon={<Plus aria-hidden />}
      title="New job"
      form={(content) => (
        <Form
          className="flex min-h-0 flex-1 flex-col gap-0"
          onSubmit={(data) => {
            const text = (name: string) => String(data.get(name) ?? "");
            onAdd({ id: String(148 + Math.floor(Math.random() * 50)).padStart(4, "0"), stage: "enquiry", piece: text("piece"), client: text("client"), timber: text("timber"), price: Number(text("price")) || 0, hours: 0, due: text("due"), owner: "Maren Holt", tags: [], notes: [{ id: "a", person: { name: "Maren Holt" }, action: "wrote it down", date: new Date().toISOString() }] });
          }}
        >
          {content}
        </Form>
      )}
      actions={<><Button variant="ghost" onClick={onClose}>Cancel</Button><SubmitButton>Add the job</SubmitButton></>}
    >
      <Field label="Piece" name="piece"><Input required placeholder="What is it?" /></Field>
      <Field label="Client" name="client"><Input required /></Field>
      <FieldRow>
        <Field label="Timber" name="timber"><Select defaultValue="Oak">{timbers.map((name) => <option key={name}>{name}</option>)}</Select></Field>
        <Field label="Price" name="price" optional><AmountInput currency="$" /></Field>
      </FieldRow>
      <Field label="Promised for" name="due" hint="They see this date on the quote."><DateInput required /></Field>
    </Panel>
  );
}

function Settings() {
  const Row = ({ children }: { children: ReactNode }) => <div className="grid gap-4">{children}</div>;
  return (
    <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
      <PageHeader title="Settings" />
      <Card>
        <Form onSubmit={async () => { await new Promise((resolve) => setTimeout(resolve, 700)); toast.good("Settings saved"); }}>
          <FormSection title="You" description="How your name shows on quotes.">
            <Field label="Name" name="name"><Input required defaultValue="Maren Holt" autoComplete="off" /></Field>
            <Field label="Email" name="email"><Input type="email" required defaultValue="maren@example.com" autoComplete="off" /></Field>
          </FormSection>
          <FormSection title="Messages" description="What’s worth interrupting you for.">
            <Row><Switch end defaultChecked label="A quote is accepted" name="accepted" /><Switch end defaultChecked label="A job is late" name="late" /><Switch end label="A weekly summary" description="Mondays at seven." name="weekly" /></Row>
          </FormSection>
          <FormActions><SubmitButton>Save</SubmitButton></FormActions>
        </Form>
      </Card>
      <Card title="Appearance" description="This one is Bisel’s, and changes the whole site."><div className="max-w-sm"><ThemePanel /></div></Card>
    </div>
  );
}

