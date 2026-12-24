/* What can be done in a fight: every hit, burn, shelter and card drawn goes through here, and is said once it's so. */
import { figureOf, type Card, type CardName } from "./cards.js";
import type { CharmName } from "./charms.js";
import { creatures } from "./creatures.js";
import { shuffled } from "./dice.js";
import type { Fight, Foe, Habit, Listener } from "./fight.js";
import type { Run } from "./run.js";

export const MOST_HELD = 9;

/** What can be done in a fight, on a run that's ours to change. */
export type Table = {
  run: Run;
  fight: Fight;
  /** What a card that takes all the warmth has taken. */
  spent: number;
  /** What the kindling adds to every hit of the card being played. */
  extra: number;
  living: () => Foe[];
  has: (charm: CharmName) => boolean;
  habits: (kind: CardName) => Habit[];
  /** What all habits of a kind come to. */
  habit: (kind: CardName) => number;
  wound: (foe: Foe, hard: number, through: number, by: "card" | "burn") => void;
  hit: (foe: Foe, hard: number) => void;
  /** Plain, nothing is added to it. */
  burn: (foe: Foe, count: number, plain?: boolean) => void;
  smoke: (foe: Foe, count: number) => void;
  /** What burns on it takes its due. */
  bite: (foe: Foe) => void;
  crack: (foe: Foe) => void;
  shelter: (count: number) => void;
  kindling: (count: number) => void;
  warmth: (count: number) => void;
  coal: (count: number) => void;
  ask: (gives: { warmth: number; draw: number }) => void;
  draw: (count: number) => void;
  burnUp: (card: Card) => void;
  /** The coal is hit, or loses heart by itself. Shelter goes first, unless it comes from within. How much got through. */
  hurt: (foe: Foe | null, hard: number) => number;
};

export function tableOf(run: Run, fight: Fight, say: Listener): Table {
  const has = (charm: CharmName) => run.charms.includes(charm);
  const habits = (kind: CardName) => fight.habits.filter((each) => each.kind === kind);
  const much = (kind: CardName) => habits(kind).reduce((sum, habit) => sum + figureOf(habit, "more"), 0);
  const table: Table = {
    run,
    fight,
    spent: 0,
    extra: 0,
    habit: much,
    habits,
    has,
    living: () => fight.foes.filter((foe) => foe.life > 0),

    wound(foe, hard, through, by) {
      foe.life = Math.max(0, foe.life - through);
      run.tally.dealt += through;
      say({ what: "hit", foe: foe.id, hard, through, by }, run);
      if (!foe.life) {
        foe.burn = foe.smoke = foe.shell = 0;
        run.tally.felled++;
        say({ what: "fall", foe: foe.id }, run);
      } else if (!foe.angry && ((foe.kind === "night" && foe.life * 2 <= foe.most) || (foe.kind === "bear" && by === "card" && through))) {
        // It thinks again, there and then: what it was going to do is no longer what it does.
        foe.angry = true;
        foe.step = 0;
        foe.move = creatures[foe.kind].next(foe, run.dice);
        say({ what: "angry", foe: foe.id }, run);
      }
    },
    hit(foe, hard) {
      if (foe.life <= 0) return;
      const all = Math.max(0, hard + table.extra);
      const stopped = Math.min(foe.shell, all);
      foe.shell -= stopped;
      table.wound(foe, all, all - stopped, "card");
    },
    burn(foe, count, plain = false) {
      if (foe.life <= 0 || count <= 0) return;
      foe.burn += count + (has("nail") && !plain ? 1 : 0);
      say({ what: "burn", foe: foe.id, much: count }, run);
      if (!plain) table.smoke(foe, much("chimney"));
    },
    smoke(foe, count) {
      if (foe.life <= 0 || count <= 0) return;
      foe.smoke += count;
      say({ what: "smoke", foe: foe.id, much: count }, run);
    },
    bite(foe) {
      if (foe.life > 0 && foe.burn) table.wound(foe, foe.burn, foe.burn, "burn");
    },
    crack(foe) {
      if (!foe.shell) return;
      const shell = foe.shell;
      foe.shell = 0;
      say({ what: "crack", foe: foe.id, much: shell }, run);
    },
    shelter(count) {
      if (count <= 0) return;
      fight.shelter += count;
      say({ what: "shelter", much: count }, run);
    },
    kindling(count) {
      if (count <= 0) return;
      fight.kindling += count;
      say({ what: "kindling", much: count }, run);
    },
    warmth(count) {
      if (!count) return;
      fight.warmth = Math.max(0, fight.warmth + count);
      say({ what: "warmth", much: count }, run);
    },
    coal(count) {
      const before = run.coal;
      run.coal = Math.min(run.most, run.coal + count);
      say({ what: "coal", much: run.coal - before }, run);
    },
    ask(gives) {
      if (!fight.hand.length) return;
      fight.asks = gives;
      say({ what: "asks" }, run);
    },
    draw(count) {
      let drawn: Card[] = [];
      const show = () => {
        if (drawn.length) say({ what: "draw", cards: drawn }, run);
        drawn = [];
      };
      for (let left = count; left > 0 && fight.hand.length < MOST_HELD; left--) {
        if (!fight.pile.length) {
          if (!fight.ashes.length) break;
          // What's been drawn so far is seen before the pile is made anew.
          show();
          fight.pile = shuffled(run.dice, "pile", fight.ashes);
          fight.ashes = [];
          say({ what: "shuffle" }, run);
        }
        const card = fight.pile.pop()!;
        fight.hand.push(card);
        drawn.push(card);
      }
      show();
    },
    burnUp(card) {
      fight.gone.push(card);
      say({ what: "gone", card }, run);
      if (!has("tongs")) return;
      say({ what: "charm", charm: "tongs" }, run);
      table.shelter(4);
      table.draw(1);
    },
    hurt(foe, hard) {
      const stopped = foe ? Math.min(fight.shelter, hard) : 0;
      fight.shelter -= stopped;
      const through = Math.min(run.coal, hard - stopped);
      run.coal -= through;
      run.tally.lost += through;
      say({ what: "hurt", foe: foe?.id ?? null, hard, through }, run);
      if (!run.coal && has("stub")) {
        run.charms = run.charms.filter((charm) => charm !== "stub");
        run.coal = 14;
        say({ what: "charm", charm: "stub" }, run);
      }
      return through;
    },
  };
  return table;
}
