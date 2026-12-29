/* What stands on the shelf: every sample there is, whoever adds it, and six of the machine's own. */
import type { Theme } from "@bisel/react";

import { samples } from "../../samples.js";

export type Game = { slug: string; name: string; kind: string; about: string; look: Partial<Theme>; /** It's played right here, in the machine, and not somewhere else on the site. */ own?: boolean };

export const games: Game[] = [
  ...samples.filter(({ slug }) => slug !== "consola").map(({ slug, name, kind, about, look }) => ({ slug, name, kind, about, look })),
  { slug: "hairpin", name: "Hairpin", kind: "Built in", about: "Three roads, five things to drive, and a corner that comes sooner than you think.", look: { hue: 18, chroma: 0.17 }, own: true },
  { slug: "plectrum", name: "Plectrum", kind: "Built in", about: "Three strings, four or five, eight songs, and a neck that keeps coming.", look: { hue: 335, chroma: 0.16 }, own: true },
  { slug: "spinet", name: "Spinet", kind: "Built in", about: "A small piano. Play what you like, or what’s on the roll.", look: { hue: 152, chroma: 0.09 }, own: true },
  { slug: "ribbon", name: "Ribbon", kind: "Built in", about: "A typewriter, a letter to write, and somebody who’s a little quicker.", look: { hue: 264, chroma: 0.15 }, own: true },
  { slug: "overhang", name: "Overhang", kind: "Built in", about: "One slab on another. What sticks out is cut off.", look: { hue: 212, chroma: 0.1 }, own: true },
  { slug: "wrap", name: "Wrap", kind: "Built in", about: "A sheet of bubbles, for while you wait. There’s no way to win and no way to stop.", look: { hue: 95, chroma: 0.09 }, own: true },
];
export const gameOf = (slug: string | null | undefined) => games.find((game) => game.slug === slug) ?? null;
/** Which one it is, as it's printed on it. */
export const numberOf = (game: Game) => String(games.indexOf(game) + 1).padStart(2, "0");
