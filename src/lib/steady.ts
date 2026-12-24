"use client";

import { useRef, useState } from "react";

import { useIsomorphicLayoutEffect } from "./floating.js";

type Acts = Record<string, (...args: never[]) => unknown>;

/**
 * The same functions for as long as something is on screen, each doing what the
 * latest render says. Handed to the rows of a list, they let a row be drawn
 * again only when something about it is new. They're for events: while
 * rendering they'd still say what the render before said.
 */
export function useSteady<T extends Acts>(acts: T): T {
  const latest = useRef(acts);
  useIsomorphicLayoutEffect(() => {
    latest.current = acts;
  });
  const [steady] = useState(() => Object.fromEntries(Object.keys(acts).map((name) => [name, (...args: never[]) => latest.current[name](...args)])) as T);
  return steady;
}
