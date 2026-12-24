/* What the address says: a winter somebody sent, and how to show it. */
import { tidySeed } from "./rules/dice.js";
import { winters } from "./rules/run.js";

const said = () => new URLSearchParams(typeof location === "undefined" ? "" : location.hash.slice(1));
export const sentSeed = () => tidySeed(said().get("seed") ?? "") || null;
export const sentWinter = () => {
  const winter = Number(said().get("winter") ?? 0);
  return Number.isInteger(winter) && winter in winters ? winter : 0;
};
/** Nothing takes any time: for whoever checks it, and for whoever is in a hurry. */
export const quickly = () => said().has("fast");
/** A moment put up to be looked at. */
export const posed = () => (["the-long-night", "the-thaw"] as const).find((moment) => said().has(moment));
/** The address of a winter. */
export const addressOf = (seed: string, winter: number) => `${location.origin}${location.pathname}#seed=${seed}${winter ? `&winter=${winter}` : ""}`;
