import { Button, Input, Progress, Skeleton } from "@bisel/react";
import { Archive, ChevronLeft, ChevronRight, Copy, Timer, Trash2, X } from "lucide-react";
import type { ReactNode } from "react";

import { LampPicture } from "../pictures.js";
import { Floating } from "./pieces.js";

export const thumbs: Record<string, ReactNode> = {
  dialog: <div className="w-60 rounded-dialog bg-surface p-4 floating-surface"><p className="text-title font-semibold">Delete the bookcase?</p><p className="mt-0.5 text-small text-ink-2">This can’t be undone.</p><div className="mt-3 flex justify-end gap-2"><Button size="sm" variant="ghost">Keep it</Button><Button size="sm" variant="danger">Delete</Button></div></div>,
  panel: <div className="relative h-32 w-64 overflow-hidden rounded-card border border-line bg-surface-2"><div className="absolute inset-y-0 end-0 w-36 bg-surface p-3 floating-surface"><p className="text-micro text-ink-3">JOB-0142</p><p className="text-small font-semibold">Alder table</p><Skeleton className="mt-3 h-2 w-full" /><Skeleton className="mt-2 h-2 w-2/3" /></div></div>,
  popover: <div className="grid justify-items-center gap-1.5"><Button size="sm">Size</Button><Floating className="flex w-52 gap-2 p-3"><Input size="sm" aria-label="Width" defaultValue="950" /><Input size="sm" aria-label="Height" defaultValue="740" /></Floating></div>,
  lightbox: <div className="relative grid h-34 w-64 place-items-center rounded-card bg-surface-2 text-ink-2" style={{ colorScheme: "dark" }}><LampPicture className="h-26 w-auto rounded-mark" /><X className="absolute end-2.5 top-2.5 size-3.5" /><ChevronLeft className="absolute start-2.5 size-3.5" /><ChevronRight className="absolute end-2.5 size-3.5" /></div>,
  "action-bar": <Floating round="rounded-control" className="flex items-center gap-1.5 p-1.5"><span className="ps-2.5 pe-1 text-small font-medium whitespace-nowrap">3 selected</span><Button size="sm" icon={<Archive />}>Archive</Button><span className="mx-1.5 text-ink-3 [&>svg]:size-4"><Trash2 /></span></Floating>,
  "floating-bar": <div className="grid justify-items-center gap-3"><Floating round="rounded-full" className="flex h-9 items-center gap-2.5 px-3.5 text-body font-medium"><Timer className="size-4 text-accent" />12:34</Floating><Floating round="rounded-dialog" className="w-56 px-4 py-3"><Progress detailed label="Six drawings" value={64} /></Floating></div>,
  tooltip: <div className="grid justify-items-center gap-1.5"><span className="rounded-item bg-inverse px-2.5 py-1 text-caption font-medium text-inverse-ink">Duplicate</span><span className="raised grid size-control-md place-items-center rounded-full text-ink-2"><Copy className="size-4" /></span></div>,
};
