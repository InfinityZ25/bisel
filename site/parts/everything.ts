/* Every page there is, with what else it can be found by. */
import { catalog } from "../catalog.js";
import { guides } from "../guides.js";
import { samples } from "../samples.js";

export type Findable = { path: string; name: string; group: string; detail?: string; keywords?: string };

export const everything: Findable[] = [
  ...guides.map((guide) => ({ ...guide, group: "Guides" })),
  { path: "/themes", name: "Themes", group: "Guides", keywords: "colour wheel harmony share code random dark background edge language" },
  ...samples.map((sample) => ({ path: `/samples/${sample.slug}`, name: sample.name, group: "Samples", detail: sample.kind })),
  ...catalog.flatMap(({ group, entries }) => entries.map((entry) => ({ path: `/components/${entry.slug}`, name: entry.name, group, keywords: entry.exports.join(" "), detail: entry.exports.slice(0, 3).join(", ") }))),
];
