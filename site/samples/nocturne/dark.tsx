import { cn, still } from "@bisel/react";
import { useEffect, useRef } from "react";

import { useProjector, useTick } from "./booth.js";
import { useSleep } from "./sleep.js";

/** The dark the sleep timer brings, over whatever the film's in by then: the room, the corner, or the island. */
export function Dark({ much, className }: { /** How dark it gets. In a room there's nothing else to see; a small picture still has to be found again. */ much: number; className?: string }) {
  const { sleep } = useProjector();
  const { asleep } = useSleep();
  const cover = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const draw = () => {
    shown.current = sleep.dim * much;
    if (cover.current) cover.current.style.opacity = shown.current.toFixed(3);
  };
  useTick(draw);
  // Woken, it doesn't wait for the film to go on.
  useEffect(() => {
    const was = shown.current;
    draw();
    if (was > shown.current && !still()) cover.current!.animate([{ opacity: was }, { opacity: shown.current }], { duration: 700, easing: "ease-out" });
  }, [asleep]);
  return <span ref={cover} aria-hidden className={cn("noct-dark", className)} />;
}
