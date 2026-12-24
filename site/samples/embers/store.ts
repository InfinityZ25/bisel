/*
 * The game, outside the page. A winter is kept as its seed and everything that
 * was done in it, so there's nothing in the box that could be broken: whatever
 * can't be done again is where it stops. What's on screen follows behind, one
 * thing at a time, and catches up at once when somebody goes on playing.
 */
import { useSyncExternalStore } from "react";

import { cardNames, type CardName } from "./rules/cards.js";
import { charmNames, type CharmName } from "./rules/charms.js";
import { creatureNames, type CreatureName } from "./rules/creatures.js";
import type { Heard } from "./rules/fight.js";
import { tellOf } from "./rules/tell.js";
import { beginRun, copyRun, nightOf, step, winters, type Action, type Run } from "./rules/run.js";

const KEY = "bisel-embers";
const VERSION = 1;
/** Winters it remembers. */
const MANY = 40;

export type Past = { seed: string; keeper: string; winter: number; won: boolean; nights: number; turns: number; last: CardName | null; coal: number; when: number };
type Going = { seed: string; winter: number; did: Action[] };
export type Kept = {
  going: Going | null;
  past: Past[];
  /** What has been seen, for the almanac. */
  cards: CardName[];
  charms: CharmName[];
  creatures: CreatureName[];
  /** The hardest winter that's open. */
  open: number;
  /** Whether somebody has been told how it goes. */
  told: boolean;
};
export type State = Kept & {
  /** The box has been looked in. */
  ready: boolean;
  /** How things are. */
  run: Run | null;
  /** How things look: the same, or a moment ago. */
  shown: Run | null;
  /** What's being shown right now. */
  busy: boolean;
  /** Whether that's their turn, and not something of yours. */
  theirs: boolean;
  /** How many steps can be taken back. */
  back: number;
  /** What came of the last thing, in words. */
  said: string;
};

const empty: Kept = { going: null, past: [], cards: [], charms: [], creatures: [], open: 0, told: false };
let state: State = { ...empty, ready: false, run: null, shown: null, busy: false, theirs: false, back: 0, said: "" };
/** How it was before each thing that can be taken back. */
let before: Run[] = [];
/** Shown and not lived: nothing of it is kept. */
let posing = false;
/** Nothing takes any time. */
let fast = false;
const listeners = new Set<() => void>();
const tell = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};

/* ---- The box ---- */

const only = <T extends string>(all: readonly T[], some: unknown): T[] => (Array.isArray(some) ? all.filter((each) => some.includes(each)) : []);
const whole = (value: unknown, least: number, most: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(most, Math.max(least, Math.round(value))) : least);
const isPast = (each: unknown): each is Past => {
  const past = each as Past | null;
  return !!past && typeof past === "object" && typeof past.seed === "string" && typeof past.keeper === "string" && typeof past.won === "boolean" && [past.winter, past.nights, past.turns, past.coal, past.when].every((value) => typeof value === "number" && Number.isFinite(value)) && past.winter in winters && (past.last === null || cardNames.includes(past.last));
};
/** Reads what was kept. Whatever makes no sense is as if it had never been there. */
export function revive(text: string | null): Kept {
  let read: Record<string, unknown> | null = null;
  try {
    read = JSON.parse(text ?? "null");
  } catch {
    // Not ours, or not whole.
  }
  if (!read || typeof read !== "object" || read.version !== VERSION) return empty;
  const going = read.going as Going | null | undefined;
  return {
    going: going && typeof going === "object" && typeof going.seed === "string" && Array.isArray(going.did) ? { seed: going.seed, winter: whole(going.winter, 0, winters.length - 1), did: going.did.filter((each) => each && typeof each === "object") } : null,
    past: Array.isArray(read.past) ? read.past.filter(isPast).slice(0, MANY) : [],
    cards: only(cardNames, read.cards),
    charms: only(charmNames, read.charms),
    creatures: only(creatureNames, read.creatures),
    open: whole(read.open, 0, winters.length - 1),
    told: read.told === true,
  };
}
export const written = ({ going, past, cards, charms, creatures, open, told }: Kept) => JSON.stringify({ version: VERSION, going, past, cards, charms, creatures, open, told });

/** Does it all again. Where something can't be done, that's as far as it had got. */
export function relive({ seed, winter, did }: Going): { run: Run; did: Action[]; before: Run[] } {
  let run = beginRun(seed, winter);
  const done: Action[] = [];
  let kept: Run[] = [];
  for (const action of did) {
    const next = step(run, action);
    if (!next) break;
    kept = next.luck || next.run.place.at === "over" ? [] : [...kept, run];
    run = next.run;
    done.push(action);
  }
  return { run, did: done, before: kept };
}

function keep() {
  if (posing) return;
  try {
    localStorage.setItem(KEY, written(state));
  } catch {
    // Nowhere to keep it. It holds for as long as the page is open.
  }
}
/** Looks in the box, once there's a window to have one. */
export function wakeUp({ quickly = false } = {}) {
  fast = quickly;
  if (state.ready) return;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // The same.
  }
  const kept = revive(text);
  const lived = kept.going && relive(kept.going);
  before = lived?.before ?? [];
  tell({ ...kept, going: kept.going && lived && { ...kept.going, did: lived.did }, ready: true, run: lived?.run ?? null, shown: lived?.run ?? null, back: before.length });
  // Another tab is the same winter: whoever moved last is right.
  addEventListener("storage", (event) => {
    if (event.key !== KEY || posing) return;
    settle();
    const now = revive(event.newValue);
    const there = now.going && relive(now.going);
    before = there?.before ?? [];
    tell({ ...now, run: there?.run ?? null, shown: there?.run ?? null, back: before.length });
  });
}

/* ---- What has happened, one thing after another ---- */

type Beat = { heard: Heard | null; run: Run };
let queue: Beat[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
/** Pressed again while it's going on: it's got the point. */
let hurried = false;
/** A card is being given to the coal, and not played. */
let feeding = false;
const watchers = new Set<(heard: Heard, run: Run, was: Run | null) => void>();
/** Hears of each thing at the moment it should be seen. */
export function watch(watcher: (heard: Heard, run: Run, was: Run | null) => void) {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

/** Milliseconds a card takes from the hand to what it does. */
export const FLIGHT = 150;
/** Milliseconds from one thing to the next. */
const waits: Record<Heard["what"], number> = {
  turn: 160, draw: 120, shuffle: 340, play: FLIGHT, hit: 110, burn: 130, smoke: 130, crack: 170, shelter: 130, kindling: 110, warmth: 90, coal: 150, habit: 130, charm: 170, asks: 0, gone: 180,
  fall: 420, angry: 620, act: 300, hurt: 190, frost: 260, chill: 200, steal: 220, ice: 220, might: 200, end: 330, won: 620, lost: 1150,
};
/** What's fed to the coal burns for as long as it takes to see it go. */
const FED = 560;

function settle() {
  clearTimeout(timer);
  queue = [];
  hurried = false;
  if (state.busy || state.shown !== state.run) tell({ shown: state.run, busy: false, theirs: false });
}
function next() {
  const beat = queue.shift();
  if (!beat?.heard) return settle();
  const { heard, run } = beat;
  const was = state.shown;
  tell({ shown: run, busy: true });
  watchers.forEach((watcher) => watcher(heard, run, was));
  timer = setTimeout(next, (heard.what === "gone" && feeding ? FED : waits[heard.what]) * (hurried ? 0.3 : 1));
}
/** Ends the turn. While they're having theirs, it gets on with it. */
export function endTurn() {
  if (state.busy && state.theirs) hurried = true;
  else doing({ do: "end" });
}
/** Goes on to what it has come to. */
export const catchUp = () => settle();
export const hurry = () => {
  hurried = true;
};

const seeing = (run: Run): Pick<Kept, "cards" | "charms" | "creatures"> => {
  const { place } = run;
  const cards = new Set([...state.cards, ...run.deck.map((card) => card.kind), ...(place.at === "spoils" ? place.cards : []), ...(place.at === "trader" ? place.goods.flatMap((good) => (good.what === "card" ? [good.kind] : [])) : []), ...(place.at === "fight" && place.fight.frosts ? (["frost"] as const) : [])]);
  const charms = new Set([...state.charms, ...run.charms, ...(place.at === "shelf" ? place.charms : []), ...(place.at === "trader" ? place.goods.flatMap((good) => (good.what === "charm" ? [good.charm] : [])) : [])]);
  const creatures = new Set([...state.creatures, ...(place.at === "fight" ? place.fight.foes.map((foe) => foe.kind) : [])]);
  return { cards: cardNames.filter((each) => cards.has(each)), charms: charmNames.filter((each) => charms.has(each)), creatures: creatureNames.filter((each) => creatures.has(each)) };
};

/** Does something, if it can be done now, and says whether it was. */
export function doing(action: Action): boolean {
  settle();
  const { run, going } = state;
  if (!run || !going) return false;
  const beats: { heard: Heard; run: Run }[] = [];
  const made = step(run, action, (heard, now) => beats.push({ heard, run: copyRun(now) }));
  if (!made) return false;
  const over = made.run.place.at === "over" && made.run.place;
  // Once it's over it's over: that's written down, and can't be taken back.
  before = made.luck || over ? [] : [...before, run];
  const { seed, keeper, winter, tally, coal } = made.run;
  const past: Past[] = over ? [{ seed, keeper, winter, won: over.won, nights: nightOf(made.run), turns: tally.turns, last: tally.last, coal, when: Date.now() }, ...state.past].slice(0, MANY) : state.past;
  state = { ...state, ...seeing(made.run), run: made.run, going: { ...going, did: [...going.did, action] }, back: before.length, past, theirs: action.do === "end", said: tellOf(beats), open: over && over.won ? Math.max(state.open, Math.min(winters.length - 1, winter + 1)) : state.open };
  keep();
  feeding = action.do === "feed";
  if (fast || !beats.length || document.hidden) settle();
  else {
    queue = [...beats, { heard: null, run: made.run }];
    next();
  }
  return true;
}
/** Takes the last thing back, unless luck has come into it since. */
export function undo(): boolean {
  settle();
  const last = before.pop();
  if (!last || !state.going) return false;
  tell({ run: last, shown: last, back: before.length, going: { ...state.going, did: state.going.did.slice(0, -1) } });
  keep();
  return true;
}
/** Sets out. */
export function setOut(seed: string, winter: number) {
  settle();
  before = [];
  const run = beginRun(seed, winter);
  tell({ going: { seed, winter, did: [] }, run, shown: run, back: 0 });
  tell(seeing(run));
  keep();
}
/** Back to the door. A winter that isn't over is given up. */
export function goHome() {
  settle();
  before = [];
  tell({ going: null, run: null, shown: null, back: 0 });
  keep();
}
export function wasTold() {
  if (state.told) return;
  tell({ told: true });
  keep();
}
/** Everything it remembers, gone. What it was is given back, for whoever changes their mind. */
export function forget() {
  const was = written(state);
  settle();
  before = [];
  tell({ ...empty, run: null, shown: null, back: 0 });
  keep();
  return () => {
    const kept = revive(was);
    const lived = kept.going && relive(kept.going);
    before = lived?.before ?? [];
    tell({ ...kept, run: lived?.run ?? null, shown: lived?.run ?? null, back: before.length });
    keep();
  };
}
/** Puts something up to be looked at. It's never kept, and what's in the box stays as it is. */
export function pose(run: Run, past: Past[] = []) {
  posing = true;
  settle();
  before = [];
  tell({ ...empty, past, told: true, ready: true, run, shown: run, back: 0, going: { seed: run.seed, winter: run.winter, did: [] } });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const [now, atFirst] = [() => state, (() => {
  const first = state;
  return () => first;
})()];
export const getState = now;
export const useEmbers = () => useSyncExternalStore(subscribe, now, atFirst);

if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => document.hidden && settle());
