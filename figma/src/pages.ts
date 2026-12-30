/*
 * Which page everything's on. The same sections, whichever plan it is: on the
 * free one they share three pages, and on a paid one each has its own.
 */
import type { CatalogEntry } from "./data/types.ts";

export interface Place {
  /** The section's own key: a family's slug, or the name of a foundation. */
  key: string;
  name: string;
  /** What it's among. Each group is a line of its own on a shared page, and has a divider before it on pages of their own. */
  group: string;
}

export const START: Place[] = [
  { key: "cover", name: "Cover", group: "Start here" },
  { key: "start", name: "Start here", group: "Start here" },
];
export const FOUNDATIONS: Place[] = [
  { key: "colour", name: "Colour", group: "Foundations" },
  { key: "type", name: "Type", group: "Foundations" },
  { key: "space", name: "Corners and space", group: "Foundations" },
  { key: "depth", name: "Depth and edge", group: "Foundations" },
  { key: "motion", name: "Motion", group: "Foundations" },
  { key: "icons", name: "Icons", group: "Foundations" },
];
export const PARTS: Place = { key: "parts", name: "Parts of these pages", group: "Parts" };
export const EXAMPLES = "Examples";
export const ATTIC: Place = { key: "attic", name: "No longer in Bisel", group: "Parts" };

/** All there is, in the order it stands in. */
export const placesOf = (catalog: CatalogEntry[], families: { slug: string }[], examples: { key: string; name: string }[]): Place[] => [...START, ...FOUNDATIONS, ...familyPlaces(catalog, new Set(families.map(({ slug }) => slug))), ...examples.map(({ key, name }) => ({ key, name, group: EXAMPLES })), PARTS, ATTIC];

export const familyPlaces = (catalog: CatalogEntry[], drawn: Set<string>): Place[] => catalog.filter(({ slug }) => drawn.has(slug)).map(({ slug, name, group }) => ({ key: slug, name, group }));

export type Layout = "few" | "many";

/** The three pages of the free plan. */
const FEW: { name: string; holds: (place: Place) => boolean }[] = [
  { name: "Start here", holds: ({ group }) => group === "Start here" || group === "Foundations" },
  { name: "Examples", holds: ({ group }) => group === EXAMPLES },
  { name: "Components", holds: () => true },
];
export const FEW_ORDER = ["Start here", "Components", "Examples"];

export function pageOf(place: Place, layout: Layout): string {
  return layout === "many" ? place.name : FEW.find(({ holds }) => holds(place))!.name;
}
