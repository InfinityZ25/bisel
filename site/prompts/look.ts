/* A theme in words, for a reader who can't see it, and its prompt filled in. */
import { oklchToHex } from "../../src/lib/color.js";
import { defaultTheme, themeCode, themeCss, type Theme } from "../../src/lib/theme.js";

// As the wheel calls them (site/parts/wheel.tsx).
const hues: [upTo: number, name: string][] = [[12, "pink"], [40, "red"], [68, "orange"], [92, "amber"], [115, "yellow"], [135, "lime"], [165, "green"], [195, "teal"], [228, "cyan"], [262, "blue"], [285, "indigo"], [312, "violet"], [340, "magenta"], [360, "pink"]];
const around = (degrees: number) => ((degrees % 360) + 360) % 360;
const named = (hue: number) => hues.find(([upTo]) => around(hue) < upTo)![1];

const shapes: Record<Theme["shape"], string> = { pill: "Buttons and fields are pills", soft: "Buttons and fields have soft corners", square: "Buttons and fields have small corners", sharp: "Buttons and fields have sharp corners" };
const materials: Record<Theme["material"], string> = { solid: "", frosted: "Bars, cards and menus are milky glass", glass: "Bars, cards and menus are clear glass with a bright cut edge", liquid: "Bars, cards and menus are glass that bends what’s behind it" };
const casts: Record<Theme["cast"], string> = { soft: "Shadows are soft", crisp: "Shadows are short and crisp, as at noon", long: "Shadows are long, as under a low sun", deep: "Shadows are deep, in several steps", tinted: "Shadows take the colour of what casts them", hard: "Shadows are a printed step to one side, with no blur", neon: "Instead of shadows there’s light" };
const letters: Record<Theme["font"], string> = { geist: "", system: "the system’s letters", rounded: "rounded letters", serif: "a serif", mono: "letters of one width" };
const motions: Record<Theme["motion"], string> = { settled: "Things arrive and stay", fluid: "Things set off gently and flow", lively: "Things go a little too far and come back" };

export function describeLook(part: Partial<Theme>): string {
  const theme = { ...defaultTheme, ...part };
  const { hue, chroma, highlight, third } = theme;
  const main = chroma < 0.02 ? "Greys, with hardly any colour" : `${named(hue)[0].toUpperCase()}${named(hue).slice(1)} is the main colour (about ${oklchToHex(0.52, chroma, hue)} in light)${chroma < 0.06 ? ", and muted" : ""}`;
  const others = chroma < 0.02 ? "" : highlight || third ? `, with ${named(hue + highlight)} to point at things and ${named(hue + third)} as the third, for charts` : ", and there’s no other";
  const page = theme.paper === "own" ? "a warm paper by day and a cool dusk by night" : `a tint of ${theme.paper === "main" ? "it" : named(hue + (theme.paper === "highlight" ? highlight : third))}`;
  return [
    `What it looks like: ${main}${others}. The page has ${page}${theme.tint >= 3 ? ", plain to see" : theme.tint === 0 ? ", so faint it’s grey" : ""}${theme.dark <= 0.5 ? ", and in the dark it’s nearly black" : ""}.`,
    `${shapes[theme.shape]}, and cards are ${theme.round === 0 ? "square" : theme.round < 0.8 ? "a little rounded" : theme.round > 1.2 ? "very round" : "rounded"}.`,
    materials[theme.material] && `${materials[theme.material]}.`,
    `${casts[theme.cast]}${theme.sun ? `, and the light stands to the ${theme.sun < 0 ? "left" : "right"}` : ""}${theme.glow ? `; what’s lit glows${theme.glow > 1 ? " strongly" : ""}` : ""}.`,
    `${motions[theme.motion]}${letters[theme.font] && `, and it’s set in ${letters[theme.font]}`}.`,
  ].filter(Boolean).join(" ");
}

/** The prompt that puts a theme on an app, with this one in it. */
export const fillTheme = (prompt: string, theme: Partial<Theme>) =>
  prompt.replaceAll("{{code}}", themeCode(theme)).replace("{{css}}", () => themeCss(theme).trim()).replace("{{look}}", () => describeLook(theme));
