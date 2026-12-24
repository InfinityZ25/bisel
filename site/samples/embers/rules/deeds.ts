/* What some cards do that their figures don't say, once those have been done. */
import type { CardName, Figure } from "./cards.js";
import type { Foe } from "./fight.js";
import type { Table } from "./table.js";

type Deed = (table: Table, figure: (name: Figure) => number, on: Foe) => void;

export const deeds: Partial<Record<CardName, Deed>> = {
  poker: (table, figure, on) => {
    const burning = on.burn > 0;
    table.hit(on, figure("hit"));
    if (burning && table.living().length) table.draw(1);
  },
  fan: (table, _, on) => table.burn(on, on.burn, true),
  back: (table, figure, on) => {
    const { burn } = on;
    on.burn = 0;
    table.hit(on, burn * figure("more"));
  },
  choke: (table, figure, on) => table.hit(on, figure("hit") + figure("more") * on.smoke),
  feed: (table, figure) => table.ask({ warmth: figure("warmth"), draw: figure("draw") }),
  crackle: (table, figure, on) => {
    for (let count = table.fight.played; count > 0; count--) table.hit(on, figure("hit"));
  },
  thaw: (table, figure, on) => {
    table.crack(on);
    table.hit(on, figure("hit"));
  },
  blanket: (table, figure) => table.shelter(figure("shelter") * (table.run.coal * 2 < table.run.most ? 2 : 1)),
  lantern: (table, figure) => {
    table.shelter(figure("shelter"));
    table.fight.later += figure("warmth");
  },
  wildfire: (table) => table.living().forEach((foe) => table.bite(foe)),
  bonfire: (table, figure, on) => {
    for (let count = table.spent; count > 0; count--) {
      table.hit(on, figure("hit"));
      table.burn(on, figure("burn"));
    }
  },
};
