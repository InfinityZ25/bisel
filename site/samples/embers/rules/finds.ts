/* What's found in the snow. Each is a question, and none of them has a wrong answer that ends the game. */
import { found, recipeOf, type Card } from "./cards.js";
import { charms } from "./charms.js";
import { among, chance } from "./dice.js";
import { canSeason, cardsToOffer, charmsToOffer, give, warm } from "./loot.js";
import type { Run } from "./run.js";

export type Choice = {
  says: string;
  /** What it costs or gives, in figures. */
  gives: string;
  open?: (run: Run) => boolean;
  /** Does it, on a run that's ours to change, and says how it went. With a pick, the deck is asked which card. */
  does: (run: Run) => string | { pick: "season" | "leave" };
};
export type Find = { name: string; words: string; choices: Choice[] };

const the = (card: Card) => `You have ${recipeOf(card.kind).name} now.`;

export const finds = {
  sledge: {
    name: "A sledge, half buried",
    words: "Someone packed it carefully and left it here. The rope is cut, not frayed.",
    choices: [
      { says: "Go through the pockets", gives: "35 buttons, and a Frost card for good", does: (run) => { run.buttons += 35; give(run, "frost"); return "Thirty-five buttons, and fingers you can’t feel."; } },
      { says: "Take the firewood", gives: "A card", does: (run) => { const card = give(run, among(run.dice, "loot", found("common"))); return `Dry, by some miracle. ${the(card)}`; } },
      { says: "Leave it be", gives: "Nothing", does: () => "You tie the rope again, for whoever comes back." },
    ],
  },
  hut: {
    name: "A keeper’s hut",
    words: "Cold for a year or two. There’s a bench, a whetstone, and a bed that doesn’t look bad at all.",
    choices: [
      { says: "Use the bench", gives: "Season a card", open: (run) => run.deck.some(canSeason), does: () => ({ pick: "season" }) },
      { says: "Use the bed", gives: "14 coal", does: (run) => { warm(run, 14); return "You sleep like something that hibernates."; } },
    ],
  },
  fire: {
    name: "Someone else’s fire",
    words: "Nearly out. An old woman looks at your coal, then at you, and says nothing at all.",
    choices: [
      { says: "Light hers from yours", gives: "Costs 9 coal. She has something for you", open: (run) => run.coal > 9, does: (run) => {
        run.coal -= 9;
        const [charm] = charmsToOffer(run, 1);
        if (!charm) { run.buttons += 40; return "She counts forty buttons into your glove."; }
        run.charms = [...run.charms, charm];
        run.had = [...run.had, charm];
        return `She takes something off her own belt. ${charms[charm].name}: ${charms[charm].words}`;
      } },
      { says: "Sit down for a while", gives: "7 coal", does: (run) => { warm(run, 7); return "She moves up. It’s a small fire, but it does."; } },
    ],
  },
  ice: {
    name: "A frozen lake",
    words: "There’s something under the ice, a long way out. The ice has opinions about that.",
    choices: [
      { says: "Walk out to it", gives: "A rare card, or 12 coal lost. Even odds", does: (run) => {
        if (chance(run.dice, "loot") < 0.5) { run.coal = Math.max(1, run.coal - 12); return "It holds, and holds, and then it doesn’t. Twelve coal, and nothing to show."; }
        return `It holds. ${the(give(run, among(run.dice, "loot", found("rare"))))}`;
      } },
      { says: "Go round", gives: "Nothing", does: () => "It takes until dark. You’re dry, though." },
    ],
  },
  post: {
    name: "A post full of nails",
    words: "Everyone who came by hung something on it that they didn’t want to carry any more.",
    choices: [
      { says: "Hang up a card", gives: "One card fewer", open: (run) => run.deck.length > 5, does: () => ({ pick: "leave" }) },
      { says: "Take something down", gives: "A card", does: (run) => { const [kind] = cardsToOffer(run, 1, "fine"); return the(give(run, kind)); } },
      { says: "Read the names and go", gives: "Nothing", does: () => "You know two of them." },
    ],
  },
} satisfies Record<string, Find>;
export type FindName = keyof typeof finds;
export const findNames = Object.keys(finds) as FindName[];
export const findOf = (name: FindName): Find => finds[name];
