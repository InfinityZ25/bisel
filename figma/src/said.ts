/* What a run is asked for and what it gives back, in words that the window knows as well. */

export interface Choice {
  /** Slugs of families and keys of examples, or all there is. */
  what: "all" | string[];
  /** The variables, the styles, the icons and their pages. Without them they have to be there already. "ground" is all of it but the pages. */
  foundations: boolean | "ground";
  /** "few" is the free plan's three pages, whatever the plan is. */
  layout: "auto" | "few";
}
export interface Progress {
  /** From 0 to 1. */
  share: number;
  step: string;
  detail: string;
}
export interface Report {
  made: Record<string, number>;
  /** What this plan doesn't have, and what we did about it. */
  left: string[];
  /** What Bisel has no use for any more and someone may have. It's still there, and this says where. */
  kept: string[];
  /** What someone asked for and nobody has drawn, or what went wrong in one place. */
  missing: string[];
  /** What only a hand can do. */
  byHand: string[];
}
export interface Result {
  report: Report;
  layout: "few" | "many";
  /** What was drawn, to go and look at. */
  drawn: { name: string; id: string }[];
}

/** "It's" as it's printed, with an apostrophe and not a mark for feet. In code it's left alone. */
export const nice = (words: string) => words.replace(/(\p{L})'(?=\p{L})/gu, "$1’");
