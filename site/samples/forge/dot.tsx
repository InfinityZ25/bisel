/* What a set looks like from across the room: a disc as hot as it was hard. */
import { cn } from "@bisel/react";

import { heatColor } from "./fire.js";
import type { SetPlanned } from "./plan.js";
import { warmth, type SetDone } from "./strength.js";

export function Dot({ set, now, className }: { set: SetDone | SetPlanned; now?: boolean; className?: string }) {
  const done = "lift" in set;
  return <span aria-hidden data-done={done || undefined} data-warm={set.warm || undefined} data-now={now || undefined} className={cn("forge-dot", className)} style={done && !set.warm ? { backgroundColor: heatColor(warmth(set.effort)) } : undefined} />;
}
