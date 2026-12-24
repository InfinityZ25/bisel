/* The dial on the front page: from how Bisel comes, 0, to everything it can do, 11. */
import { defaultTheme, type Stir, type Theme } from "bisel";

type Step = { /** What joins in. */ name: string; says: string; look?: Partial<Theme> };

export const steps: Step[] = [
  { name: "Quiet", says: "This is how it comes. It goes up to eleven." },
  { name: "Sun", says: "Light comes from the left now, and every edge turned to it.", look: { sun: -0.5 } },
  { name: "Shadow", says: "Then what stands higher should throw one further.", look: { cast: "deep" } },
  { name: "Weight", says: "Things swing a little past where they stop. Pull a switch.", look: { motion: "lively" } },
  { name: "Frost", says: "What floats is milky, and what’s behind it moves.", look: { material: "frosted" } },
  { name: "Glass", says: "Clear, with a cut edge, and a sky to see through it.", look: { material: "glass" } },
  { name: "Glow", says: "What’s lit lights what’s round it.", look: { glow: 0.5 } },
  { name: "Waves", says: "A press goes out across the page.", look: { glow: 0.75 } },
  { name: "Sparks", says: "Something had to give.", look: { glow: 1 } },
  { name: "Shake", says: "The screen feels it too.", look: { glow: 1.25 } },
  { name: "Sound", says: "And now you can hear it.", look: { glow: 1.5 } },
  { name: "Eleven", says: "All of it, everywhere on this site. Hold on to something.", look: { glow: 2, material: "liquid", cast: "neon" } },
];

const knobs = ["material", "blur", "cast", "sun", "glow", "motion"] as const;
const quiet = Object.fromEntries(knobs.map((knob) => [knob, defaultTheme[knob]])) as Pick<Theme, (typeof knobs)[number]>;
/** Each with everything before it. */
const looks = steps.map((_, index) => steps.slice(0, index + 1).reduce<Partial<Theme>>((sum, { look }) => ({ ...sum, ...look }), quiet));

export const lookAt = (level: number) => looks[level];
/** How loud a theme is: where it stands on the dial, or near enough when it was made by hand. */
export function loudnessOf(theme: Theme) {
  const exact = looks.findIndex((look) => knobs.every((knob) => look[knob] === theme[knob]));
  if (exact >= 0) return exact;
  return Math.max(1, looks.findLastIndex((look) => look.material === theme.material && look.glow! <= theme.glow));
}

/** What's behind the front page once there's glass: whatever lands there stirs it. */
export const sky: { stir?: (at: Stir) => void } = {};
