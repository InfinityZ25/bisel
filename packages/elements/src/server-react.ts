/*
 * What Bisel's components find when they ask for React on a server: Preact,
 * and nothing of a browser. react.ts is the one for the page.
 */
import { useState } from "preact/hooks";

// @ts-expect-error It's written in the old way, and is read all the same.
export * from "preact/compat";

let ids = 0;
let start = "";
/** Every page counts from nothing, so the same page is drawn the same each time. */
export function countIds(prefix: string, from = 0) {
  start = prefix;
  ids = from;
}
export const idsSoFar = () => ids;
export const useId = () => useState(() => `${start}${(ids++).toString(36)}`)[0];

/** Preact asks for what's so now. On a server that's a question for the third. */
export const useSyncExternalStore = <T>(_: unknown, now: () => T, atFirst: () => T = now): T => atFirst();
/** Nothing is ever drawn a second time here. */
export const flushSync = <T>(change: () => T): T => change();
/** What goes elsewhere on the page has nowhere to go. */
export const createPortal = () => null;
