/*
 * Runs a sale against the clock on the wall. It sleeps until something is due,
 * stands still while nobody is looking, and writes everything down as it
 * happens: whatever becomes of this page, the next one goes on from there.
 */
import { chairOf, coming, fresh, promiseOf, seedOf, type House, type Open } from "./house.js";
import { change, getHouse } from "./keep.js";
import { affords } from "./money.js";
import { createSale, spent, type Happened, type SaleState } from "./sale.js";

export type Room = {
  state: SaleState;
  /** What's left of the promise, and of the purse, as the most that can be bid. */
  promised: number;
  afford: number;
  promise: number;
  spent: number;
  /** The promise has been pushed past. */
  broken: boolean;
  total: number;
  /** Everything stands still: there's something open over it, or nobody there. */
  held: boolean;
};
export type Engine = ReturnType<typeof createEngine>;
export type Why = "hidden" | "busy" | "elsewhere";

/** The clock of a test, or of a picture: it only goes when it's told to. */
export const GO = "gavel-go";
/** This long after everything starts moving again, a press was meant for something else. */
const DEAF = 500;

export function createEngine({ byHand = false }: { byHand?: boolean } = {}) {
  const house = getHouse();
  const sale = coming(house);
  const { purse, seed, held: many } = house;
  const run = createSale({ entries: sale.entries, seed: seedOf(house), paddle: chairOf(house.standing).paddle, pace: house.pace, purse, results: house.open?.results, under: house.open?.under });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  let since = 0;
  let begun = false;
  let going = false;
  let been = false;
  const holding = new Set<Why>();
  const listeners = new Set<() => void>();
  let hear: (happened: Happened, state: Readonly<SaleState>) => void = () => {};

  const view = (): Room => {
    const now = getHouse();
    const [out, promise] = [spent(run.state.results), promiseOf(now)];
    return { state: { ...run.state }, promised: affords(promise - out), afford: affords(purse - out), promise, spent: out, broken: Boolean(now.open?.broken) || out > promise, total: sale.entries.length, held: holding.size > 0 };
  };
  let seen = view();
  const show = () => {
    seen = view();
    listeners.forEach((listener) => listener());
  };
  const booksOf = (open: Open | null) => JSON.stringify([open?.results, open?.under]);
  let written = booksOf(house.open);
  /** Down in the books, to the last bid. */
  function note(more: Partial<Open> = {}) {
    if (run.state.phase === "over") return;
    const promise = promiseOf(getHouse());
    const open: Open = { promise, most: promise, ...getHouse().open, entries: sale.entries.map(({ lot, reserve }) => (reserve === undefined ? { lot } : { lot, reserve })), results: run.state.results, under: run.keep(), ...more };
    written = booksOf(open);
    change({ open });
  }

  function tell() {
    const news = run.news();
    if (!news.length) return;
    // First written down, and then said.
    if (news.some(({ kind }) => kind !== "say" && kind !== "out" && kind !== "lot")) note();
    for (const each of news) hear(each, run.state);
    show();
  }
  function wind() {
    clearTimeout(timer);
    if (!going || byHand) return;
    const due = run.due();
    if (Number.isFinite(due)) timer = setTimeout(pump, Math.max(0, due));
  }
  /** Lets go by what went by. */
  function pump() {
    const now = performance.now();
    if (going && !byHand) run.advance(now - last);
    last = now;
    tell();
    wind();
  }
  /** Before anything you do, time catches up. */
  const act = <T>(what: () => T): T => {
    pump();
    const said = what();
    tell();
    if (seen.state.hand !== run.state.hand) show();
    wind();
    return said;
  };
  function start() {
    if (going || !begun || holding.size) return;
    going = true;
    last = since = performance.now();
    if (!getHouse().open) note();
    // Whoever comes back sees where it is before anything happens.
    if (been) run.breathe();
    been = true;
    pump();
  }
  function stop() {
    if (!going) return;
    run.hand(false);
    pump();
    going = false;
    clearTimeout(timer);
    // If it's going on in another window, that one keeps the books.
    if (!holding.has("elsewhere")) note();
  }
  const hold = (why: Why, on: boolean) => {
    if (holding.has(why) === on) return;
    if (on) holding.add(why);
    else holding.delete(why);
    if (holding.size) stop();
    else start();
    show();
  };
  const onHidden = () => hold("hidden", document.hidden);
  const onGo = (event: Event) => {
    if (holding.size) return;
    run.advance((event as CustomEvent<number>).detail);
    tell();
  };

  return {
    house, sale,
    get room() { return seen; },
    subscribe: (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener)),
    begin(heard: typeof hear) {
      hear = heard;
      begun = true;
      document.addEventListener("visibilitychange", onHidden);
      if (byHand) addEventListener(GO, onGo);
      onHidden();
      start();
      return () => {
        stop();
        begun = false;
        hear = () => {};
        document.removeEventListener("visibilitychange", onHidden);
        removeEventListener(GO, onGo);
      };
    },
    hold,
    /** Nothing that's pressed now was meant for the sale. */
    get deaf() { return holding.size > 0 || performance.now() - since < DEAF; },
    hand: (raised: boolean) => act(() => run.hand(raised)),
    bid: (amount: number) => act(() => run.bid(amount)),
    onward: () => act(() => run.onward()),
    pace: (to: House["pace"]) => act(() => run.setPace(to)),
    /** You meant it. */
    push() {
      note({ broken: true });
      show();
    },
    /** The hammer was late, or a picture wants it now. */
    skip(time: number) {
      run.advance(time);
      tell();
      wind();
    },
    /** Whether it's still what the books say. */
    current: (now: House) => now.open !== null && now.seed === seed && now.held === many && booksOf(now.open) === written,
    /** What may have been changed on the way back in: the promise, and the letters. */
    look() {
      run.letters(getHouse().letters);
      seen = view();
    },
  };
}

/**
 * Whoever steps out for a moment finds it as it was: the same lot, the same bid,
 * the hammer where it hung. Only if the books say something else is it read out
 * of them again.
 */
let waiting: { byHand: boolean; engine: Engine } | null = null;
export function resume({ byHand }: { byHand: boolean }): Engine {
  if (waiting?.byHand !== byHand || !waiting.engine.current(getHouse())) waiting = { byHand, engine: createEngine({ byHand }) };
  waiting.engine.look();
  return waiting.engine;
}

/** For a picture: the evening sale, the crown, and it has just come down for you. */
export const posed = (): House => {
  const house = { ...fresh(3), purse: 4800, standing: 65, held: 4, kept: 4, seen: { crown: [0, 1, 2] } };
  return { ...house, open: { entries: coming(house).entries, results: [{ lot: "key", own: false, price: 750, to: "phone" }], promise: 3000, most: 3000 } };
};
export function playOut(engine: Engine) {
  for (let turns = 0; turns < 2000 && engine.room.state.phase !== "sold"; turns++) {
    const { phase, leader, ask } = engine.room.state;
    if (phase === "twice" && leader !== "you") engine.bid(ask);
    engine.skip(100);
  }
}

/** Nobody has to be there: with the letters in, it's held without you, from wherever it had got to. */
export function heldWithout(house: House) {
  const run = createSale({ entries: coming(house).entries, seed: seedOf(house), paddle: chairOf(house.standing).paddle, purse: house.purse, results: house.open?.results, under: house.open?.under });
  while (run.state.phase !== "over") {
    run.advance(4000);
    run.news();
  }
  return run.state.results;
}
