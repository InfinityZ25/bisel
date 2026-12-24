/* One thing that knows everything, outside the page. It keeps itself, and what to do to take the last things back. */
import { useEffect, useMemo, useReducer, useSyncExternalStore } from "react";

import { act, historyOf, opening, pageOf, planOf, stepOf, takeBack, turnOf, withStep, type Act, type State, type Step } from "./act.js";
import { revive } from "./kept.js";

const KEY = "bisel-forge";
/** As far back as anyone goes, and how much of that is still there after the phone was put away. */
const [STEPS, KEPT] = [40, 10];

const start = opening();
let state = start;
let past: Step[] = [];
let read = false;
let heard = false;
/** Shown, not lived: nothing of it is kept. */
let posing = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function keep() {
  if (posing) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, steps: past.slice(-KEPT) }));
  } catch {
    // Nowhere to keep it. It holds for this visit.
  }
}
function take(text: string | null) {
  const kept = revive(text);
  state = kept?.state ?? opening();
  past = kept?.steps ?? [];
}
function recall() {
  if (read) return;
  read = true;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // The same.
  }
  if (text) take(text);
  if (heard) return;
  heard = true;
  // Another tab is the same gym.
  addEventListener("storage", (event) => {
    if (event.key !== KEY || posing) return;
    take(event.newValue);
    tell();
  });
}

export const getState = () => state;
/** Does something, and says whether anything came of it. */
export function doing(what: Act): boolean {
  recall();
  const next = act(state, what, Date.now());
  if (next === state) return false;
  const step = stepOf(state, what, next);
  if (step) past = withStep(past, step, STEPS);
  state = next;
  keep();
  tell();
  return true;
}
/** Takes back the last thing that was worth a name, and only that, and says what it was. */
export function undo(): string | null {
  const last = past.at(-1);
  if (!last) return null;
  past = past.slice(0, -1);
  state = takeBack(state, last, Date.now());
  keep();
  tell();
  return last.name;
}
export const undoable = () => past.at(-1)?.name ?? null;
/** Puts it in a state to be looked at, for a picture. */
export function pose(to: State) {
  recall();
  posing = true;
  state = to;
  past = [];
  tell();
}

export const posed = () => posing;
/** Back to what was there. */
export function unpose() {
  if (!posing) return;
  [posing, read] = [false, false];
  state = opening();
  recall();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read_ = () => {
  recall();
  return state;
};
export const useForge = (): State => useSyncExternalStore(subscribe, read_, () => start);
export const useUndoable = () => useSyncExternalStore(subscribe, undoable, () => null);

/** What follows from it, worked out again only when what it follows from has changed. */
export function useFollowing(state: State) {
  const { given, own } = state;
  const history = useMemo(() => historyOf({ given, own }), [given, own]);
  const plan = useMemo(() => planOf(state, history), [history, state.today, state.start, state.first, state.bar, state.moved]);
  const page = useMemo(() => pageOf(plan, state.today), [plan, state.today]);
  const turn = useMemo(() => turnOf(state, page), [state.done, state.lift, page]);
  return { history, plan, page, turn };
}

/** The time, told every second for as long as someone needs it and the tab is seen. On the second of `from`, so a count never skips. */
export function useNow(going: boolean, from = 0): number {
  const [, again] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!going) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(() => {
        if (!document.hidden) again();
        wait();
      }, 1000 - ((((Date.now() - from) % 1000) + 1000) % 1000) + 4);
    };
    wait();
    document.addEventListener("visibilitychange", again);
    again();
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [going, from]);
  return Date.now();
}
export type Following = ReturnType<typeof useFollowing>;
