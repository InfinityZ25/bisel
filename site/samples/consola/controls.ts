/* Who a button is for: whoever came last and wants it. What's open over the rest is asked first. */
import { useEffect, useRef } from "react";

import type { PadButton, PadMore } from "../../parts/pad/pad.js";
import type { Way } from "../../parts/pad/way.js";

export type Controls = {
  /** Escape or B. */
  back?: () => boolean | void;
  button?: (name: "x" | "y" | "l" | "r" | "menu") => boolean | void;
  /** The second stick, from -1 to 1. */
  lean?: (x: number, y: number) => boolean | void;
  /** Any button of a pad and any way of its cross, down and up, with the moment it happened: for a game that needs them as they are, before they become what a page understands. A button says which pad it's on. */
  raw?: (name: PadButton | PadMore | Way, down: boolean, moment: number, index?: number) => boolean | void;
};
const stack: { current: Controls }[] = [];

/** Returning true says that it was for you, and nobody else is asked. */
export function useControls(controls: Controls, on = true) {
  const latest = useRef(controls);
  useEffect(() => {
    latest.current = controls;
  });
  useEffect(() => {
    if (!on) return;
    stack.push(latest);
    return () => void stack.splice(stack.indexOf(latest), 1);
  }, [on]);
}
const asked = (ask: (controls: Controls) => boolean | void) => [...stack].reverse().some(({ current }) => ask(current));
export const askBack = () => asked(({ back }) => back?.());
export const askButton = (name: Parameters<NonNullable<Controls["button"]>>[0]) => asked(({ button }) => button?.(name));
export const askLean = (x: number, y: number) => asked(({ lean }) => lean?.(x, y));
export const askRaw = (name: PadButton | PadMore | Way, down: boolean, moment: number, index?: number) => asked(({ raw }) => raw?.(name, down, moment, index));
