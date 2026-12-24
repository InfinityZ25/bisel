/* What a run is given, and what it's offered. */
import { found, recipeOf, type Card, type CardName, type Rank } from "./cards.js";
import { charmNames, type CharmName } from "./charms.js";
import { shuffled, weighed } from "./dice.js";
import type { Run } from "./run.js";

export const canSeason = (card: Card) => !card.better && recipeOf(card.kind).sort !== "frost";
export const warm = (run: Run, coal: number) => void (run.coal = Math.min(run.most, run.coal + coal));

export function give(run: Run, kind: CardName, better = false): Card {
  const card: Card = { id: `card${run.made++}`, kind, ...(better && { better }) };
  run.deck = [...run.deck, card];
  return card;
}

/** How likely each rank is, by where it's offered. */
const odds: Record<"common" | "fine" | "rare", readonly (readonly [Rank, number])[]> = {
  common: [["common", 58], ["fine", 35], ["rare", 7]],
  fine: [["common", 38], ["fine", 46], ["rare", 16]],
  rare: [["fine", 55], ["rare", 45]],
};
/** So many different cards. */
export function cardsToOffer(run: Run, count: number, from: keyof typeof odds): CardName[] {
  const offered: CardName[] = [];
  while (offered.length < count) {
    const rank = weighed(run.dice, "loot", odds[from]);
    const [kind] = shuffled(run.dice, "loot", found(rank).filter((each) => !offered.includes(each)));
    if (kind) offered.push(kind);
  }
  return offered;
}
/** So many charms it doesn't have, or as many as there are. */
export const charmsToOffer = (run: Run, count: number): CharmName[] => shuffled(run.dice, "loot", charmNames.filter((charm) => !run.charms.includes(charm) && !run.had.includes(charm))).slice(0, count);
