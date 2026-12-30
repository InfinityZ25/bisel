import { type Setup, createFigma } from "../../sim/figma.ts";

/** A new file, with Geist loaded in every weight unless it's asked not to be. */
export async function file(setup: Setup & { bare?: boolean } = {}) {
  const made = createFigma(setup);
  if (!setup.bare) {
    await made.figma.loadFontAsync({ family: "Geist" });
    await made.figma.loadFontAsync({ family: "Inter" });
  }
  return made;
}

export const box = (node: { x: number; y: number; width: number; height: number }) => [node.x, node.y, node.width, node.height];
export const size = (node: { width: number; height: number }) => [node.width, node.height];
export const RED = { type: "SOLID", color: { r: 1, g: 0, b: 0 } } as const;
export const kinds = (notes: { kind: string }[]) => notes.map(({ kind }) => kind);
