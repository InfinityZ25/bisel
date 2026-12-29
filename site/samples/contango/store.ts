import type { Drawing, Indicator, PriceLook, PriceScale } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { opened, readAccount, type Account, type Draft } from "./model/account.js";
import { SECONDS } from "./model/day.js";
import { presets, readDesk, slimOf, type Desk, type PanelId } from "./model/desk.js";
import { intervals, type Interval } from "./model/feed.js";
import type { DayBar } from "./model/market.js";
import { instruments, isCode } from "./model/names.js";

/* What the desk remembers, and what it only knows for now. */

const KEY = "bisel-contango";
export const speeds = [1, 5, 20, 60, 300] as const;

export type Slot = { code: string; interval: Interval; look: PriceLook; scale: PriceScale; indicators: Indicator[] };
export type Linked = { code: boolean; time: boolean; cross: boolean };
export type Layout = { slots: Slot[]; linked: Linked };
export type Many = 1 | 2 | 4;
/** The charts of one desk: how many, which has the keys, and how each number of them was left. */
export type Board = { many: Many; active: number; layouts: Record<Many, Layout> };
export type Alert = { id: string; code: string; price: number };
export type Sort = "family" | "up" | "down" | "traded" | "name";

export type Kept = {
  v: 1;
  /** Everything about the market follows from these three. */
  seed: number;
  day: number;
  clock: number;
  speed: number;
  running: boolean;
  account: Account;
  /** What each of them did in the days that are over. */
  past: Record<number, DayBar[]>;
  desk: string;
  desks: Record<string, Desk>;
  /** The same in a narrow window, once somebody has changed one there. */
  slims: Record<string, Desk>;
  boards: Record<string, Board>;
  focus: string;
  starred: string[];
  sort: Sort;
  alerts: Alert[];
  drawings: Record<string, Drawing[]>;
  /** Whether an order from the ladder is asked about first, and how much of a day's money may go before it's stopped for you. */
  ask: boolean;
  limit: number | null;
  /** Whether a letter by itself does something. Somebody who talks to their machine has them off. */
  letters: boolean;
  welcomed: boolean;
};
export type Place = "market" | "chart" | "orders" | "yours" | "news";
export type Passing = {
  /** How far the morning has been gone through, from 0 to 1. */
  caught: number;
  looking: number | null;
  /** What's in the ticket. */
  draft: Draft;
  /** What's being typed, while it reads as an order. */
  typed: Draft | null;
  place: Place;
  /** What's open over the desk. */
  open: "command" | "keys" | "settings" | "evening" | "welcome" | null;
  trip: string | null;
  /** On a phone, whether the ticket is up. */
  ticket: boolean;
  /** A piece of news whose bars are pointed out on the chart. */
  shown: string | null;
  /** Whether there's only room for two columns. */
  narrow: boolean;
  /** The panels that were asked for last, the last one first: where there isn't room for all, they're the ones that stay. */
  fore: PanelId[];
  /** What was in front before a chart came there, for the way back. */
  back: PanelId | null;
  /** What it's all worth, what today made of it, and how much of it is in the market, in parts of a hundred. It's said in two places, and they're never apart. */
  worth: { worth: number; today: number; held: number } | null;
};
export type State = Kept & Passing;

/** The day's average alone. The two beside it lie far out on a day that jumps, and flatten all the rest. */
const average: Indicator = { kind: "vwap", width: 0 };
const slot = (code: string, interval: Interval, indicators: Indicator[] = [], look: PriceLook = "candles"): Slot => ({ code, interval, look, scale: "linear", indicators });
const boardOf = (code = "KORR"): Board => ({
  many: 1,
  active: 0,
  layouts: {
    1: { slots: [slot(code, "1m", [average, { kind: "ema", length: 50 }])], linked: { code: true, time: false, cross: true } },
    2: { slots: [slot(code, "1m", [average]), slot(code, "15m", [{ kind: "ema", length: 20 }])], linked: { code: true, time: false, cross: true } },
    4: { slots: [slot(code, "1m", [average]), slot("TALF", "1m", [average]), slot("SNIF", "1m", [average]), slot("ORIN", "1m", [average])], linked: { code: false, time: true, cross: true } },
  },
});
/** The first morning somebody sees: a brisk one, with something to look back at. */
export const FIRST = { seed: 2, clock: 9_720 };
export const fresh = (): Kept => ({
  v: 1, ...FIRST, day: 0, speed: 5, running: true, account: opened(), past: {},
  desk: "Trade", desks: { ...presets }, slims: {}, boards: { Trade: boardOf(), Market: boardOf(), Charts: { ...boardOf(), many: 4 } },
  focus: "KORR", starred: [], sort: "family", alerts: [], drawings: {}, ask: false, limit: null, letters: true, welcomed: false,
});
const passing = (kept: Kept): Passing => ({ caught: 0, looking: null, draft: { code: kept.focus, side: 1, kind: "market", quantity: instruments.find(({ code }) => code === kept.focus)!.lot }, typed: null, place: "chart", open: null, trip: null, ticket: false, shown: null, narrow: false, fore: [], back: null, worth: null });

/** What was kept, however old or broken: what can't be read is as it was at first. */
export function readKept(text: string | null): Kept {
  const first = fresh();
  if (!text) return first;
  let kept: Partial<Kept>;
  try {
    kept = JSON.parse(text);
  } catch {
    return first;
  }
  if (!kept || typeof kept !== "object" || kept.v !== 1) return first;
  const account = readAccount(kept.account);
  const [seed, day, clock] = [kept.seed, kept.day, kept.clock].map(Number);
  // Without its market an account is only numbers, and without its account a market is nobody's.
  if (!account || ![seed, day, clock].every(Number.isFinite) || day < 0 || clock < 0) return first;
  const layout = (value: unknown, or: Layout): Layout => {
    const { slots, linked } = (value ?? {}) as Partial<Layout>;
    if (!Array.isArray(slots) || slots.length !== or.slots.length) return or;
    return { slots: slots.map((each, at) => (isCode(each?.code) && intervals.includes(each.interval) ? { ...or.slots[at], ...each, indicators: Array.isArray(each.indicators) ? each.indicators : [] } : or.slots[at])), linked: { ...or.linked, ...linked } };
  };
  const board = (value: unknown): Board => {
    const or = boardOf();
    const given = (value ?? {}) as Partial<Board>;
    const many = ([1, 2, 4] as const).find((each) => each === given.many) ?? 1;
    return { many, active: Math.min(many - 1, Math.max(0, Number(given.active) || 0)), layouts: { 1: layout(given.layouts?.[1], or.layouts[1]), 2: layout(given.layouts?.[2], or.layouts[2]), 4: layout(given.layouts?.[4], or.layouts[4]) } };
  };
  const desksIn = (all: unknown) => Object.fromEntries(Object.entries(all ?? {}).flatMap(([name, value]) => {
    const desk = readDesk(value);
    return desk ? [[name, desk]] : [];
  }));
  const desks = desksIn(kept.desks);
  const all = { ...first.desks, ...desks };
  return {
    ...first,
    seed, day, clock: Math.min(SECONDS, clock), account,
    past: kept.past && typeof kept.past === "object" ? kept.past : {},
    speed: speeds.find((speed) => speed === kept.speed) ?? first.speed,
    running: kept.running !== false,
    desks: all,
    slims: desksIn(kept.slims),
    desk: kept.desk && all[kept.desk] ? kept.desk : first.desk,
    boards: Object.fromEntries(Object.keys(all).map((name) => [name, kept.boards?.[name] ? board(kept.boards[name]) : (first.boards[name] ?? boardOf())])),
    focus: isCode(kept.focus ?? "") ? kept.focus! : first.focus,
    starred: Array.isArray(kept.starred) ? kept.starred.filter(isCode) : [],
    sort: (["family", "up", "down", "traded", "name"] as const).find((sort) => sort === kept.sort) ?? first.sort,
    alerts: Array.isArray(kept.alerts) ? kept.alerts.filter((each) => isCode(each?.code) && Number.isFinite(each.price)) : [],
    drawings: kept.drawings && typeof kept.drawings === "object" ? kept.drawings : {},
    ask: kept.ask === true,
    limit: typeof kept.limit === "number" ? kept.limit : null,
    letters: kept.letters !== false,
    welcomed: kept.welcomed === true,
  };
}

const first = fresh();
const still: State = { ...first, ...passing(first) };
let state = still;
let read = false;
/** Whether what's on the screen is only for a picture. Nothing of it is kept. */
let posing = false;
const listeners = new Set<() => void>();

export function openStore(pose?: Partial<State>) {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // Nowhere to keep it. It holds for this visit.
  }
  posing = pose !== undefined;
  const kept = posing ? fresh() : readKept(text);
  state = { ...kept, ...passing(kept), ...pose };
  read = true;
  if (pose?.focus) focus(pose.focus);
  listeners.forEach((listener) => listener());
}
export function closeStore() {
  save();
  read = false;
  state = still;
}
export const get = () => state;
let due: ReturnType<typeof setTimeout> | undefined;
export function save() {
  clearTimeout(due);
  due = undefined;
  if (!read || posing) return;
  const { caught: _, looking: _looking, draft: _draft, typed: _typed, place: _place, open: _open, trip: _trip, ticket: _ticket, shown: _shown, narrow: _narrow, fore: _fore, back: _back, worth: _worth, ...kept } = state;
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // The same.
  }
}
export function set(change: Partial<State> | ((state: State) => Partial<State>)) {
  state = { ...state, ...(typeof change === "function" ? change(state) : change) };
  listeners.forEach((listener) => listener());
  // A desk that's being pulled at changes sixty times a second, and is kept once.
  due ??= setTimeout(save, 800);
}
/** The clock goes on without anybody being told. */
export const keepClock = (clock: number) => void (state.clock = clock);
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** One thing out of all of it. It has to be the same thing while nothing has changed. */
export const useStore = <T,>(read: (state: State) => T): T => useSyncExternalStore(subscribe, () => read(state), () => read(still));

const slimmed = new WeakMap<Desk, Desk>();
/** The desk as it stands in this window. */
export function deskNow({ desk, desks, slims, narrow }: State): Desk {
  const wide = desks[desk];
  if (!narrow) return wide;
  if (slims[desk]) return slims[desk];
  if (!slimmed.has(wide)) slimmed.set(wide, slimOf(wide));
  return slimmed.get(wide)!;
}
export const setDesk = (make: (desk: Desk) => Desk) => set((now) => (now.narrow ? { slims: { ...now.slims, [now.desk]: make(deskNow(now)) } } : { desks: { ...now.desks, [now.desk]: make(deskNow(now)) } }));

/** One's own desks beside those that were here. Each has its charts as they are now. */
export function keepDesk(name: string) {
  set((now) => ({ desks: { ...now.desks, [name]: now.desks[now.desk] }, slims: now.slims[now.desk] ? { ...now.slims, [name]: now.slims[now.desk] } : now.slims, boards: { ...now.boards, [name]: boardNow(now) }, desk: name }));
}
const renamed = <T,>(all: Record<string, T>, from: string, to: string): Record<string, T> => Object.fromEntries(Object.entries(all).map(([name, value]) => [name === from ? to : name, value]));
export function renameDesk(from: string, to: string) {
  set((now) => ({ desks: renamed(now.desks, from, to), slims: renamed(now.slims, from, to), boards: renamed(now.boards, from, to), desk: now.desk === from ? to : now.desk }));
}
/** Away with it, and how to have it back. */
export function dropDesk(name: string): () => void {
  const { desks, slims, boards } = state;
  const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([each]) => each !== name));
  if (state.desk === name) goDesk("Trade");
  set((now) => ({ desks: without(now.desks), slims: without(now.slims), boards: without(now.boards) }));
  return () => {
    set({ desks, slims, boards });
    goDesk(name);
  };
}

export const boardNow = ({ boards, desk }: State): Board => boards[desk];
export const layoutNow = (state: State): Layout => boardNow(state).layouts[boardNow(state).many];
export function setBoard(change: (board: Board) => Board) {
  set((now) => ({ boards: { ...now.boards, [now.desk]: change(boardNow(now)) } }));
}
export const setLayout = (change: (layout: Layout) => Layout) => setBoard((board) => ({ ...board, layouts: { ...board.layouts, [board.many]: change(board.layouts[board.many]) } }));
export const setSlot = (at: number, change: Partial<Slot>) => setLayout((layout) => ({ ...layout, slots: layout.slots.map((slot, index) => (index === at ? { ...slot, ...change } : slot)) }));

/** Another desk, which is about whatever its own chart shows. */
export function goDesk(desk: string) {
  set({ desk, back: null });
  const { slots } = layoutNow(state);
  if (!slots.some(({ code }) => code === state.focus)) focus((slots[boardNow(state).active] ?? slots[0]).code);
}

/** Everything is about this one from here on: the chart that has the keys, the orders, the ticket. */
export function focus(code: string) {
  if (!isCode(code)) return;
  const { lot } = instruments.find((each) => each.code === code)!;
  set((now) => {
    const board = boardNow(now);
    const layout = layoutNow(now);
    const slots = layout.slots.map((slot, at) => (layout.linked.code || at === board.active ? { ...slot, code } : slot));
    return {
      focus: code,
      shown: null,
      draft: now.draft.code === code ? now.draft : { code, side: now.draft.side, kind: "market", quantity: lot },
      boards: { ...now.boards, [now.desk]: { ...board, layouts: { ...board.layouts, [board.many]: { ...layout, slots } } } },
    };
  });
}
