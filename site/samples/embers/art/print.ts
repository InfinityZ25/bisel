/* Prints a picture on a canvas, once, as large as it's shown. */
import { cutLine, engrave, litBy, type Engraving } from "./engrave.js";
import type { Inks } from "./inks.js";
import type { Picture } from "./pictures.js";
import { fillBoth } from "./beast-print.js";

export type CardInks = Pick<Inks, "block" | "paper" | "glow" | "warm">;
const laid = new Map<string, Engraving>();

/** Works out every cut of it, once. It takes far longer than printing it does. */
export function lay(name: string, shapes: Picture["shapes"], sheet: readonly [number, number]) {
  if (!laid.has(name)) laid.set(name, engrave(shapes, ...sheet, 1));
}
export function printPicture(pen: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, name: string, { shapes, marks, light }: Picture, inks: CardInks, width: number, sheet: readonly [number, number] = [200, 150]) {
  lay(name, shapes, sheet);
  const scale = width / sheet[0];
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.fillStyle = inks.block;
  pen.fillRect(0, 0, ...sheet);
  const lit = litBy({ z: 60, power: 1.5, reach: 120, ...light });
  const [paper, warm] = [new Path2D(), new Path2D()];
  for (const line of laid.get(name)!.lines) cutLine(line.ink ? warm : paper, line, (x, y, nx, ny, nz) => Math.min(0.7, lit(x, y, nx, ny, nz) * line.takes * 0.9) - 0.09);
  pen.fillStyle = inks.warm;
  pen.fill(warm);
  pen.fillStyle = inks.paper;
  pen.fill(paper);
  for (const mark of marks) {
    // On nothing, what's black is what's cut away.
    const away = mark.ink === "ink" && inks.block === "transparent";
    if (away) pen.globalCompositeOperation = "destination-out";
    pen.fillStyle = away ? "#000" : mark.ink === "ink" ? inks.block : mark.ink === "glow" ? inks.glow : inks.paper;
    fillBoth(pen, mark, sheet[0]);
    pen.globalCompositeOperation = "source-over";
  }
}
