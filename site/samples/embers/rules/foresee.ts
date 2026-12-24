/* What would come of it, worked out by doing it to a copy. Nothing that only luck knows is told. */
import { figureOf, recipeOf, type Card, type Figure } from "./cards.js";
import { extraFor, type Fight, type Foe } from "./fight.js";
import { step, type Action, type Run } from "./run.js";

/** A card's figure as it is this minute: with the kindling, the charms and the cold counted in. */
export function figureNow(run: Run, fight: Fight, card: Card, name: Figure): number {
  const plain = figureOf(card, name);
  if (name === "hit" && recipeOf(card.kind).hit) return plain + extraFor(run, fight, card);
  if (name === "burn" && plain && run.charms.includes("nail")) return plain + 1;
  if (name === "shelter" && card.kind === "blanket" && run.coal * 2 < run.most) return plain * 2;
  return plain;
}

/** What a card would leave of a creature. */
export type Fate = Pick<Foe, "life" | "burn" | "smoke" | "shell">;
/** What each creature would look like after this, for those it would change. */
export function fates(run: Run, action: Action): Record<string, Fate> {
  if (run.place.at !== "fight") return {};
  const { foes } = run.place.fight;
  const after = step(run, action)?.run;
  if (!after) return {};
  // Once the last one is down, the fight is over and there's nobody left to ask.
  if (after.place.at !== "fight") return Object.fromEntries(foes.filter((foe) => foe.life > 0).map((foe) => [foe.id, { life: 0, burn: 0, smoke: 0, shell: 0 }]));
  return Object.fromEntries(after.place.fight.foes.filter((foe, at) => foe.life !== foes[at].life || foe.burn !== foes[at].burn || foe.smoke !== foes[at].smoke || foe.shell !== foes[at].shell).map(({ id, life, burn, smoke, shell }) => [id, { life, burn, smoke, shell }]));
}

export type Cold = { /** Coal it would cost. */ coal: number; /** What shelter would stop. */ stopped: number; /** Whether that's the end of it. */ out: boolean };
/** What ending the turn now would cost. */
export function coldNow(run: Run): Cold {
  const cold: Cold = { coal: 0, stopped: 0, out: false };
  if (run.place.at !== "fight") return cold;
  let yours = false;
  step(run, { do: "end" }, (heard) => {
    if (heard.what === "turn") yours = true;
    if (heard.what === "lost") cold.out = true;
    if (yours || heard.what !== "hurt") return;
    cold.coal += heard.through;
    if (heard.foe) cold.stopped += heard.hard - heard.through;
  });
  return cold;
}
/** The same, if this were done first. null when that can't be known before it is. */
export function coldAfter(run: Run, action: Action): Cold | null {
  const next = step(run, action);
  return next && !next.luck && next.run.place.at === "fight" ? coldNow(next.run) : null;
}
