/* What there is to read, in the order it's in: the guides, and then the components by what they're for. */
import { places } from "virtual:docs-index";

import { guides } from "../guides.js";

export type Page = { path: string; name: string };

export const groups: { name: string; pages: Page[] }[] = [
  { name: "Guides", pages: guides },
  ...places.map(({ group, entries }) => ({ name: group, pages: entries.map(({ slug, name }) => ({ path: `/components/${slug}`, name })) })),
];

/** The main places, and what's in each of them. */
export const main = [
  { path: "/docs/start", name: "Docs", under: "/docs" },
  { path: "/components", name: "Components", under: "/components" },
  { path: "/samples", name: "Samples", under: "/samples" },
  { path: "/themes", name: "Themes", under: "/themes" },
];
