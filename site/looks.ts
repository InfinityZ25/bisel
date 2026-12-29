/* Somewhere to start. Each is a whole theme, so changing one thing in it leaves the rest as they were. */
import { defaultTheme, edges, type Theme } from "@bisel/react";

export type Look = { name: string; /** What it's like, in a few words. */ about: string; /** One idea, taken all the way: what it's made of, where its light is, and how it moves. */ loud: boolean; theme: Theme };
const look = (name: string, about: string, theme: Partial<Theme>, loud = false): Look => ({ name, about, loud, theme: { ...defaultTheme, ...theme } });

export const looks: Look[] = [
  look("Bisel", "The original", {}),
  look("Marea", "Sea water and coral", { hue: 205, chroma: 0.1, highlight: 150, third: 210, paper: "main", tint: 2.5, light: 1.25, dark: 1.25, ...edges.soft, shape: "pill", round: 1.4 }),
  look("Imprenta", "Two inks and a stamp", { hue: 265, chroma: 0.14, highlight: 150, third: 210, paper: "own", tint: 2.5, light: 1.25, dark: 1, ...edges.ink, shape: "square", round: 0.4 }),
  look("Musgo", "Moss, paper and serifs", { hue: 138, chroma: 0.08, highlight: 330, third: 30, paper: "main", tint: 4, light: 2, dark: 1, ...edges.fine, shape: "soft", round: 0.8, font: "serif" }),
  look("Medianoche", "True black and violet", { hue: 292, chroma: 0.14, highlight: 60, third: 330, paper: "main", tint: 2, light: 1, dark: 0, ...edges.deep, shape: "pill", round: 1 }),
  look("Barro", "Clay on warm paper", { hue: 48, chroma: 0.1, highlight: 180, third: 30, paper: "own", tint: 4, light: 2.5, dark: 1.5, ...edges.bevel, shape: "soft", round: 1 }),
  look("Chicle", "Bubble gum", { hue: 350, chroma: 0.14, highlight: 240, third: 120, paper: "main", tint: 3.5, light: 1, dark: 1.5, ...edges.deep, shape: "pill", round: 1.6, size: "roomy", font: "rounded" }),
  look("Pizarra", "Slate, and nothing else", { hue: 260, chroma: 0.02, highlight: 180, third: 30, paper: "main", tint: 1.5, light: 0.5, dark: 0.75, ...edges.fine, shape: "sharp", round: 0, size: "compact", font: "system" }),
  look("Cabina", "A cockpit at night", { hue: 62, chroma: 0.14, highlight: 120, third: 210, paper: "third", tint: 2.5, light: 2, dark: 0.25, ...edges.deep, shape: "soft", round: 0.8, font: "mono", material: "glass", cast: "neon", sun: 0, glow: 1, motion: "settled" }, true),
  look("Cartel", "Two inks, not quite aligned", { hue: 168, chroma: 0.12, highlight: 180, third: 150, paper: "own", tint: 5, light: 1.5, dark: 1.25, ...edges.ink, width: 2, shape: "square", round: 0.4, size: "roomy", font: "rounded", cast: "hard", sun: -1, motion: "lively" }, true),
  look("Abismo", "Wet glass over deep water", { hue: 222, chroma: 0.13, highlight: 330, third: 300, paper: "main", tint: 6, light: 2.25, dark: 0.75, ...edges.soft, shape: "pill", round: 1.6, material: "liquid", cast: "deep", sun: -0.5, glow: 0.5, motion: "fluid" }, true),
  look("Cromo", "Polished steel and copper", { hue: 48, chroma: 0.14, highlight: 210, third: 150, paper: "highlight", tint: 2, light: 2.25, dark: 0.75, ...edges.deep, shape: "pill", round: 0.6, font: "system", cast: "long", sun: 0.75, motion: "settled" }, true),
  look("Alba", "Mist before the sun", { hue: 318, chroma: 0.1, highlight: 90, third: 60, paper: "main", tint: 5, light: 1.25, dark: 1.5, ...edges.soft, shape: "pill", round: 1.4, font: "serif", material: "frosted", blur: 1.5, cast: "tinted", sun: -0.75, motion: "fluid" }, true),
  look("Mediodía", "Whitewash and noon", { hue: 258, chroma: 0.14, highlight: 150, third: 210, paper: "own", tint: 5, light: 1.25, dark: 2, ...edges.fine, shine: 0.5, shape: "sharp", round: 0, cast: "crisp", sun: 0.75, motion: "lively" }, true),
];
