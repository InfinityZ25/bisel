/* Somewhere to start. Each is a whole theme, so changing one thing in it leaves the rest as they were. */
import { defaultTheme, edges, type Theme } from "bisel";

export type Look = { name: string; /** What it's like, in a few words. */ about: string; theme: Theme };
const look = (name: string, about: string, theme: Partial<Theme>): Look => ({ name, about, theme: { ...defaultTheme, ...theme } });

export const looks: Look[] = [
  look("Bisel", "The original", {}),
  look("Marea", "Sea water and coral", { hue: 205, chroma: 0.1, highlight: 150, third: 210, paper: "main", tint: 2.5, light: 1.25, dark: 1.25, ...edges.soft, shape: "pill", round: 1.4 }),
  look("Imprenta", "Two inks and a stamp", { hue: 265, chroma: 0.14, highlight: 150, third: 210, paper: "own", tint: 2.5, light: 1.25, dark: 1, ...edges.ink, shape: "square", round: 0.4 }),
  look("Musgo", "Moss, paper and serifs", { hue: 138, chroma: 0.08, highlight: 330, third: 30, paper: "main", tint: 4, light: 2, dark: 1, ...edges.fine, shape: "soft", round: 0.8, font: "serif" }),
  look("Medianoche", "True black and violet", { hue: 292, chroma: 0.14, highlight: 60, third: 330, paper: "main", tint: 2, light: 1, dark: 0, ...edges.deep, shape: "pill", round: 1 }),
  look("Barro", "Clay on warm paper", { hue: 45, chroma: 0.1, highlight: 180, third: 30, paper: "own", tint: 4, light: 2.5, dark: 1.5, ...edges.bevel, shape: "soft", round: 1 }),
  look("Chicle", "Bubble gum", { hue: 350, chroma: 0.14, highlight: 240, third: 120, paper: "main", tint: 3.5, light: 1, dark: 1.5, ...edges.deep, shape: "pill", round: 1.6, size: "roomy", font: "rounded" }),
  look("Pizarra", "Slate, and nothing else", { hue: 260, chroma: 0.02, highlight: 180, third: 30, paper: "main", tint: 1.5, light: 0.5, dark: 0.75, ...edges.fine, shape: "sharp", round: 0, size: "compact", font: "system" }),
];
