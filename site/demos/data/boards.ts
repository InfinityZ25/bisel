import type { FlowLink, FlowNode } from "@bisel/react";

import { once, seeded } from "./random.js";

const heads = ["Alder", "Ash", "Beck", "Birch", "Brack", "Cold", "Crow", "Dun", "Elm", "Fallow", "Fen", "Gorse", "Hazel", "Heron", "Holm", "Kest", "Lark", "Low", "Marl", "Nether", "Oxen", "Penn", "Quarr", "Raven", "Rook", "Sallow", "Scar", "Thorn", "Upper", "Wether", "Wren", "Yar"];
const tails = { wood: [" Wood", " Hanger", " Copse", "holt", "shaw"], mill: [" Mill", " Saws", "beck Mill"], yard: [" Yard", " Timber"], shop: [" & Daughter", " Joinery", " Chairs", " Boats", " Doors", " Looms", " Stairs", " Cabinets"] };

/** Boards of oak for a year, in cubic metres: from forty-four woods through the mills and the yards to the workshops. Two hundred places, and some eight hundred ways between them. */
export const boards = once(() => {
  const random = seeded(7919);
  const taken = new Set<string>();
  const name = (kind: keyof typeof tails) => {
    for (;;) {
      const made = heads[Math.floor(random() * heads.length)] + tails[kind][Math.floor(random() * tails[kind].length)];
      if (taken.has(made)) continue;
      taken.add(made);
      return made;
    }
  };
  const row = (kind: keyof typeof tails, count: number) => Array.from({ length: count }, () => name(kind));
  const layers = [row("wood", 44), row("mill", 26), row("yard", 22), row("shop", 108)];
  const links: FlowLink[] = [];
  let sizes = layers[0].map(() => 240 * (0.15 + random() ** 3 * 2.2));
  layers.slice(0, -1).forEach((from, at) => {
    const to = layers[at + 1];
    const arrives = to.map(() => 0);
    const most = to.map(() => 0.2 + random() ** 2 * 2);
    from.forEach((source, index) => {
      // Most of it goes to whoever is near, and a little of it anywhere.
      const near = (index / from.length) * to.length;
      const count = [4, 7, 21][at] + Math.floor(random() * [3, 5, 9][at]);
      const chosen = Array.from({ length: count }, () => Math.floor(random() < 0.86 ? Math.min(to.length - 1, Math.max(0, near + (random() + random() - 1) * to.length * 0.2)) : random() * to.length));
      const each = [...new Set(chosen)].map((other) => ({ other, much: (0.08 + random() ** 2) * most[other] }));
      const sum = each.reduce((all, { much }) => all + much, 0);
      for (const { other, much } of each) {
        const value = Math.round((much / sum) * sizes[index] * 100) / 100;
        if (value <= 0) continue;
        links.push({ from: source, to: to[other], value });
        arrives[other] += value;
      }
    });
    sizes = arrives;
  });
  return { links, nodes: layers.flatMap((names, layer) => names.map((id): FlowNode => ({ id, layer }))), woods: layers[0] };
});
