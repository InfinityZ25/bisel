import type { TreemapItem } from "@bisel/react";

import { bell, once, seeded } from "./random.js";

const sectors: [name: string, companies: string[], size: number, leaning: number][] = [
  ["Energy", ["Northlight", "Tern Power", "Hollow Gas", "Sunwell", "Brightwater", "Peat & Co", "Kelpie Grid", "Stokehold", "Windrow"], 210, -2.1],
  ["Banks", ["Old Harbour", "Lantern Trust", "Marigold", "First Ferry", "Copperhouse", "Ledger & Sons", "Quay Savings", "Tollgate"], 240, 0.4],
  ["Software", ["Papercrane", "Lumen", "Threadbare", "Octavo", "Quillon", "Pinwheel", "Moth & Flame", "Sidestreet", "Carillon", "Nutshell", "Halftone", "Bracken"], 330, 1.6],
  ["Medicine", ["Willowbark", "Asterion", "Clearwell", "Foxglove", "Second Opinion", "Mendwell", "Tincture", "Pulse & Co"], 200, 0.7],
  ["Shops", ["Baker’s Dozen", "Cornerstone", "Larder", "Hobnail", "Penny Lane Goods", "Tuckshop", "Wickerwork", "Mill & Pantry", "Saddlebag"], 170, -0.6],
  ["Transport", ["Causeway", "Mule Train", "Skylark Air", "Halyard", "Milepost", "Ropeway", "Night Mail"], 120, -1.2],
  ["Materials", ["Slate & Lime", "Ironwood", "Quarryman", "Kiln Brothers", "Deep Seam", "Sandbar", "Alder Pulp"], 95, -0.3],
  ["Homes", ["Gable End", "Hearthstone", "Tenfold", "Keystone Lets", "Lodgings", "Green Acre"], 70, 0.2],
];
export const MINUTES = 24;
/** Four letters of a name, as an exchange would have it on a board: NRTH, PPRC. */
const code = (name: string) => name.replace(/[^A-Za-z]/g, "").replace(/(?!^)[aeiou]/g, "").slice(0, 4).toUpperCase();

/** An exchange that doesn’t exist, every twenty minutes of a day: how much each of its companies is worth, in millions, and what it’s up or down since the morning. */
export const exchange = once((): TreemapItem[][] => {
  const random = seeded(8087);
  const like = bell(random);
  const companies = sectors.map(([name, list, size, leaning]) => {
    // One very large one, a few large ones, and the rest.
    const shares = list.map((_, index) => (0.6 + random() * 0.8) / (index + 1.1) ** 1.05);
    const all = shares.reduce((sum, each) => sum + each, 0);
    return { name, leaning, list: list.map((company, index) => ({ name: company, worth: (size * 1000 * shares[index]) / all, own: like() * 1.9, news: random() < 0.1 ? like() * 7 : 0, at: 4 + Math.floor(random() * 16) })) };
  });
  const walk = companies.map(({ list }) => list.map(() => 0));
  return Array.from({ length: MINUTES + 1 }, (_, minute) =>
    companies.map(({ name, leaning, list }, sector): TreemapItem => ({
      name,
      children: list.map((company, index) => {
        if (minute) walk[sector][index] += like() * 0.22;
        const gone = minute / MINUTES;
        // Energy falls after eleven, when the news came.
        const change = (leaning * (leaning < -2 ? Math.max(0, (gone - 0.3) / 0.7) ** 0.6 : gone) + company.own * gone + walk[sector][index] * Math.min(1, minute / 4) + (minute >= company.at ? company.news * Math.min(1, (minute - company.at + 1) / 3) : 0)) / 100;
        return { name: company.name, short: code(company.name), value: Math.round(company.worth * (1 + change)), shade: Math.round(change * 10_000) / 10_000 };
      }),
    })),
  );
});
