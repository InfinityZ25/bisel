/*
 * A fight, turn by turn. Everything that happens in one is said as it happens,
 * with how things stand right after it, so that whoever shows it can take its
 * time. The rules themselves never wait.
 */
import { aimOf, costOf, figureOf, recipeOf, type Card, type CardName, type Figure } from "./cards.js";
import type { CharmName } from "./charms.js";
import { creatures, lifeOf, type CreatureName, type Move } from "./creatures.js";
import { deeds } from "./deeds.js";
import { shuffled } from "./dice.js";
import type { Run } from "./run.js";
import { tableOf } from "./table.js";

export type Foe = {
  id: string;
  kind: CreatureName;
  life: number;
  most: number;
  shell: number;
  burn: number;
  smoke: number;
  might: number;
  /** Which of its moves is next, and how many it has made since it last changed its mind. */
  move: string;
  step: number;
  /** Woken, or past half its life. */
  angry: boolean;
};

export type Habit = { kind: CardName; better: boolean; id: string };
export type Fight = {
  foes: Foe[];
  hard: boolean;
  turn: number;
  warmth: number;
  /** Warmth that comes, or doesn't, next turn. */
  later: number;
  shelter: number;
  kindling: number;
  hand: Card[];
  /** The top of the pile is its end. */
  pile: Card[];
  ashes: Card[];
  /** Burnt up, until the fight is over. */
  gone: Card[];
  habits: Habit[];
  /** Cards played this turn. */
  played: number;
  /** Whether a Fire card has been played in this fight. */
  lit: boolean;
  /** Waiting for a card to be fed to the coal, and what that will give. */
  asks: { warmth: number; draw: number } | null;
  /** How many Frost cards there have been, for their names. */
  frosts: number;
};

export type Heard =
  | { what: "turn" }
  | { what: "draw"; cards: Card[] }
  | { what: "shuffle" }
  | { what: "play"; card: Card; on: string | null }
  | { what: "hit"; foe: string; hard: number; through: number; by: "card" | "burn" }
  | { what: "burn" | "smoke" | "crack"; foe: string; much: number }
  | { what: "shelter" | "kindling" | "warmth" | "coal"; much: number }
  | { what: "habit"; kind: CardName; much: number }
  | { what: "charm"; charm: CharmName }
  | { what: "asks" }
  | { what: "gone"; card: Card }
  | { what: "fall"; foe: string }
  | { what: "angry"; foe: string }
  | { what: "act"; foe: string; move: Move }
  | { what: "hurt"; foe: string | null; hard: number; through: number }
  | { what: "frost"; foe: string; much: number }
  | { what: "chill"; foe: string; much: number }
  | { what: "steal"; foe: string; much: number }
  | { what: "ice"; foe: string; much: number }
  | { what: "might"; foe: string; much: number }
  | { what: "end" }
  | { what: "won" }
  | { what: "lost" };
/** Told what happened, once the run it's given already shows it. */
export type Listener = (heard: Heard, run: Run) => void;

export const WARMTH = 3;
export const DRAWN = 5;

/** What a card costs right now. */
export function costNow(run: Run, fight: Fight, card: Card) {
  if (run.charms.includes("tooth") && !fight.lit && recipeOf(card.kind).sort === "fire") return 0;
  return costOf(card) ?? fight.warmth;
}
/** What kindling would add to each hit of this card, if it were next. */
export const kindled = (fight: Fight, card: Card) => (recipeOf(card.kind).sort === "fire" && (recipeOf(card.kind).hit || card.kind === "back") ? fight.kindling : 0);
/** What it adds to every hit, all told. */
export const extraFor = (run: Run, fight: Fight, card: Card) => kindled(fight, card) + (recipeOf(card.kind).sort === "fire" && !fight.lit && run.charms.includes("tooth") ? 4 : 0);
/** Whether it would do nothing at all to this one: some cards only work on what's burning already. */
export const idleOn = (run: Run, fight: Fight, card: Card, foe: Foe) => !foe.burn && (card.kind === "fan" || (card.kind === "back" && !extraFor(run, fight, card)));
/** Whether it would do nothing at all, whatever it's put on. Nobody should lose a card to that. */
export const idle = (run: Run, fight: Fight, card: Card) => (card.kind === "feed" ? fight.hand.length < 2 : aimOf(card.kind) === "one" && !fight.foes.some((foe) => foe.life > 0 && !idleOn(run, fight, card, foe)));
/** Whether there's the warmth for it. */
export const canPay = (run: Run, fight: Fight, card: Card) => costNow(run, fight, card) <= fight.warmth && (costOf(card) !== null || fight.warmth > 0);
export const canPlay = (run: Run, fight: Fight, card: Card) => !fight.asks && canPay(run, fight, card) && !idle(run, fight, card);
/** How hard one of a creature's hits is, through the smoke. */
export const hardOf = (foe: Foe) => Math.max(0, (creatures[foe.kind].moves[foe.move].hits?.[0] ?? 0) + foe.might - foe.smoke);

export function beginFight(run: Run, kinds: CreatureName[], hard: boolean): Fight {
  const { dice } = run;
  const foes = kinds.map((kind, at): Foe => {
    const life = Math.round(lifeOf(kind, dice) * (run.winter >= 1 ? 1.07 : 1));
    const foe: Foe = { id: `foe${at}`, kind, life, most: life, shell: 0, burn: 0, smoke: 0, might: run.winter >= 4 ? 1 : 0, move: "", step: at, angry: false };
    foe.move = creatures[kind].next(foe, dice);
    return foe;
  });
  return { foes, hard, turn: 0, warmth: 0, later: 0, shelter: 0, kindling: 0, hand: [], pile: shuffled(dice, "pile", run.deck), ashes: [], gone: [], habits: [], played: 0, lit: false, asks: null, frosts: 0 };
}

export function beginTurn(run: Run, fight: Fight, say: Listener) {
  const table = tableOf(run, fight, say);
  const { has, habit, habits } = table;
  const first = fight.turn === 0;
  fight.turn++;
  run.tally.turns++;
  fight.played = 0;
  if (!habits("ring").length) fight.shelter = 0;
  fight.warmth = Math.max(0, (has("bell") ? 4 : WARMTH) + fight.later + (first && has("matchbox") ? 1 : 0));
  fight.later = 0;
  say({ what: "turn" }, run);
  if (first) {
    for (const charm of ["sock", "hagstone", "matchbox", "cone"] as const) if (has(charm)) say({ what: "charm", charm }, run);
    if (has("sock")) table.shelter(8);
    if (has("cone")) table.kindling(4);
    if (has("hagstone")) fight.foes.forEach((foe) => table.smoke(foe, 3));
  }
  for (const { kind } of habits("heart")) {
    say({ what: "habit", kind, much: 1 }, run);
    // The last of it is never taken.
    if (run.coal > 1) table.hurt(null, 1);
    table.warmth(1);
  }
  table.shelter(habit("hearth"));
  table.kindling(habit("woodpile"));
  table.draw(DRAWN + (first && has("matchbox") ? 1 : 0));
}

/** A card leaves the hand for what it's aimed at. False if it couldn't. */
export function playCard(run: Run, fight: Fight, id: string, on: string | undefined, say: Listener): boolean {
  const card = fight.hand.find((each) => each.id === id);
  if (!card || !canPlay(run, fight, card)) return false;
  const table = tableOf(run, fight, say);
  const recipe = recipeOf(card.kind);
  const aim = aimOf(card.kind);
  const foe = aim === "one" ? (table.living().find((each) => each.id === on) ?? null) : null;
  if (aim === "one" && (!foe || idleOn(run, fight, card, foe))) return false;

  table.spent = costNow(run, fight, card);
  // For a card that takes everything, free is as good as all there is.
  const paid = recipe.cost === "all" ? fight.warmth : table.spent;
  if (recipe.cost === "all") table.spent = fight.warmth;
  fight.warmth -= paid;
  fight.hand = fight.hand.filter((each) => each !== card);
  fight.played++;
  table.extra = extraFor(run, fight, card);
  if (kindled(fight, card)) fight.kindling = table.has("cone") ? Math.floor(fight.kindling / 2) : 0;
  if (recipe.sort === "fire") fight.lit = true;
  run.tally.cards++;
  run.tally.last = card.kind;
  say({ what: "play", card, on: foe?.id ?? null }, run);

  const figure = (name: Figure) => figureOf(card, name);
  if (!recipe.own) {
    for (const each of recipe.every ? table.living() : foe ? [foe] : []) {
      for (let count = recipe.hit ? figure("times") || 1 : 0; count > 0; count--) table.hit(each, figure("hit"));
      table.burn(each, figure("burn"));
      table.smoke(each, figure("smoke"));
    }
    table.shelter(figure("shelter"));
    table.kindling(figure("kindling"));
    if (figure("coal")) table.coal(figure("coal"));
    table.warmth(figure("warmth"));
  }
  // What goes on the coal has no creature, and none of those looks for one.
  deeds[card.kind]?.(table, figure, foe!);
  if (!recipe.own && table.living().length) table.draw(figure("draw"));
  // Only now, or a card could draw itself.
  if (recipe.sort === "habit") fight.habits.push({ kind: card.kind, better: card.better ?? false, id: card.id });
  else if (recipe.gone) table.burnUp(card);
  else fight.ashes.push(card);
  if (fight.played === 3 && table.has("thread") && table.living().length) {
    say({ what: "charm", charm: "thread" }, run);
    table.shelter(3);
  }
  return true;
}

/** The card that was asked for goes on the coal. */
export function feedCard(run: Run, fight: Fight, id: string, say: Listener): boolean {
  const card = fight.hand.find((each) => each.id === id);
  if (!card || !fight.asks) return false;
  const { warmth, draw } = fight.asks;
  const table = tableOf(run, fight, say);
  fight.asks = null;
  fight.hand = fight.hand.filter((each) => each !== card);
  table.burnUp(card);
  table.warmth(warmth);
  table.draw(draw);
  return true;
}

/** The hand goes to the ashes, everything out there has its turn, and yours comes round again. */
export function endTurn(run: Run, fight: Fight, say: Listener) {
  const table = tableOf(run, fight, say);
  fight.asks = null;
  const cold = fight.hand.filter((card) => card.kind === "frost").length;
  fight.ashes.push(...fight.hand);
  fight.hand = [];
  say({ what: "end" }, run);
  if (cold) table.hurt(null, cold);
  for (const foe of fight.foes) {
    if (foe.life <= 0 || !run.coal) continue;
    foe.shell = 0;
    if (foe.burn) {
      const changed = foe.angry;
      table.bite(foe);
      if (!table.habits("slow").length) foe.burn = Math.max(0, foe.burn - 1);
      if (foe.life <= 0) continue;
      // What it changes its mind to is for next time, so that nobody is hit by something they weren't shown.
      if (foe.angry !== changed) continue;
    }
    const creature = creatures[foe.kind];
    const move = creature.moves[foe.move];
    say({ what: "act", foe: foe.id, move }, run);
    if (move.douses) foe.burn = foe.smoke = 0;
    if (move.shell) {
      foe.shell += move.shell;
      say({ what: "ice", foe: foe.id, much: move.shell }, run);
    }
    for (let count = move.hits?.[1] ?? 0; count > 0 && run.coal; count--) {
      const taken = table.hurt(foe, hardOf(foe));
      if (move.drinks) foe.life = Math.min(foe.most, foe.life + taken);
    }
    if (!run.coal) break;
    if (move.might) {
      foe.might += move.might;
      say({ what: "might", foe: foe.id, much: move.might }, run);
    }
    if (move.steals && fight.kindling) {
      const much = fight.kindling;
      fight.kindling = 0;
      say({ what: "steal", foe: foe.id, much }, run);
    }
    if (move.chill) {
      fight.later -= move.chill;
      say({ what: "chill", foe: foe.id, much: move.chill }, run);
    }
    if (move.frost) {
      for (let count = move.frost; count > 0; count--) fight.ashes.push({ id: `frost${fight.frosts++}`, kind: "frost" });
      say({ what: "frost", foe: foe.id, much: move.frost }, run);
    }
    foe.smoke = Math.floor(foe.smoke / 2);
    if (foe.move === "wake") Object.assign(foe, { angry: true, step: 0 });
    foe.step++;
    foe.move = creature.next(foe, run.dice);
  }
}
