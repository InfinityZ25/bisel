/*
 * What the hot iron lights in the room round it: the plates in the rack, an edge
 * of what's pressed, the page. Each is drawn once as it looks by that light, and
 * then only seen more or less of. For the whole minute nothing has to run.
 */
import { cn } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import type { Fire } from "./act.js";
import { COOLING, heatAt } from "./fire.js";

const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const STEPS = 40;
/** Close together at first, when it goes fast. */
const moments = Array.from({ length: STEPS + 1 }, (_, step) => (step / STEPS) ** 2 * COOLING);
const frames = moments.map((ms) => ({ opacity: Math.min(1, heatAt(ms) * 1.12), offset: ms / COOLING }));

export function Warm({ fire, className, children }: { fire: Fire | null; className?: string; children?: ReactNode }) {
  const own = useRef<HTMLSpanElement>(null);
  const since = fire?.at;
  useBrowserLayout(() => {
    const gone = Date.now() - (since ?? 0);
    if (gone > COOLING) return;
    // It has cooled for as long as it has, whenever this comes along.
    const light = own.current!.animate(frames, { duration: COOLING, delay: -gone, fill: "backwards" });
    return () => light.cancel();
  }, [since]);
  return <span ref={own} aria-hidden className={cn("forge-warm", className)}>{children}</span>;
}
