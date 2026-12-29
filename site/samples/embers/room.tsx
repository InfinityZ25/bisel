/*
 * The room, behind everything: a wall, a table and one light. Whatever is on now
 * says where the coal stands in it, and the room is lit from there, as strongly
 * as the coal burns.
 */
import { cn } from "@bisel/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { makeStage, type Stage } from "./art/stage.js";
import { onInks } from "./art/inks.js";

const Here = createContext<Stage | null>(null);
/** The room itself, once there is one: it's only ever built in a browser. */
export const useRoom = () => useContext(Here);

/** How brightly a coal burns that has this much left. The last of it still shows. */
export const lightOf = (coal: number, most: number) => (coal > 0 ? 0.07 + 0.93 * (coal / most) ** 0.85 : 0);

export function Room({ light, className, children }: { /** From 0 to 1. */ light: number; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const first = useRef(light);
  useLayoutEffect(() => {
    const made = makeStage(root.current!, board.current!);
    made.light(first.current, true);
    setStage(made);
    const size = new ResizeObserver(() => made.measure());
    size.observe(root.current!);
    const quiet = onInks(() => made.repaint());
    return () => {
      size.disconnect();
      quiet();
      made.stop();
    };
  }, []);
  useEffect(() => {
    if (first.current !== light) stage?.light(light);
    first.current = light;
  }, [stage, light]);
  return (
    <div ref={root} data-screen className={cn("embers-room", className)} style={{ "--coal": light.toFixed(3) } as CSSProperties}>
      <canvas ref={board} aria-hidden className="embers-room-board" />
      <Here value={stage}>{children}</Here>
    </div>
  );
}

/** Where the coal stands. There's one of these at a time. */
export function CoalSpot({ shelter = 0, kindling = 0, className }: { shelter?: number; kindling?: number; className?: string }) {
  const stage = useRoom();
  const spot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    stage?.measure(spot.current);
    stage?.stir(1.5);
  }, [stage]);
  useEffect(() => stage?.fuel({ shelter, kindling }), [stage, shelter, kindling]);
  return (
    <div ref={spot} aria-hidden className={cn("embers-coal", className)}>
      <canvas />
    </div>
  );
}
