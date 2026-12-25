/* What's on the desk just now: the question that's being asked, who's suspected, and whether anything has been signed. Nothing is kept: the next one to come in finds the same Friday evening. */
import type { Suspect } from "./model/ask.js";

import { useSyncExternalStore } from "react";

export type Tab = "word" | "illness" | "timing" | "places" | "supply";
export type State = {
  /** Which of the questions, from 0. */
  lead: number;
  tab: Tab;
  suspect: Suspect | null;
  signed: Suspect | null;
  /** The map shows who's still to come, and not who's ill. */
  ahead: boolean;
  /** The days are those on which people fell ill, or those on which anybody heard. */
  by: "ill" | "heard";
  /** What's picked out in the web, by id. */
  kept: string[];
  /** In a hand there's one of these at a time. */
  place: "town" | "clues" | "order";
};

export const first: State = { lead: 0, tab: "word", suspect: null, signed: null, ahead: false, by: "ill", kept: [], place: "town" };
let state = first;
const listeners = new Set<() => void>();

export const read = () => state;
export function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const listener of [...listeners]) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useStore = <T,>(part: (now: State) => T): T => useSyncExternalStore(subscribe, () => part(state), () => part(state));
