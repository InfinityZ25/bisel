import { Breadcrumbs, SidebarLink, Skeleton, Tabs, cn } from "bisel";
import { CalendarDays, FileText, Hammer } from "lucide-react";
import type { ReactNode } from "react";

export const thumbs: Record<string, ReactNode> = {
  "app-shell": <div className="w-48"><ul className="space-y-0.5"><SidebarLink href="#" icon={<Hammer />} current count={8}>Jobs</SidebarLink><SidebarLink href="#" icon={<FileText />}>Quotes</SidebarLink><SidebarLink href="#" icon={<CalendarDays />}>Calendar</SidebarLink></ul></div>,
  "page-header": <div className="grid w-60 gap-1"><Breadcrumbs items={[{ label: "Jobs", href: "#" }, { label: "0142" }]} /><p className="text-heading font-semibold text-ink">Alder dining table</p></div>,
  tabs: <Tabs label="Job" items={[{ value: "piece", label: "Piece", content: null }, { value: "files", label: "Files", content: null }, { value: "notes", label: "Notes", content: null }]} />,
  "nav-menu": <div className="grid w-56 gap-2 text-small text-ink-2"><div className="flex gap-4 px-2"><span className="text-ink">Work</span><span>Workshop</span><span>Contact</span></div><div className="relative grid grid-cols-2 gap-3 floating-surface rounded-card p-3"><span className="absolute -top-1.25 start-4 size-2.5 rotate-45 border-s border-t border-line bg-surface" />{[0, 1, 2, 3].map((each) => <span key={each} className="grid gap-1.5"><Skeleton className="h-2 w-2/3" /><Skeleton className="h-2 w-full" /></span>)}</div></div>,
  splitter: <div className="flex h-28 w-60 overflow-clip rounded-card lifted"><div className="grid w-20 content-start gap-1.5 p-3"><Skeleton className="h-2 w-full" /><Skeleton className="h-2 w-2/3" /><Skeleton className="h-2 w-5/6" /></div><div className="relative w-px bg-accent"><span className="absolute top-1/2 left-1/2 h-8 w-[5px] -translate-1/2 rounded-full bg-accent" /></div><div className="grid flex-1 content-start gap-1.5 p-3"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-2 w-full" /><Skeleton className="h-2 w-4/5" /></div></div>,
  contents: <div className="relative w-48 text-small text-ink-3">{["Timber", "Joints", "Glue", "Finish"].map((part, index) => <p key={part} className={cn("border-s py-1 ps-3.5", index === 1 || index === 2 ? "border-accent text-ink shadow-[inset_1px_0_0_var(--bisel-accent)]" : "border-line")}>{part}</p>)}</div>,
};
