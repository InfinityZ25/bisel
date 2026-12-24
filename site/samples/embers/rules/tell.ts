/* What happened, in a few sentences, for whoever listens instead of looking. */
import { recipeOf, titleOf } from "./cards.js";
import { charms } from "./charms.js";
import { creatures, type Move } from "./creatures.js";
import { hardOf, type Fight, type Foe, type Heard } from "./fight.js";
import type { Run } from "./run.js";

/** What a creature is about to do, as one would say it. */
export function meansTo(foe: Foe, move: Move = creatures[foe.kind].moves[foe.move]): string {
  const hard = hardOf(foe);
  const does = [
    move.hits && (move.hits[1] > 1 ? `hits ${move.hits[1]} times for ${hard}` : `hits for ${hard}`),
    move.shell && `ice ${move.shell}`,
    move.might && `${move.might} harder from then on`,
    move.frost && `${move.frost} Frost into your ashes`,
    move.chill && `${move.chill} less warmth next turn`,
    move.steals && "takes your kindling",
    move.drinks && "gets back what it takes",
    move.douses && "puts out burn and smoke",
    move.sleeps && "does nothing",
  ].filter(Boolean);
  return `${move.name}: ${does.join(", ")}`;
}
/** How a creature stands. */
export const standing = (foe: Foe) => [`${creatures[foe.kind].name}, ${foe.life} of ${foe.most} life`, foe.shell && `ice ${foe.shell}`, foe.burn && `burn ${foe.burn}`, foe.smoke && `smoke ${foe.smoke}`, foe.might && `might ${foe.might}`].filter(Boolean).join(", ");
export const inHand = (fight: Fight) => fight.hand.map(titleOf).join(", ");

export function tellOf(all: { heard: Heard; run: Run }[]): string {
  const said: string[] = [];
  const say = (text: string) => void said.push(`${text}.`);
  /** Blows that come one after another are one. */
  let sum: { foe: string; hard: number; through: number; left: number } | null = null;
  const pour = () => {
    if (sum) say(sum.foe ? `${sum.foe} takes ${sum.through}, ${sum.left ? `${sum.left} left` : "and that’s the end of it"}` : sum.through ? `${sum.through} coal lost, ${sum.left} left` : "Your shelter holds");
    sum = null;
  };
  for (const { heard, run } of all) {
    const foes = run.place.at === "fight" ? run.place.fight.foes : [];
    const nameOf = (id: string) => creatures[foes.find((foe) => foe.id === id)?.kind ?? "hare"].name;
    if (heard.what === "hit" || heard.what === "hurt") {
      const foe = heard.what === "hit" ? nameOf(heard.foe) : "";
      if (sum && sum.foe !== foe) pour();
      const left = heard.what === "hit" ? (foes.find((each) => each.id === heard.foe)?.life ?? 0) : run.coal;
      const before: { hard: number; through: number } = sum ?? { hard: 0, through: 0 };
      sum = { foe, hard: before.hard + heard.hard, through: before.through + heard.through, left };
      continue;
    }
    if (heard.what === "shelter") pour(), say(`Shelter ${run.place.at === "fight" ? run.place.fight.shelter : heard.much}`);
    else if (heard.what === "burn" || heard.what === "smoke") pour(), say(`${heard.what === "burn" ? "Burn" : "Smoke"} ${heard.much} on ${nameOf(heard.foe)}`);
    else if (heard.what === "act") pour(), say(`${nameOf(heard.foe)} ${heard.move.name[0].toLowerCase()}${heard.move.name.slice(1)}`);
    else if (heard.what === "coal") pour(), say(heard.much ? `${heard.much} coal back, ${run.coal} left` : "It’s as hot as it gets");
    else if (heard.what === "kindling") pour(), say(`Kindling ${run.place.at === "fight" ? run.place.fight.kindling : heard.much}`);
    else if (heard.what === "charm") pour(), say(charms[heard.charm].name);
    else if (heard.what === "habit") pour(), say(recipeOf(heard.kind).name);
    else if (heard.what === "angry") pour(), say(`${nameOf(heard.foe)} is wide awake now`);
    else if (heard.what === "asks") pour(), say("Choose a card to burn up");
    else if (heard.what === "won") pour(), say("It’s over. The coal’s still lit");
    else if (heard.what === "lost") pour(), say("The coal is out");
    else if (heard.what === "turn" && run.place.at === "fight") pour(), say(`Turn ${run.place.fight.turn}`);
  }
  pour();
  const last = all.at(-1)?.run;
  if (last?.place.at === "fight" && all.some(({ heard }) => heard.what === "turn")) {
    for (const foe of last.place.fight.foes) if (foe.life > 0) say(`${standing(foe)}. ${meansTo(foe)}`);
    say(`In your hand: ${inHand(last.place.fight)}`);
  }
  return said.join(" ");
}
