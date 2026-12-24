/*
 * A sale, as rules and a clock. It knows nothing of the page: it's told how much
 * time went by and what your arm did, and says what happened. The same seed and
 * the same arm give the same sale.
 */
import { bidders, stepsOver, type BidderId, type View, type Who } from "./bidders.js";
import * as calls from "./calls.js";
import type { Said } from "./calls.js";
import { chance } from "./chance.js";
import { lotOf, type Lot } from "./lots.js";
import { costs, under, up } from "./money.js";

/** One thing that's coming up. */
export type Entry = {
  lot: string;
  /** Yours: you sit on your hands, and it isn't sold for less than this. */
  reserve?: number;
  /** What it says in your sealed envelope. */
  letter?: number;
};
export type Pace = "brisk" | "unhurried" | "hand";
export type Phase = "shown" | "open" | "once" | "twice" | "falling" | "sold" | "passed" | "over";
export type How = "plain" | "jump" | "letter" | "tie" | "saved";
export type Bid = { by: Who; amount: number; at: number; how: How };
export type Result = { lot: string; own: boolean; price: number; to: Who | null };

/** A lot that's in the middle of being sold, as it's written down: enough to go on from, whatever became of the page. */
export type Underway = {
  phase: "open" | "once" | "twice" | "falling";
  now: number;
  price: number | null;
  leader: Who | null;
  ask: number;
  bids: Bid[];
  out: BidderId[];
  /** What everyone would give for it, and how they feel about you. */
  limits: Record<BidderId, number>;
  grudge: number;
  lulls: number;
  itched: boolean;
  lettered: boolean;
  /** Where chance had got to. */
  luck: number;
};

export type Happened =
  | { kind: "lot" | "back" | "open" | "once" | "twice" | "fall" | "caught" | "passed" | "over" | "say" | "letterEnd" }
  | { kind: "bid"; bid: Bid; steps: number }
  | { kind: "out"; who: BidderId }
  | { kind: "sold"; to: Who; price: number };

export type SaleState = {
  index: number;
  entry: Entry;
  lot: Lot;
  phase: Phase;
  /** Milliseconds of sale since it began, and when this phase did. */
  now: number;
  since: number;
  /** When it ends if nobody does anything. Infinity when it waits for you. */
  ends: number;
  price: number | null;
  leader: Who | null;
  /** What the next bid has to be. */
  ask: number;
  /** Latest first. */
  bids: Bid[];
  out: BidderId[];
  /** Who's about to bid, and when. */
  keen: Partial<Record<Who, number>>;
  said: Said;
  /** From 0 to 1. */
  tense: number;
  /** Since when your arm has been on its way up. */
  hand: number | null;
  results: Result[];
};

/** While an arm is going up everything waits for it, but not for ever. */
export const PATIENCE = 7000;
/** The hammer takes this long to come down, and until it lands it can be stopped. */
export const FALL = 460;
/** How long a person takes to see a figure change. Until then they're bidding what they saw. */
export const BLINK = 300;
/** Whoever has been away gets this long to see where it is, before anything happens to them. */
export const WELCOME = 2200;

const nice = (amount: number) => Math.max(5, under(amount));
export const opensAt = (entry: Entry) => entry.reserve ?? nice(lotOf(entry.lot).estimate[0] * 0.55);

/** What your own bids have cost so far in a sale, with what the house adds. */
export const spent = (results: Result[]) => results.reduce((sum, { to, own, price }) => sum + (to === "you" && !own ? costs(price) : 0), 0);

export type Sale = ReturnType<typeof createSale>;

export type SaleOptions = {
  entries: Entry[];
  seed: number;
  paddle: number;
  pace?: Pace;
  /** What there is to spend: a letter never writes past it, whatever it says. */
  purse?: number;
  /** What was sold before someone left in the middle: it goes on after that. */
  results?: Result[];
  /** And how far the next one had got. */
  under?: Underway;
};

export function createSale({ entries: given, seed, paddle, pace = "brisk", purse = Infinity, results = [], under: was }: SaleOptions) {
  const entries = given.map((entry) => ({ ...entry }));
  const luck = chance(seed + results.length * 7919, was?.luck);
  const { pick, next } = luck;
  let happened: Happened[] = [];
  let limits = {} as Record<BidderId, number>;
  let grudge = 0;
  let lulls = 0;
  let itched = false;
  let lettered = false;
  let waited = false;
  let steady: Pace = pace;

  const at = Math.min(results.length, entries.length - 1);
  const state: SaleState = {
    index: at, entry: entries[at], lot: lotOf(entries[at].lot), phase: "shown", now: 0, since: 0, ends: 0,
    price: null, leader: null, ask: 0, bids: [], out: [], keen: {}, said: { text: "", weight: 0 }, tense: 0, hand: null, results: [...results],
  };

  const slow = () => (steady === "brisk" ? 1 : 1.8);
  /** How long he gives it. If you set the pace it's until you say so. */
  const gives = (time: number) => (steady === "hand" ? Infinity : time * slow());
  const tell = (event: Happened) => void happened.push(event);
  const speak = (said: Said) => {
    state.said = said;
    tell({ kind: "say" });
  };
  const enter = (phase: Phase, lasts: number) => {
    state.phase = phase;
    state.since = state.now;
    state.ends = state.now + lasts;
  };
  const yours = () => state.entry.reserve !== undefined;
  const live = () => state.phase === "open" || state.phase === "once" || state.phase === "twice";

  function measure() {
    const { price, lot: { estimate: [low, high] }, bids } = state;
    const dear = price === null ? 0 : Math.min(1, Math.max(0, (price - low * 0.6) / (high - low * 0.6)));
    state.tense = Math.min(1, Math.max(0, bids.length - 2) / 10 * 0.6 + dear * 0.45);
  }

  /** Everyone looks at it again. What they had half made up their minds to do, they do. */
  function think() {
    const before = state.keen;
    state.keen = {};
    if (!live()) return;
    const { lot, ask, price, leader, bids, entry } = state;
    const beaten: View["beaten"] = {};
    for (let index = 1; index < bids.length; index++) {
      const { by } = bids[index];
      if (by !== "you") beaten[by] = (beaten[by] ?? 0) + 1;
    }
    for (const bidder of bidders) {
      if (leader === bidder.id || state.out.includes(bidder.id)) continue;
      const plan = bidder.plan({ lot, ask, price, leader, phase: state.phase as View["phase"], bids, beaten, grudge }, limits[bidder.id], luck);
      if (plan === "out") {
        state.out = [...state.out, bidder.id];
        // Whoever never bid doesn't make a show of it.
        if (bids.some(({ by }) => by === bidder.id)) tell({ kind: "out", who: bidder.id });
      } else if (plan) {
        const at = state.now + plan.after * (steady === "brisk" ? 1 : 1.35);
        const was = before[bidder.id];
        state.keen[bidder.id] = was === undefined ? at : Math.max(state.now + 450, Math.min(at, was + 400));
      }
    }
    if (entry.letter && leader !== "you") {
      if (ask <= entry.letter && costs(ask) <= purse - spent(state.results)) state.keen.you = state.now + luck.within(1100, 1700);
      else if (lettered) {
        lettered = false;
        tell({ kind: "letterEnd" });
        speak(ask <= entry.letter ? calls.letterBack(paddle) : calls.lettersEnd(paddle));
      }
    }
  }

  const quiet = () => (steady === "hand" && state.price !== null ? Infinity : (3500 - 1300 * state.tense) * slow());

  function show() {
    const entry = entries[state.index];
    Object.assign(state, { entry, lot: lotOf(entry.lot), price: null, leader: null, ask: opensAt(entry), bids: [], out: [], keen: {}, tense: 0 });
    limits = Object.fromEntries(bidders.map((bidder) => [bidder.id, bidder.limit(state.lot, luck)])) as typeof limits;
    // Somebody always wants what's being sold by someone in the room a little less than they did.
    lulls = 0;
    itched = waited = false;
    lettered = Boolean(entry.letter);
    enter("shown", gives(7000));
    tell({ kind: "lot" });
    speak(calls.introduce(state.lot, state.index + 1, state.ask, yours(), pick));
  }

  /** Where it was, or a step before that: nobody comes back to a hammer on its way down. */
  function back({ phase, limits: theirs, grudge: cross, lulls: times, itched: scratched, lettered: written, luck: _, ...rest }: Underway) {
    Object.assign(state, structuredClone(rest));
    limits = { ...theirs };
    [grudge, lulls, itched, lettered] = [cross, times, scratched, written];
    measure();
    const to = ({ open: "open", once: "open", twice: "once", falling: "twice" } as const)[phase];
    enter(to, WELCOME + (to === "open" ? quiet() : gives(2600)));
    speak(calls.back(state.price, state.leader, state.ask, paddle));
    tell({ kind: "back" });
    think();
    for (const who of Object.keys(state.keen) as Who[]) state.keen[who]! += WELCOME * 0.6;
  }

  function open() {
    enter("open", quiet());
    tell({ kind: "open" });
    think();
  }

  function take(by: Who, amount: number, how: How) {
    const before = state.price ?? state.ask;
    const steps = state.price === null ? 1 : stepsOver(before, amount);
    const late = state.phase === "falling";
    const rival = state.leader;
    const bid: Bid = { by, amount, at: state.now, how: late && by === "you" ? "saved" : how === "plain" && steps > 1 ? "jump" : how };
    if (by === "you" && rival === "struth") grudge += 0.5;
    state.bids = [bid, ...state.bids];
    Object.assign(state, { price: amount, leader: by, ask: up(amount) });
    measure();
    enter("open", quiet());
    tell({ kind: "bid", bid, steps });
    speak(
      bid.how === "tie" ? calls.tied(amount, paddle)
      : bid.how === "saved" ? calls.saved(amount, paddle, pick)
      : bid.how === "letter" ? calls.letter(amount, paddle, pick)
      : steps >= 3 ? calls.jumped(by, amount, paddle, pick)
      : calls.call(by, amount, state.ask, state.tense, paddle, pick),
    );
    think();
  }

  function close(to: Who | null) {
    const result: Result = { lot: state.entry.lot, own: yours(), price: to ? state.price! : 0, to };
    state.results = [...state.results, result];
    state.keen = {};
    state.hand = null;
    enter(to ? "sold" : "passed", gives(to ? 6200 : 4200));
    if (to) tell({ kind: "sold", to, price: state.price! });
    else tell({ kind: "passed" });
    speak(to ? calls.sold(state.price!, to, paddle, yours(), pick) : calls.passed(yours(), false));
  }

  /** What was due, happens. */
  function turn() {
    const [who] = (Object.entries(state.keen) as [Who, number][]).sort((one, other) => one[1] - other[1]).find(([, at]) => at <= state.now) ?? [];
    if (who === "you") return take("you", state.ask, "letter");
    if (who) {
      const { lot, ask, price, leader, bids, phase } = state;
      // They look once more before they lift it: how far they jump is decided now.
      const plan = bidders.find((each) => each.id === who)!.plan({ lot, ask, price, leader, bids, beaten: {}, grudge, phase: phase as View["phase"] }, limits[who] * (who === "struth" ? 1.3 : 1), luck);
      delete state.keen[who];
      take(who, plan && plan !== "out" ? plan.amount : ask, "plain");
      return;
    }
    switch (state.phase) {
      case "shown":
        return open();
      case "open":
        if (state.price === null) {
          lulls++;
          if (lulls === 1) speak(calls.lull(state.lot, 0));
          else if (lulls === 2 && !yours()) {
            state.ask = nice(state.ask * 0.6);
            speak(calls.lower(state.ask, pick));
          } else return close(null);
          enter("open", 3200 * slow());
          return think();
        }
        if (steady !== "hand" && lulls < 1 && state.tense < 0.55 && next() < 0.45) {
          lulls++;
          speak(calls.lull(state.lot, state.index + 1));
          state.ends = state.now + 2800 * slow();
          return;
        }
        enter("once", gives(2600));
        tell({ kind: "once" });
        speak(calls.once(state.price, state.leader!, paddle, state.tense));
        return think();
      case "once":
        enter("twice", gives(2500));
        tell({ kind: "twice" });
        speak(calls.twice());
        return think();
      case "twice":
        enter("falling", FALL);
        state.keen = {};
        return tell({ kind: "fall" });
      case "falling":
        return close(state.leader);
      case "sold":
      case "passed":
        if (state.index + 1 >= entries.length) {
          enter("over", Infinity);
          return tell({ kind: "over" });
        }
        state.index++;
        return show();
    }
  }

  const due = () => Math.max(0, Math.min(state.ends, ...Object.values(state.keen)) - state.now);
  const held = () => (state.hand === null ? Infinity : state.now - state.hand);
  const waits = () => live() && held() < PATIENCE;

  /** Everything that happened since it was last asked. */
  const news = () => {
    const all = happened;
    happened = [];
    return all;
  };

  if (results.length >= entries.length) (enter("over", Infinity), tell({ kind: "over" }));
  else if (was) back(was);
  else show();

  return {
    state: state as Readonly<SaleState>,
    news,
    /** How far this lot has got, to be written down. Nothing until somebody has been asked for something, and nothing once it's sold. */
    keep(): Underway | undefined {
      const { phase, now, price, leader, ask, bids, out } = state;
      if (!live() && phase !== "falling") return;
      return { phase: phase as Underway["phase"], now, price, leader, ask, bids, out, limits, grudge, lulls, itched, lettered, luck: luck.at() };
    },
    /** What's in the envelopes by now. One for the lot that's up is opened there and then. */
    letters(all: Record<string, number>) {
      for (const entry of entries) {
        const [before, now] = [entry.letter, entry.reserve === undefined ? all[entry.lot] : undefined];
        if (before === now) continue;
        entry.letter = now;
        if (entry !== state.entry || !live()) continue;
        if (now) lettered = true;
        else delete state.keen.you;
        think();
      }
    },
    /** Somebody has been away, and has to see where it is before anything happens to them. */
    breathe() {
      if (state.phase === "falling") {
        enter("twice", gives(WELCOME));
        tell({ kind: "caught" });
      }
      if (!live()) return;
      state.ends = Math.max(state.ends, state.now + WELCOME);
      for (const who of Object.keys(state.keen) as Who[]) state.keen[who] = Math.max(state.keen[who]!, state.now + WELCOME * 0.6);
    },
    /** Milliseconds until something happens by itself. */
    due: () => (waits() ? (waited ? PATIENCE - held() : 1300) : due()),
    /** Lets time go by. */
    advance(time: number) {
      let left = time;
      while (left > 0 && state.phase !== "over") {
        if (waits()) {
          const went = Math.min(left, PATIENCE - held());
          state.now += went;
          left -= went;
          // The clock of the sale stands still, so what was planned moves along.
          state.since += went;
          state.ends += went;
          for (const who of Object.keys(state.keen) as Who[]) state.keen[who]! += went;
          if (!waited && held() > 1300) {
            waited = true;
            speak(calls.waiting(pick));
          }
          continue;
        }
        const until = due();
        const went = Math.min(left, until);
        state.now += went;
        left -= went;
        if (went === until) turn();
        else if (!Number.isFinite(until)) return;
      }
    },
    /** Your arm starts to go up, or comes down again without a bid. The hammer stops for it, once. */
    hand(raised: boolean) {
      if (raised === (state.hand !== null) || yours()) return;
      if (!raised) {
        state.hand = null;
        if (state.phase !== "twice" || itched || waited === false) return;
        itched = true;
        speak(calls.itch(paddle));
        return;
      }
      waited = false;
      if (state.phase === "falling" && !itched && state.leader !== "you") {
        enter("twice", gives(1200));
        waited = true;
        tell({ kind: "caught" });
      }
      state.hand = state.now;
    },
    /**
     * A bid of yours. Until the hammer lands it counts, and it never costs more
     * than it said when the arm went up: if somebody took that figure in the
     * blink before, it's a tie, and a tie is yours.
     */
    bid(amount: number): "bid" | "yours" | "late" | "closed" {
      const since = state.hand ?? state.now;
      state.hand = null;
      if (yours() || !(live() || state.phase === "falling" || state.phase === "shown")) return "closed";
      if (state.leader === "you") return "yours";
      if (state.phase === "shown") open();
      const [last] = state.bids;
      if (amount >= state.ask) take("you", amount, "plain");
      else if (last && last.amount === amount && last.at <= since && since - last.at < BLINK) take("you", amount, "tie");
      else return "late";
      return "bid";
    },
    /** Doesn't wait for the clock: starts the bidding, goes on to the next, or, when you're the one who paces it, says that it's time. */
    onward() {
      if (state.phase === "shown" || state.phase === "sold" || state.phase === "passed" || (steady === "hand" && live())) {
        state.ends = state.now;
        state.keen = {};
        turn();
      }
    },
    setPace(to: Pace) {
      if (to === steady) return;
      steady = to;
      const { phase, price } = state;
      if (phase === "over" || phase === "falling" || (phase === "open" && price === null)) return;
      state.ends = state.now + (phase === "open" ? quiet() : gives(4000));
    },
  };
}
