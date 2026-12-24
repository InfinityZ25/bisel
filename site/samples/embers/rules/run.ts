/*
 * One winter, from the shelf by the door to the last night. A run is plain data:
 * it can be kept, sent, and gone back to. Everything a person does to it goes
 * through `step`, which leaves the one it's given as it was.
 */
import { recipeOf, type Card, type CardName } from "./cards.js";
import type { CharmName } from "./charms.js";
import type { CreatureName } from "./creatures.js";
import { meetings } from "./creatures.js";
import { among, below, diceOf, hash, type Dice } from "./dice.js";
import { beginFight, beginTurn, canPlay, endTurn, feedCard, idleOn, playCard, type Fight, type Heard, type Listener } from "./fight.js";
import { findNames, findOf, type FindName } from "./finds.js";
import { canSeason, cardsToOffer, charmsToOffer, give, warm } from "./loot.js";
import { makeWay, stopAt, type StopKind, type Way } from "./way.js";

export type Good = { price: number; sold: boolean } & ({ what: "card"; kind: CardName } | { what: "charm"; charm: CharmName } | { what: "coal"; much: number } | { what: "post" });
export type Place =
  | { at: "shelf"; charms: CharmName[] }
  | { at: "way" }
  | { at: "fight"; fight: Fight }
  | { at: "spoils"; buttons: number; cards: CardName[]; charm: CharmName | null }
  | { at: "fire"; done: "rest" | "season" | null }
  | { at: "trader"; goods: Good[]; /** Paid for, and waiting for which card it's to be. */ asks: boolean }
  | { at: "find"; find: FindName; said: string | null; asks: "season" | "leave" | null }
  | { at: "over"; won: boolean };

export type Tally = { turns: number; cards: number; dealt: number; lost: number; felled: number; last: CardName | null };
export type Run = {
  seed: string;
  keeper: string;
  /** How hard a winter it is, from 0 to 4. */
  winter: number;
  dice: Dice;
  coal: number;
  most: number;
  buttons: number;
  deck: Card[];
  charms: CharmName[];
  /** Every charm there has been, so that none comes twice. */
  had: CharmName[];
  /** How many cards have been made, for their names. */
  made: number;
  way: Way;
  /** Where it's been: the lane of each night so far. */
  path: number[];
  /** What it has met and found, so that the same doesn't come twice running. */
  met: string[];
  place: Place;
  tally: Tally;
};

export type Action =
  | { do: "charm"; charm: CharmName }
  | { do: "go"; lane: number }
  | { do: "play"; card: string; on?: string }
  | { do: "feed"; card: string }
  | { do: "end" }
  | { do: "take"; card: CardName | null }
  | { do: "rest" }
  | { do: "season"; card: string }
  | { do: "hang"; card: string }
  | { do: "buy"; good: number }
  | { do: "choose"; choice: number }
  | { do: "leave" };

export const winters = [
  { name: "A mild winter", words: "As winters go." },
  { name: "A proper winter", words: "Everything out there can take a little more." },
  { name: "A hard winter", words: "And there’s a Frost card in your deck from the start." },
  { name: "A long winter", words: "And you set out with 53 coal instead of 60." },
  { name: "The winter they talk about", words: "And everything out there hits 1 harder." },
] as const;
const keepers = ["Oda", "Brann", "Ines", "Tove", "Aldo", "Mirre", "Sorrel", "Pim", "Yrsa", "Bertil", "Nell", "Osk", "Hedda", "Joss", "Runa", "Emeric"];
/** What the trader wants for a card. */
const prices = { first: 15, common: 24, fine: 38, rare: 62, none: 0 };
/** What's left behind is worth something to somebody. */
export const LEFT = 7;
export const RESTS = 0.3;
export const restOf = (run: Run) => (run.charms.includes("bell") ? 0 : Math.round(run.most * RESTS));

export function beginRun(seed: string, winter = 0): Run {
  const dice = diceOf(seed);
  const most = winter >= 3 ? 53 : 60;
  const run: Run = {
    seed, winter, dice, most, coal: most, keeper: keepers[hash(`${seed} keeper`) % keepers.length], buttons: 20, deck: [], charms: [], had: [], made: 0,
    way: makeWay(dice), path: [], met: [], place: { at: "way" }, tally: { turns: 0, cards: 0, dealt: 0, lost: 0, felled: 0, last: null },
  };
  for (const [kind, count] of [["ember", 4], ["cloak", 4], ["flint", 1], ["twigs", 1], ["frost", winter >= 2 ? 1 : 0]] as const) for (let made = 0; made < count; made++) give(run, kind);
  run.place = { at: "shelf", charms: charmsToOffer(run, 3) };
  return run;
}

/** A copy that can be changed: a card, a charm and a stop never are, so they're shared. */
export function copyRun(run: Run): Run {
  const { place } = run;
  const copy: Run = { ...run, dice: { ...run.dice }, tally: { ...run.tally }, place: { ...place } };
  if (place.at === "fight") {
    const { fight } = place;
    copy.place = { at: "fight", fight: { ...fight, foes: fight.foes.map((foe) => ({ ...foe })), hand: [...fight.hand], pile: [...fight.pile], ashes: [...fight.ashes], gone: [...fight.gone], habits: [...fight.habits] } };
  } else if (place.at === "trader") copy.place = { ...place, goods: place.goods.map((good) => ({ ...good })) };
  return copy;
}

export const nightOf = (run: Run) => run.path.length;
/** Where it can go from here. */
export const nextStops = (run: Run) => {
  const night = nightOf(run);
  if (!night) return run.way[0];
  const here = stopAt(run.way, night - 1, run.path[night - 1])!;
  return run.way[night]?.filter((stop) => here.to.includes(stop.lane)) ?? [];
};

/** One of these that hasn't been seen lately. */
function fresh<T extends string>(run: Run, options: readonly T[]) {
  const left = options.filter((each) => !run.met.includes(each));
  const chosen = among(run.dice, "loot", left.length ? left : options);
  run.met = [...run.met, chosen];
  return chosen;
}

function meet(run: Run, kinds: CreatureName[], hard: boolean, say: Listener) {
  const fight = beginFight(run, kinds, hard);
  run.place = { at: "fight", fight };
  beginTurn(run, fight, say);
}

function arrive(run: Run, kind: StopKind, say: Listener) {
  const night = nightOf(run);
  if (kind === "fire") run.place = { at: "fire", done: null };
  else if (kind === "find") run.place = { at: "find", find: fresh(run, findNames), said: null, asks: null };
  else if (kind === "trader") {
    const card = (sold: CardName): Good => ({ what: "card", kind: sold, price: prices[recipeOf(sold).rank] + below(run.dice, "loot", 7) - 3, sold: false });
    run.place = { at: "trader", asks: false, goods: [
      ...cardsToOffer(run, 4, "fine").map(card),
      ...charmsToOffer(run, 2).map((charm): Good => ({ what: "charm", charm, price: 52 + below(run.dice, "loot", 13), sold: false })),
      { what: "coal", much: 14, price: 20, sold: false },
      { what: "post", price: 25, sold: false },
    ] };
  } else {
    const rank = kind === "last" ? "last" : kind === "hard" ? "hard" : night <= 3 ? "easy" : "common";
    const key = fresh(run, meetings[rank].map((each) => each.join()));
    meet(run, meetings[rank].find((each) => each.join() === key)!, kind === "hard", say);
  }
}

/** The dust settles, one way or the other. */
function settle(run: Run, fight: Fight, say: Listener): boolean {
  if (run.coal <= 0) {
    say({ what: "lost" }, run);
    run.place = { at: "over", won: false };
    return true;
  }
  if (fight.foes.some((foe) => foe.life > 0)) return false;
  say({ what: "won" }, run);
  if (run.charms.includes("cup")) warm(run, 5);
  if (nightOf(run) === run.way.length) {
    run.place = { at: "over", won: true };
    return true;
  }
  const buttons = (fight.hard ? 30 : 14) + below(run.dice, "loot", 7);
  run.buttons += buttons;
  const [charm = null] = fight.hard ? charmsToOffer(run, 1) : [];
  if (charm) {
    run.charms = [...run.charms, charm];
    run.had = [...run.had, charm];
  }
  run.place = { at: "spoils", buttons, charm, cards: cardsToOffer(run, run.charms.includes("feather") ? 5 : 3, fight.hard ? "rare" : nightOf(run) <= 3 ? "common" : "fine") };
  return true;
}

const without = (run: Run, id: string) => void (run.deck = run.deck.filter((card) => card.id !== id));
const season = (run: Run, id: string) => void (run.deck = run.deck.map((card) => (card.id === id ? { ...card, better: true } : card)));

/** Does it on a run that's ours. False when it can't be done here. */
function act(run: Run, action: Action, say: Listener): boolean {
  const { place } = run;
  const card = "card" in action && action.card ? run.deck.find((each) => each.id === action.card) : undefined;
  switch (place.at) {
    case "shelf":
      if (action.do !== "charm" || !place.charms.includes(action.charm)) return false;
      run.charms = [action.charm];
      run.had = [action.charm];
      run.place = { at: "way" };
      return true;
    case "way": {
      const stop = action.do === "go" && nextStops(run).find((each) => each.lane === action.lane);
      if (!stop) return false;
      run.path = [...run.path, stop.lane];
      arrive(run, stop.kind, say);
      return true;
    }
    case "fight": {
      const { fight } = place;
      if (action.do === "play" ? !playCard(run, fight, action.card, action.on, say) : action.do === "feed" ? !feedCard(run, fight, action.card, say) : action.do !== "end") return false;
      if (action.do === "end") endTurn(run, fight, say);
      if (!settle(run, fight, say) && action.do === "end") {
        beginTurn(run, fight, say);
        settle(run, fight, say);
      }
      return true;
    }
    case "spoils":
      if (action.do !== "take" || (action.card && !place.cards.includes(action.card))) return false;
      if (action.card) give(run, action.card, run.charms.includes("feather"));
      else run.buttons += LEFT;
      run.place = { at: "way" };
      return true;
    case "fire":
      if (action.do === "leave") run.place = { at: "way" };
      else if (place.done) return false;
      else if (action.do === "rest" && restOf(run)) {
        warm(run, restOf(run));
        place.done = "rest";
      } else if (action.do === "season" && card && canSeason(card)) {
        season(run, card.id);
        place.done = "season";
      } else return false;
      return true;
    case "trader": {
      if (action.do === "leave") {
        if (place.asks) {
          // Changed their mind: the post is still for sale.
          const post = place.goods.find((good) => good.what === "post")!;
          run.buttons += post.price;
          Object.assign(post, { sold: false });
          place.asks = false;
        } else run.place = { at: "way" };
        return true;
      }
      if (place.asks) {
        if (action.do !== "hang" || !card) return false;
        without(run, card.id);
        place.asks = false;
        return true;
      }
      const good = action.do === "buy" ? place.goods[action.good] : undefined;
      if (!good || good.sold || good.price > run.buttons || (good.what === "post" && run.deck.length <= 5)) return false;
      run.buttons -= good.price;
      good.sold = true;
      if (good.what === "card") give(run, good.kind);
      else if (good.what === "coal") warm(run, good.much);
      else if (good.what === "post") place.asks = true;
      else {
        run.charms = [...run.charms, good.charm];
        run.had = [...run.had, good.charm];
      }
      return true;
    }
    case "find": {
      if (action.do === "leave" && (place.said || place.asks)) {
        // Nobody has to choose a card after all.
        if (place.asks) place.asks = null;
        else run.place = { at: "way" };
        return true;
      }
      if (place.asks) {
        if (!card || action.do !== (place.asks === "season" ? "season" : "hang") || (place.asks === "season" && !canSeason(card))) return false;
        if (place.asks === "season") season(run, card.id);
        else without(run, card.id);
        place.said = place.asks === "season" ? `${recipeOf(card.kind).name} is the better for it.` : `${recipeOf(card.kind).name} hangs there now, between a glove and a key.`;
        place.asks = null;
        return true;
      }
      const choice = action.do === "choose" && !place.said ? findOf(place.find).choices[action.choice] : undefined;
      if (!choice || choice.open?.(run) === false) return false;
      const said = choice.does(run);
      if (typeof said === "string") place.said = said;
      else place.asks = said.pick;
      return true;
    }
    default:
      return false;
  }
}

/** What there was to see that nobody could have known: after that there's no going back. */
const tells = (heard: Heard) => heard.what === "draw" || heard.what === "end" || heard.what === "shuffle";

export type Step = { run: Run; /** Something came of it that couldn't be known before. */ luck: boolean };
/** Does one thing. null if it can't be done now. */
export function step(run: Run, action: Action, listen?: Listener): Step | null {
  const next = copyRun(run);
  let luck = false;
  if (!act(next, action, (heard, now) => {
    luck ||= tells(heard);
    listen?.(heard, now);
  })) return null;
  luck ||= (Object.keys(run.dice) as (keyof Dice)[]).some((die) => run.dice[die] !== next.dice[die]);
  return { run: next, luck };
}

/** Everything that can be done now. Only a run that's over has nothing. */
export function choices(run: Run): Action[] {
  const { place, deck } = run;
  switch (place.at) {
    case "shelf": return place.charms.map((charm) => ({ do: "charm", charm }));
    case "way": return nextStops(run).map(({ lane }) => ({ do: "go", lane }));
    case "fight": {
      const { fight } = place;
      if (fight.asks) return [...fight.hand.map((card): Action => ({ do: "feed", card: card.id })), { do: "end" }];
      const foes = fight.foes.filter((foe) => foe.life > 0);
      return [
        ...fight.hand.filter((card) => canPlay(run, fight, card)).flatMap((card): Action[] => (recipeOf(card.kind).sort === "fire" && !recipeOf(card.kind).every ? foes.filter((foe) => !idleOn(run, fight, card, foe)).map((foe) => ({ do: "play", card: card.id, on: foe.id })) : [{ do: "play", card: card.id }])),
        { do: "end" },
      ];
    }
    case "spoils": return [...place.cards.map((card): Action => ({ do: "take", card })), { do: "take", card: null }];
    case "fire": return [...(place.done ? [] : [...(restOf(run) ? [{ do: "rest" } as const] : []), ...deck.filter(canSeason).map((card): Action => ({ do: "season", card: card.id }))]), { do: "leave" }];
    case "trader": return [...(place.asks ? deck.map((card): Action => ({ do: "hang", card: card.id })) : place.goods.flatMap((good, at): Action[] => (good.sold || good.price > run.buttons || (good.what === "post" && deck.length <= 5) ? [] : [{ do: "buy", good: at }]))), { do: "leave" }];
    case "find":
      if (place.asks) return [...deck.filter((card) => place.asks === "leave" || canSeason(card)).map((card): Action => ({ do: place.asks === "season" ? "season" : "hang", card: card.id })), { do: "leave" }];
      if (place.said) return [{ do: "leave" }];
      return findOf(place.find).choices.flatMap((choice, at): Action[] => (choice.open?.(run) === false ? [] : [{ do: "choose", choice: at }]));
    default: return [];
  }
}
