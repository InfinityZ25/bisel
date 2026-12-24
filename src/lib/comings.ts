"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

import { still } from "./flip.js";
import { useIsomorphicLayoutEffect } from "./floating.js";

/** Something that draws itself waits, with data-unseen, until it's in view. One that's already on screen when the page wakes up stays as it is. */
export function useFirstSeen(root: RefObject<Element | null>) {
  const waking = useSyncExternalStore(() => () => {}, () => false, () => true);
  const [woken] = useState(waking);
  useIsomorphicLayoutEffect(() => {
    const element = root.current;
    if (!element || still()) return;
    if (woken) {
      const box = element.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) return;
    }
    element.setAttribute("data-unseen", "");
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      element.removeAttribute("data-unseen");
      element.setAttribute("data-arriving", "");
      timer = window.setTimeout(() => element.removeAttribute("data-arriving"), 1200);
    }, { threshold: 0.2 });
    // Its parent is what's watched: something clipped away to nothing is never in view.
    observer.observe(element.parentElement ?? element);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      element.removeAttribute("data-unseen");
      element.removeAttribute("data-arriving");
    };
  }, []);
}

/**
 * Whether the latest change of `signature` should simply be there, because it
 * came from the keyboard. Asked while rendering, so the first frame is right.
 */
export function useQuiet(signature: string) {
  const [state, setState] = useState({ signature, quiet: true });
  if (state.signature === signature) return state.quiet;
  const quiet = still();
  setState({ signature, quiet });
  return quiet;
}

/**
 * A list of named things with those that have just gone still in it, for as long
 * as they take to leave, and those that have just come marked. Those that go
 * are where they were in the order.
 */
export function useComings<Item extends { key: string }>(items: Item[], quiet: boolean, linger = 260): (Item & { entering?: boolean; leaving?: boolean })[] {
  type Gone = { item: Item; after: string | null };
  const signature = items.map((item) => item.key).join("\n");
  // As they last were on screen: what goes leaves from there.
  const seen = useRef<Item[]>(items);
  const [state, setState] = useState<{ signature: string; gone: Gone[]; fresh: Set<string> }>({ signature, gone: [], fresh: new Set() });
  let { gone, fresh } = state;
  if (state.signature !== signature) {
    const now = new Set(items.map((item) => item.key));
    const before = seen.current;
    const had = new Set(before.filter((item) => !gone.some((each) => each.item.key === item.key)).map((item) => item.key));
    gone = quiet ? [] : before.map((item, index) => ({ item, after: before[index - 1]?.key ?? null })).filter(({ item }) => !now.has(item.key));
    fresh = quiet ? new Set() : new Set(items.filter((item) => !had.has(item.key)).map((item) => item.key));
    setState({ signature, gone, fresh });
  }
  useEffect(() => {
    if (!state.gone.length) return;
    const timer = setTimeout(() => setState((now) => (now.gone === state.gone ? { ...now, gone: [] } : now)), linger);
    return () => clearTimeout(timer);
  }, [state.gone, linger]);
  const shown: (Item & { entering?: boolean; leaving?: boolean })[] = items.map((item) => ({ ...item, entering: fresh.has(item.key) }));
  for (const { item, after } of gone) shown.splice(shown.findIndex((each) => each.key === after) + 1, 0, { ...item, entering: false, leaving: true });
  useIsomorphicLayoutEffect(() => {
    seen.current = shown;
  });
  return shown;
}
