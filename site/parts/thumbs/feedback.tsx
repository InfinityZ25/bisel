import { Combo, EmptyState, FeelSettings, LitText, Notice, Progress, Skeleton, Spinner, Vessel } from "@bisel/react";
import { Hammer } from "lucide-react";
import type { ReactNode } from "react";

export const thumbs: Record<string, ReactNode> = {
  notice: <div className="w-64"><Notice tone="warn" title="The alder is late">It lands on Friday.</Notice></div>,
  toast: <div className="flex w-60 items-center gap-3 rounded-float bg-inverse py-2.5 ps-4 pe-2.5 text-body text-inverse-ink shadow-float"><span className="flex-1">Job archived</span><span className="rounded-item px-2 py-1 font-medium ring-1 ring-inverse-line">Undo</span></div>,
  progress: <div className="grid w-52 gap-4"><Progress label="Oiling" value={64} detailed /><div className="flex items-center gap-3"><Spinner /><Skeleton className="h-3 flex-1" /></div></div>,
  vessel: <Vessel label="Linseed oil" value={62} tone="accent" className="w-28"><span className="text-heading font-semibold">62%</span></Vessel>,
  countdown: <LitText look="embossed" className="text-[6.5rem] leading-none">3</LitText>,
  combo: <Combo count={14} paused size={96} />,
  "feel-settings": <FeelSettings kinds={["sound", "glow"]} className="w-56" />,
  "empty-state": <div className="-my-6"><EmptyState icon={<Hammer />} title="No jobs yet">Accept a quote and it lands here.</EmptyState></div>,
};
