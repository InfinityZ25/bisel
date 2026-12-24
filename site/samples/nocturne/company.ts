/* The three in the row in front. They're good company, on the whole. */
import type { Thrown } from "./reels.js";

export type Friend = { name: string; /** What can be seen of them from behind. */ hair: "bun" | "curls" | "hat"; /** Which seat, counted from the middle one. That one's kept free, to see over. */ seat: number; /** And where there's only room for the three of them. */ narrow: number };
export const friends: Friend[] = [
  { name: "Juno", hair: "bun", seat: -2, narrow: -1 },
  { name: "Pim", hair: "hat", seat: -1, narrow: 0 },
  { name: "Bea", hair: "curls", seat: 1, narrow: 1 },
];
export const things: { id: Thrown; label: string }[] = [
  { id: "heart", label: "A heart" }, { id: "corn", label: "Popcorn" }, { id: "laugh", label: "A laugh" }, { id: "gasp", label: "A gasp" }, { id: "clap", label: "Applause" }, { id: "tear", label: "A tear" },
];
/** What they say when something lands on them, or somebody turns the lights on. */
export const answers: Record<Thrown | "lights" | "end", [who: number, says: string][]> = {
  heart: [[2, "Soft."], [0, "Same"]], corn: [[1, "Oi."], [0, "That was in my hair"], [2, "Good shot"]], laugh: [[1, "Shh"], [2, "Ha"]],
  gasp: [[0, "I know!"], [2, "Don’t look then"]], clap: [[1, "It’s not over"], [0, "Bravo"]], tear: [[2, "Tissue?"], [1, "It’s only paper"]],
  lights: [[1, "LIGHTS!"], [0, "Who did that"], [2, "I can see my shoes"]], end: [[0, "Again?"], [2, "I wasn’t crying"], [1, "Where’s my hat"]],
};
