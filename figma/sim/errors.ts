/**
 * What Figma says when something is wrong. A message starts with where:
 * "in set_fills: …", "in appendChild: …". [errors]
 *
 * The square brackets in these files say where a rule comes from. README.md
 * has the list.
 */

/** Something Figma refuses, before it's been said where. expose.ts adds that. */
export class Refusal extends Error {}

/** Refuses, in Figma's words. */
export function no(why: string): never {
  throw new Refusal(why);
}

/** Something Figma has and the simulator hasn't. Never let through quietly. */
export function notSimulated(what: string, instead = ""): never {
  throw new Error(`not simulated: ${what}${instead ? `. ${instead}` : ""}`);
}

/**
 * Something Figma lets through without a word, although it's surely not what
 * was meant. The plugin goes on; whoever runs it is told at the end.
 */
export interface Note {
  /** A short name for the kind, to count them by. */
  kind: string;
  /** What happened, and where. */
  text: string;
  node?: string;
}
