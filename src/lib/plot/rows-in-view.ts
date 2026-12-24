"use client";

import { useEffect, useRef, useState, type UIEvent } from "react";

import { onSize } from "../size.js";

/** How high a row of figures is. */
export const ROW = 28;
/** No browser lets a page grow for ever. Past this the scrollbar goes over more than its own share of rows. */
const TALLEST = 8_000_000;

/** Which rows of a long table are on the page: those in view, and a few on either side. There may be a hundred thousand. */
export function useRowsInView(count: number, height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(0);
  /** It's as high as it was told to be at most, or as what it fills. */
  const [tall, setTall] = useState(height);
  useEffect(() => onSize([ref.current!], () => {
    const now = ref.current!.clientHeight;
    return () => setTall((before) => Math.max(before, now));
  }), []);
  const shown = Math.ceil(tall / ROW) + 8;
  const from = Math.max(0, Math.min(first, count - shown));
  const to = Math.min(count, from + shown);
  const scale = Math.max(1, (count * ROW) / TALLEST);
  return {
    from, to,
    /** The room of those before and after them. */
    before: (from * ROW) / scale, after: ((count - to) * ROW) / scale,
    /** For what scrolls. */
    scroller: {
      ref,
      onScroll(event: UIEvent<HTMLElement>) {
        // By a few rows at a time, or every pixel would be a new table.
        const next = Math.max(0, Math.floor((event.currentTarget.scrollTop * scale) / ROW / 4) * 4 - 4);
        if (next !== first) setFirst(next);
      },
    },
  };
}
