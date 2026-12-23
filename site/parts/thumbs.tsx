/* A small still of each component for the index. Live components wherever they can stand still; the floating ones are drawn open. */
import { Activity, Avatar, AvatarGroup, Badge, BarChart, BoardCard, Breadcrumbs, Button, Card, Checkbox, Combobox, Count, DateInput, Delta, EmptyState, Facts, FileList, FileRow, FilterSelect, Input, Kbd, Notice, Progress, RadioGroup, Segmented, Select, SidebarLink, Skeleton, Slider, Spinner, Stat, Steps, Switch, Tag, TagPicker, Tabs, Ticker, ToggleButton, Tree, cn } from "bisel";
import { CalendarDays, Copy, FileText, Hammer, Pencil, Search, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

const none = () => {};
const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center justify-center gap-2.5">{children}</div>;
const Floating = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("floating-surface rounded-float", className)}>{children}</div>;
const Entry = ({ icon, children, on, bad }: { icon?: ReactNode; children: ReactNode; on?: boolean; bad?: boolean }) => (
  <div className={cn("flex h-8 items-center gap-2.5 rounded-item px-2.5 text-body [&>svg]:size-4 [&>svg]:opacity-70", on && "bg-surface-3", bad ? "text-bad" : "text-ink")}>{icon}{children}</div>
);

export const thumbs: Record<string, ReactNode> = {
  button: <Row><Button variant="primary">Send quote</Button><Button>Save draft</Button></Row>,
  menu: <Floating className="w-44 p-1"><Entry on icon={<Pencil />}>Edit</Entry><Entry icon={<Copy />}>Duplicate</Entry><div className="mx-2 my-1 h-px bg-line" /><Entry bad icon={<Trash2 />}>Delete</Entry></Floating>,
  "command-palette": <Floating className="w-60"><div className="flex h-10 items-center gap-2.5 border-b border-line px-3.5 text-body text-ink-3"><Search className="size-4" />Go to…</div><div className="p-1"><Entry on icon={<Hammer />}>Jobs</Entry><Entry icon={<FileText />}>Quotes</Entry></div></Floating>,
  form: <div className="grid w-56 gap-1.5"><span className="text-small font-medium text-ink-2">Email</span><Input aria-label="Email" aria-invalid defaultValue="maren@" /><span className="text-small text-bad">Add what comes after the @.</span></div>,
  input: <div className="w-56"><Input aria-label="Length" defaultValue="2200" suffix="mm" /></div>,
  select: <div className="grid w-56 gap-2.5"><Select aria-label="Timber" defaultValue="alder"><option value="alder">Alder</option></Select><Combobox aria-label="Client" options={[{ value: "pilar", label: "Pilar Soto" }]} value="pilar" onValueChange={none} /></div>,
  "tag-picker": <div className="w-60"><TagPicker aria-label="Tags" value={["Oak", "Outdoor"]} onValueChange={none} options={[{ name: "Oak", color: "orange" }, { name: "Outdoor", color: "green" }]} /></div>,
  checkbox: <div className="grid gap-2.5"><Checkbox label="Sanded" defaultChecked /><Checkbox label="Oiled" indeterminate /><Checkbox label="Delivered" /></div>,
  "radio-group": <RadioGroup label="Finish" name="thumb-finish" defaultValue="oil" options={[{ value: "oil", label: "Oil" }, { value: "wax", label: "Wax" }]} />,
  switch: <Row><Switch aria-label="On" defaultChecked /><Switch aria-label="Off" /></Row>,
  slider: <div className="w-52"><Slider aria-label="Width" defaultValue={62} /></div>,
  ticker: <span className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-ink"><Ticker>$12,480</Ticker></span>,
  reveal: <div className="w-52 rounded-card p-3 lifted"><Switch end defaultChecked label="Gift wrap" /><div className="mt-2.5 rounded-item bg-surface-3 px-3 py-2 text-small text-ink-2">A note goes in the box</div></div>,
  rearrange: <div className="grid w-52 gap-1.5">{["Glue up", "Sand", "Oil"].map((step, index) => <div key={step} className="rounded-item px-3 py-1.5 text-small lifted" style={{ translate: `${[0, 10, 0][index]}px 0`, rotate: `${[0, -2, 0][index]}deg` }}>{step}</div>)}</div>,
  segmented: <Segmented label="View" value="board" onValueChange={none} options={[{ value: "board", label: "Board" }, { value: "list", label: "List" }, { value: "month", label: "Month" }]} />,
  "date-input": <div className="w-48"><DateInput aria-label="Due" defaultValue="2027-02-19" /></div>,
  "file-upload": <div className="w-60"><FileList label="Files"><FileRow name="Revision 04.pdf" size={1_840_000} /><FileRow name="Cut list.xlsx" size={24_600} /></FileList></div>,
  "filter-bar": <Row><FilterSelect label="Timber" all="All" value="oak" onValueChange={none} options={[{ value: "oak", label: "Oak" }]} /><ToggleButton pressed={false} onPressedChange={none}>Late</ToggleButton></Row>,
  card: <Card title="The piece" className="w-60"><Facts items={[{ label: "Timber", value: "Alder" }, { label: "Finish", value: "Oil" }]} /></Card>,
  badge: <Row><Badge dot tone="good">Delivered</Badge><Badge tone="warn">Waiting</Badge><Count>8</Count><Tag color="orange">Oak</Tag></Row>,
  avatar: <Row><Avatar name="Maren Holt" size="lg" /><AvatarGroup people={[{ name: "Idris Kane" }, { name: "Pilar Soto" }, { name: "Noémie Laurent" }]} /></Row>,
  stat: <div className="w-52"><Stat label="Quoted this month" value="$18,420" note={<Delta value={0.124}>on November</Delta>} /></div>,
  table: <div className="w-64 overflow-hidden rounded-card text-small lifted">{[["Piece", "Price"], ["Alder dining table", "$2,480"], ["Oak bookcase", "$3,900"], ["Ash bench", "$640"]].map(([a, b], index) => <div key={a} className={cn("flex justify-between border-b border-line px-4 py-2 last:border-0", index ? "text-ink-2" : "text-caption text-ink-3")}><span className={index ? "font-medium text-ink" : ""}>{a}</span><span className="tabular-nums">{b}</span></div>)}</div>,
  chart: <div className="w-60"><BarChart label="Hours by week" height={110} series={[{ name: "Hours" }]} data={[42, 58, 51, 70, 64, 82].map((value, index) => ({ label: `W${45 + index}`, values: [value] }))} /></div>,
  board: <div className="flex w-64 gap-2"><div className="well flex-1 p-2"><div className="rounded-card p-3 lifted"><BoardCard title="Oak bookcase" subtitle="Harbour School" value="$3,900" /></div></div><div className="well w-16" /></div>,
  "event-calendar": <div className="grid w-60 grid-cols-5 overflow-hidden rounded-card text-micro text-ink-3 lifted">{Array.from({ length: 10 }, (_, day) => <div key={day} className="h-14 border-e border-b border-line p-1.5 nth-[5n]:border-e-0 nth-[n+6]:border-b-0">{day + 8}{day === 1 && <span className="mt-1 block h-3 rounded-[4px] bg-accent-soft" />}{day === 8 && <span className="mt-1 block h-3 rounded-[4px] bg-good-soft" />}</div>)}</div>,
  activity: <Activity label="Example" items={[{ id: "1", person: { name: "Maren Holt" }, action: "sent the quote", date: "2026-12-14T09:00:00Z" }, { id: "2", icon: <FileText />, action: "Pilar accepted it", date: "2026-12-16T09:00:00Z" }]} />,
  steps: <div className="w-64"><Steps label="A new piece" steps={[{ label: "Draw" }, { label: "Build" }, { label: "Deliver" }]} current={1} /></div>,
  tree: <div className="w-56"><Tree label="Files" nodes={[{ id: "d", name: "Drawings", children: [{ id: "r4", name: "Revision 04.pdf" }, { id: "r3", name: "Revision 03.pdf" }] }, { id: "p", name: "Photos", children: [] }]} defaultExpanded={["d"]} /></div>,
  disclosure: <div className="w-60 divide-y divide-line border-y border-line text-body text-ink">{["How long does it take?", "Can I change the timber?", "Do you deliver?"].map((question) => <div key={question} className="flex items-center gap-2.5 py-2.5 font-medium"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-4 text-ink-3"><path d="m9 18 6-6-6-6" /></svg>{question}</div>)}</div>,
  kbd: <Row><Kbd>⌘</Kbd><Kbd>K</Kbd><Kbd>Esc</Kbd></Row>,
  notice: <div className="w-64"><Notice tone="warn" title="The alder is late">It lands on Friday.</Notice></div>,
  toast: <div className="flex w-60 items-center gap-3 rounded-float bg-inverse py-2.5 ps-4 pe-2.5 text-body text-inverse-ink shadow-float"><span className="flex-1">Job archived</span><span className="rounded-item px-2 py-1 font-medium ring-1 ring-inverse-line">Undo</span></div>,
  progress: <div className="grid w-52 gap-4"><Progress label="Oiling" value={64} detailed /><div className="flex items-center gap-3"><Spinner /><Skeleton className="h-3 flex-1" /></div></div>,
  "empty-state": <div className="-my-6"><EmptyState icon={<Hammer />} title="No jobs yet">Accept a quote and it lands here.</EmptyState></div>,
  dialog: <div className="w-60 rounded-dialog bg-surface p-4 floating-surface"><p className="text-title font-semibold">Delete the bookcase?</p><p className="mt-0.5 text-small text-ink-2">This can’t be undone.</p><div className="mt-3 flex justify-end gap-2"><Button size="sm" variant="ghost">Keep it</Button><Button size="sm" variant="danger">Delete</Button></div></div>,
  panel: <div className="relative h-32 w-64 overflow-hidden rounded-card border border-line bg-surface-2"><div className="absolute inset-y-0 end-0 w-36 bg-surface p-3 floating-surface"><p className="text-micro text-ink-3">JOB-0142</p><p className="text-small font-semibold">Alder table</p><Skeleton className="mt-3 h-2 w-full" /><Skeleton className="mt-2 h-2 w-2/3" /></div></div>,
  popover: <div className="grid justify-items-center gap-1.5"><Button size="sm">Size</Button><Floating className="flex w-52 gap-2 p-3"><Input size="sm" aria-label="Width" defaultValue="950" /><Input size="sm" aria-label="Height" defaultValue="740" /></Floating></div>,
  tooltip: <div className="grid justify-items-center gap-1.5"><span className="rounded-item bg-inverse px-2.5 py-1 text-caption font-medium text-inverse-ink">Duplicate</span><span className="raised grid size-control-md place-items-center rounded-full text-ink-2"><Copy className="size-4" /></span></div>,
  "app-shell": <div className="w-48"><ul className="space-y-0.5"><SidebarLink href="#" icon={<Hammer />} current count={8}>Jobs</SidebarLink><SidebarLink href="#" icon={<FileText />}>Quotes</SidebarLink><SidebarLink href="#" icon={<CalendarDays />}>Calendar</SidebarLink></ul></div>,
  "page-header": <div className="grid w-60 gap-1"><Breadcrumbs items={[{ label: "Jobs", href: "#" }, { label: "0142" }]} /><p className="text-heading font-semibold text-ink">Alder dining table</p></div>,
  tabs: <Tabs label="Job" items={[{ value: "piece", label: "Piece", content: null }, { value: "files", label: "Files", content: null }, { value: "notes", label: "Notes", content: null }]} />,
};

