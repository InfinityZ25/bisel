"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { createEdges, type Edges } from "./edges.js";
import { askDraw } from "./frame.js";
import { createReading, type Reading } from "./reading.js";
import { createView, type Range, type View, type ViewOptions } from "./view.js";

/** What charts have in common when they're given the same one: what's shown, what's read, and where their plots begin and end. Move one and all move; point at one and all answer. */
export type ChartLink = { view: View; reading: Reading; edges: Edges };

/** The same as `useChartLink`, for outside a component. */
export const createLink = (options?: ViewOptions): ChartLink => ({ view: createView(options), reading: createReading(), edges: createEdges() });

/** A link for as long as the component is on the page. Give it to the charts that belong together, and call `link.view.go(from, to)` from a button. */
export function useChartLink(options?: ViewOptions): ChartLink {
  const [link] = useState(() => createLink(options));
  return link;
}

/** What a view shows, for words beside a chart. Drawn again when it has come to rest, or with `live` all the way. */
export function useRange(view: View, live = false): Range {
  const last = useRef<Range>([view.from, view.to]);
  const read = () => {
    if ((live || !view.moving) && (last.current[0] !== view.from || last.current[1] !== view.to)) last.current = [view.from, view.to];
    return last.current;
  };
  // Once a frame, however often a hand has moved it in between.
  const subscribe = useCallback((listener: () => void) => view.subscribe(() => void askDraw(listener)), [view]);
  return useSyncExternalStore(subscribe, read, () => last.current);
}

/** Words for a screen reader, once they've stood still for a moment: what someone passes over on the way isn't said. Put `said` in an element with role="status". */
export function useSaid(wait = 220): [said: string, say: (words: string) => void] {
  const [said, setSaid] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [say] = useState(() => (words: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(words), words ? wait : 0);
  });
  return [said, say];
}
