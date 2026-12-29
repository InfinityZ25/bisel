/*
 * Everything that can be done, as what was there before and what's there after.
 * The time is handed in, so that a minute can be a minute in a test as well.
 */
import { addDays, type DateString } from "@bisel/react";

import type { Interval, Rest, Rounds } from "./clock.js";
import { goOn, stop } from "./clock.js";
import { allPlates, fits, stackFor, totalOf, wayTo } from "./iron.js";
import type { LiftId } from "./lifts.js";
import { makePlan, type DayPlanned, type Plan, type SetPlanned } from "./plan.js";
import { beats, bests, estimate, hasRecords, type Best, type Session, type SetDone } from "./strength.js";
import { COUNTS_FROM, START, TODAY, strengthNow, withRecords, year } from "./year.js";

/** A record, for as long as the bar hasn't cooled, and what it beat. */
export type Fire = { at: number; set: SetDone; before: Best };
export type State = {
  version: 1;
  today: DateString;
  /** The Monday these four weeks began, and what each lift was good for then. */
  start: DateString;
  first: Record<string, number>;
  /** Whether the year that comes with it is still there. */
  given: boolean;
  /** What's been finished since. */
  own: Session[];
  moved: Record<string, DateString>;
  /** What's on each side, from the inside out, and the lift it was put there for. */
  stack: number[];
  laden: LiftId;
  bar: number;
  /** The plates there are. */
  plates: number[];
  /** What's going on today. */
  lift: LiftId;
  done: SetDone[];
  /** Until they're touched, they're what the plan asks for. */
  reps: number | null;
  effort: number | null;
  note: string;
  /** The day has been closed. */
  over: boolean;
  rest: Rest | null;
  /** Seconds between two sets that count. */
  resting: number;
  interval: Interval | null;
  rounds: Rounds;
  fire: Fire | null;
  /** What to remember the next time, by lift. */
  cues: Partial<Record<LiftId, string>>;
  /** Whoever's here has thrown a plate already, so they don't need telling. */
  threw: boolean;
};

/** It opens in the middle of a Monday: warm, one set in, and the heavy one next. */
export const opening = (): State => ({
  version: 1,
  today: TODAY,
  start: START,
  first: strengthNow(),
  given: true,
  own: [],
  moved: {},
  stack: [25, 20, 1.25],
  laden: "squat",
  bar: 20,
  plates: [...allPlates],
  lift: "squat",
  done: [
    { lift: "squat", weight: 50, reps: 5, effort: 5, warm: true },
    { lift: "squat", weight: 70, reps: 3, effort: 5, warm: true },
    { lift: "squat", weight: 100, reps: 2, effort: 5, warm: true },
    { lift: "squat", weight: 112.5, reps: 3, effort: 6 },
  ],
  reps: null,
  effort: null,
  note: "",
  over: false,
  rest: null,
  resting: 150,
  interval: null,
  rounds: { work: 40, rest: 20, rounds: 6 },
  fire: null,
  cues: { squat: "Belt one hole looser. Knees out on the way up.", bench: "Left hand a finger further out." },
  threw: false,
});

/** The heavy one, done, at this moment: what the whole thing is for. */
export const record = (at: number): State => act(act({ ...opening(), threw: true }, { type: "put", kg: 5 }, at), { type: "done" }, at);

/* ---- What follows from it ---- */

export const historyOf = (state: Pick<State, "given" | "own">): Session[] => (state.own.length ? withRecords([...(state.given ? year() : []), ...state.own]) : state.given ? year() : []);
export const planOf = (state: State, history: readonly Session[]): Plan => makePlan({ start: state.start, today: state.today, first: state.first, sessions: history, bar: state.bar, moved: state.moved });
/** Today's page of the plan, or none when there's nothing on it. */
export const pageOf = (plan: Plan, today: DateString): DayPlanned | null => plan.days.find((day) => day.date === today) ?? null;
export const nextDay = (plan: Plan, today: DateString): DayPlanned | null => plan.days.find((day) => day.date > today && day.state === "next") ?? null;

export type Turn = {
  /** What the plan asks for now. An extra set asks for what the last one did. */
  asked: SetPlanned;
  /** Which one it is, of those that count or of the warm-ups. */
  number: number;
  of: number;
  /** More than was asked for. */
  extra: boolean;
};
export function turnOf(state: Pick<State, "done" | "lift">, page: DayPlanned | null): Turn {
  const sets = page?.lifts.find((each) => each.lift === state.lift)?.sets ?? [];
  const done = state.done.filter((set) => set.lift === state.lift);
  const asked = sets[done.length];
  if (!asked) {
    const last = done[done.length - 1] ?? { weight: 20, reps: 5, effort: 7 };
    return { asked: { weight: last.weight, reps: last.reps, effort: Math.max(7, last.effort) }, number: done.filter((set) => !set.warm).length + 1, of: sets.filter((set) => !set.warm).length, extra: true };
  }
  const same = (set: { warm?: boolean }) => Boolean(set.warm) === Boolean(asked.warm);
  return { asked, number: sets.slice(0, done.length).filter(same).length + 1, of: sets.filter(same).length, extra: false };
}
/** What would be written down if it were done now. */
export function setNow(state: State, turn: Turn): SetDone {
  const weight = totalOf(state.stack, state.bar);
  const reps = state.reps ?? turn.asked.reps;
  // A warm-up with more on it than was meant isn't one.
  const warm = Boolean(turn.asked.warm) && weight <= turn.asked.weight * 1.05;
  return { lift: state.lift, weight, reps, effort: state.effort ?? turn.asked.effort, ...(warm && { warm }) };
}
/** The first weeks everything's a best, and that's no news. */
export const recordsCount = (history: readonly Session[]) => history.length >= COUNTS_FROM;
/** The best before this set: of all that's been, and of today. */
export const bestSoFar = (history: readonly Session[], state: Pick<State, "done" | "today" | "over">) => bests(state.over ? history : [...history, { day: state.today, sets: state.done, minutes: 0 }]);
/** The first lift that still has something to do, from this one on. */
export function liftAfter(page: DayPlanned | null, done: readonly SetDone[], from: LiftId): LiftId | null {
  if (!page) return null;
  const at = page.lifts.findIndex((each) => each.lift === from);
  const order = [...page.lifts.slice(at), ...page.lifts.slice(0, Math.max(0, at))];
  return order.find(({ lift, sets }) => done.filter((set) => set.lift === lift).length < sets.length)?.lift ?? null;
}

/* ---- What can be done ---- */

export type Act =
  | { type: "put"; kg: number }
  | { type: "take"; /** From the outside: 0 is the last one that went on. */ from?: number }
  | { type: "load"; stack: number[] }
  | { type: "strip" }
  | { type: "reps"; reps: number }
  | { type: "effort"; effort: number }
  | { type: "done" }
  | { type: "lift"; lift: LiftId }
  | { type: "change"; index: number; set: Partial<SetDone> }
  | { type: "drop"; index: number }
  | { type: "note"; note: string }
  | { type: "cue"; lift: LiftId; cue: string }
  | { type: "rest"; seconds: number }
  | { type: "longer"; seconds: number }
  | { type: "rested" }
  | { type: "resting"; seconds: number }
  | { type: "rounds"; rounds: Rounds }
  | { type: "go" }
  | { type: "hold" }
  | { type: "quit" }
  | { type: "finish" }
  | { type: "onward" }
  | { type: "put-off"; slot: string; to: DateString }
  | { type: "gym"; bar?: number; plates?: number[] }
  | { type: "empty"; first: Record<string, number> }
  | { type: "again" };

/** What to call it when it's taken back: "Undo: set done". Nothing for what isn't worth a step. */
export function nameOf(act: Act): string | null {
  switch (act.type) {
    case "put": return `${act.kg} on`;
    case "take": return "plate off";
    case "load": case "strip": return "loading";
    case "reps": return "counting";
    case "done": return "set done";
    case "change": case "drop": return "set changed";
    case "finish": return "session finished";
    case "onward": return "going on";
    case "put-off": return "day moved";
    case "empty": case "again": return "starting over";
    default: return null;
  }
}

/** Whatever's on the bar once someone has had a hand in it is meant for the lift that's on. */
const laid = (state: State, stack: number[], more?: Partial<State>): State => ({ ...state, stack, laden: state.lift, ...more });
/**
 * The sets of today with a flame where one belongs, worked out again after one
 * has been put right. The iron only goes on glowing for a set that still is what
 * it was lit for.
 */
function regrade(state: State, done: SetDone[], fire: Fire | null): State {
  const history = historyOf(state).filter(({ day }) => day !== state.today);
  const best = bests(history);
  const sets = done.map(({ record: _, ...set }): SetDone => {
    if (set.warm || !set.reps) return set;
    const before = best[set.lift];
    const record = recordsCount(history) && hasRecords(set.lift) && beats(set.weight, set.reps, before);
    if (!before || beats(set.weight, set.reps, before)) best[set.lift] = { ...set, day: state.today };
    return record ? { ...set, record } : set;
  });
  const stands = fire && sets.some((set) => set.record && set.lift === fire.set.lift && set.weight === fire.set.weight && set.reps === fire.set.reps);
  const next = { ...state, done: sets, fire: stands ? fire : null };
  if (!state.over) return next;
  // The day has been written down already, and that's where it has to be right.
  const own = state.own.flatMap((each) => (each.day !== state.today ? [each] : sets.length ? [{ ...each, sets }] : []));
  return { ...next, own, over: sets.length > 0 };
}
/** The same set, for a fire that has been to JSON and back. */
const lit = ({ fire, done }: State, index: number) => fire !== null && done[index]?.lift === fire.set.lift && done[index].weight === fire.set.weight && done[index].reps === fire.set.reps;

export function act(state: State, doing: Act, now: number): State {
  switch (doing.type) {
    case "put":
      return fits(state.stack, doing.kg) ? laid(state, [...state.stack, doing.kg], { threw: true }) : state;
    case "take": {
      const at = state.stack.length - 1 - (doing.from ?? 0);
      return at < 0 ? state : laid(state, state.stack.toSpliced(at, 1));
    }
    case "load":
      return laid(state, doing.stack, { threw: true });
    case "strip":
      return laid(state, []);
    case "reps":
      return { ...state, reps: Math.min(30, Math.max(0, doing.reps)) };
    case "effort":
      return { ...state, effort: doing.effort };
    case "done": {
      const history = historyOf(state);
      const page = pageOf(planOf(state, history), state.today);
      const set = setNow(state, turnOf(state, page));
      const before = bestSoFar(history, state)[set.lift];
      const record = !set.warm && recordsCount(history) && hasRecords(set.lift) && beats(set.weight, set.reps, before);
      const done = [...state.done, record ? { ...set, record } : set];
      const seconds = set.warm ? Math.min(60, state.resting) : state.resting;
      return {
        ...state,
        done,
        lift: liftAfter(page, done, state.lift) ?? state.lift,
        reps: null,
        effort: null,
        over: false,
        rest: { from: now, until: now + seconds * 1000 },
        fire: record ? { at: now, set, before: before! } : state.fire,
      };
    }
    case "lift":
      return doing.lift === state.lift ? state : { ...state, lift: doing.lift, reps: null, effort: null };
    case "change": {
      const done = state.done.map((set, index) => (index === doing.index ? { ...set, ...doing.set } : set));
      // Put right and still the best there has been, it's that one that glows.
      return regrade(state, done, lit(state, doing.index) ? { ...state.fire!, set: done[doing.index] } : state.fire);
    }
    case "drop":
      return regrade(state, state.done.toSpliced(doing.index, 1), lit(state, doing.index) ? null : state.fire);
    case "note":
      return { ...state, note: doing.note };
    case "cue":
      return { ...state, cues: { ...state.cues, [doing.lift]: doing.cue } };
    case "rest":
      return { ...state, rest: { from: now, until: now + doing.seconds * 1000 } };
    case "longer": {
      if (!state.rest) return state;
      const until = Math.max(now, Math.max(now, state.rest.until) + doing.seconds * 1000);
      return { ...state, rest: { ...state.rest, until } };
    }
    case "rested":
      return { ...state, rest: null };
    case "resting":
      return { ...state, resting: doing.seconds };
    case "rounds":
      return { ...state, rounds: doing.rounds };
    case "go":
      // One clock at a time.
      return { ...state, interval: { ...state.rounds, from: now }, rest: null };
    case "hold":
      return state.interval ? { ...state, interval: state.interval.paused === undefined ? stop(state.interval, now) : goOn(state.interval, now) } : state;
    case "quit":
      return { ...state, interval: null };
    case "finish": {
      if (!state.done.length) return state;
      const slot = pageOf(planOf(state, historyOf(state)), state.today)?.slot;
      const sets = state.done;
      const session: Session = { day: state.today, slot, sets, minutes: 14 + Math.round(sets.length * 3.4), ...(state.note.trim() && { note: state.note.trim() }) };
      return { ...state, own: [...state.own.filter((each) => each.day !== state.today), session], over: true, rest: null, interval: null };
    }
    case "onward": {
      const plan = planOf(state, historyOf(state));
      const next = nextDay(plan, state.today);
      // The four weeks are over: the next four begin where these ended.
      const on = next ? {} : { start: addDays(state.start, 28), first: plan.most, moved: {} };
      const later = { ...state, ...on };
      const day = next ?? makePlan({ start: later.start, today: addDays(later.start, -1), first: later.first, sessions: historyOf(state), bar: state.bar }).days[0];
      const lift = day.lifts[0].lift;
      return { ...later, today: day.date, lift, laden: lift, stack: stackFor(day.lifts[0].sets[0].weight, state.bar, state.plates).stack, done: [], note: "", reps: null, effort: null, over: false, rest: null, fire: null };
    }
    case "put-off":
      return { ...state, moved: { ...state.moved, [doing.slot]: doing.to } };
    case "gym": {
      const bar = doing.bar ?? state.bar;
      const plates = doing.plates ?? state.plates;
      return { ...state, bar, plates };
    }
    case "empty":
      return { ...opening(), given: false, first: doing.first, start: state.today > TODAY ? mondayAt(state.today) : mondayAt(TODAY), today: mondayAt(state.today), done: [], stack: [], cues: {}, bar: state.bar, plates: state.plates, resting: state.resting, threw: true };
    case "again":
      return { ...opening(), bar: state.bar, plates: state.plates, resting: state.resting };
  }
}
const mondayAt = (day: DateString) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export type Way = { off: number[]; on: number[]; stack: number[]; /** What it comes to. */ weight: number };
/** What to do to the bar to have on it what's asked for, or the nearest under it that these plates make. */
export function toLoad({ stack, bar, plates }: Pick<State, "stack" | "bar" | "plates">, weight: number): Way {
  const exact = wayTo(stack, weight, bar, plates);
  if (exact) return { ...exact, weight };
  const near = stackFor(weight, bar, plates).stack;
  const under = totalOf(near, bar);
  return { ...(wayTo(stack, under, bar, plates) ?? { off: stack.toReversed(), on: near, stack: near }), weight: under };
}
/** How much better a record is, in what it would be for one. */
export const gained = ({ set, before }: Fire) => estimate(set.weight, set.reps) - estimate(before.weight, before.reps);

/* ---- Taken back ---- */

/** One thing that was done: what to call it, and what was there before of whatever it changed. Nothing else is in it, so taking it back touches nothing else. */
export type Step = { name: string; was: Partial<State>; /** Several of a kind in a row are one: six taps are one count, and one undo. */ kind?: string };
export function stepOf(before: State, doing: Act, after: State): Step | null {
  const name = nameOf(doing);
  if (!name) return null;
  const changed = (Object.keys(after) as (keyof State)[]).filter((key) => key !== "threw" && after[key] !== before[key]);
  // Whoever takes a set back wants to be where they did it.
  if (doing.type === "done") changed.push("lift");
  return { name, was: Object.fromEntries(changed.map((key) => [key, before[key]])), ...(doing.type === "reps" && { kind: "reps" }), ...(doing.type === "change" && { kind: `change ${doing.index}` }) };
}
export function withStep(steps: readonly Step[], step: Step, most: number): Step[] {
  const last = steps.at(-1);
  if (last?.kind && last.kind === step.kind) return [...steps.slice(0, -1), { ...step, was: { ...step.was, ...last.was } }];
  return [...steps.slice(1 - most), step];
}
/** Time isn't taken back: a rest that would have ended by now has. */
export function takeBack(state: State, { was }: Step, now: number): State {
  const next = { ...state, ...was };
  return was.rest && was.rest.until <= now ? { ...next, rest: null } : next;
}
