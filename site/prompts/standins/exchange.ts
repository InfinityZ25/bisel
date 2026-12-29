import type { TreemapItem } from "@bisel/react";

export const MINUTES = 24;
const sectors = [
  { name: "Energy", worth: 210_000, change: -0.03, companies: ["Northlight", "Tern Power", "Hollow Gas", "Sunwell", "Brightwater"] },
  { name: "Banks", worth: 240_000, change: 0.006, companies: ["Old Harbour", "Lantern Trust", "Marigold", "First Ferry"] },
  { name: "Software", worth: 330_000, change: 0.024, companies: ["Papercrane", "Lumen", "Threadbare", "Octavo", "Quillon", "Pinwheel"] },
  { name: "Shops", worth: 170_000, change: -0.008, companies: ["Baker’s Dozen", "Cornerstone", "Larder", "Hobnail"] },
];
/** The same companies at each moment. `value` is what one is worth, and `shade` its change since the morning. */
const moments = Array.from({ length: MINUTES + 1 }, (_, minute) =>
  sectors.map(({ name, worth, change, companies }): TreemapItem => ({
    name,
    children: companies.map((company, at) => {
      const shade = (minute / MINUTES) * change * (0.4 + ((at * 3) % 5) / 4);
      return { name: company, value: Math.round((worth / (at + 2)) * (1 + shade)), shade };
    }),
  })),
);
export const exchange = () => moments;
