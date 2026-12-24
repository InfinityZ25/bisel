/* The printer. Each poster is drawn once, when nobody's busy, and every copy of it on the page is the same picture. */
import type { FilmId } from "./films.js";
import { seeded, TALL, WIDE, type Pen, type Poster } from "./posters/press.js";

/** Pixels across: enough for the largest one on a wall, on a good screen. And for one that's held in the hand. */
const [PIXELS, LARGE] = [480, 960];

type Sheet = { film: FilmId; pixels: number; url: string | null; heard: Set<() => void> };
const sheets = new Map<string, Sheet>();
const waiting: Sheet[] = [];
let press: Promise<Record<FilmId, Poster>> | null = null;
let drawings: Record<FilmId, Poster> | null = null;
let running = false;

/** The drawings themselves, for whoever wants one that moves. In the page's typeface, once that's here. */
export const plates = () => (press ??= Promise.all([import("./posters/index.js"), document.fonts.load("620 20px 'Geist Variable'").catch(() => [])]).then(([it]) => (drawings = it.posters)));
/** The same, if they're here. */
export const platesNow = () => drawings;

let paper: HTMLCanvasElement | null = null;
/** A little tooth on the paper, so that a flat ink isn't as flat as a screen. */
export function grain(pen: Pen, x: number, y: number, width: number, height: number, pixels: number) {
  if (!paper) {
    paper = document.createElement("canvas");
    paper.width = paper.height = 160;
    const specks = paper.getContext("2d")!;
    const chance = seeded(5);
    const sheet = specks.createImageData(160, 160);
    for (let index = 0; index < sheet.data.length; index += 4) {
      const dark = chance() < 0.5;
      sheet.data.fill(dark ? 0 : 255, index, index + 3);
      sheet.data[index + 3] = chance() ** 3 * (dark ? 17 : 22);
    }
    specks.putImageData(sheet, 0, 0);
  }
  pen.save();
  pen.translate(x, y);
  pen.scale(1 / pixels, 1 / pixels);
  pen.fillStyle = pen.createPattern(paper, "repeat")!;
  pen.fillRect(0, 0, width * pixels, height * pixels);
  pen.restore();
}

const idle = (work: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(work, { timeout: 160 }) : setTimeout(work, 1));

async function run() {
  running = true;
  const drawn = await plates();
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const it = next;
    await new Promise<void>((done) => idle(() => {
      const sheet = document.createElement("canvas");
      const scale = it.pixels / WIDE;
      sheet.width = it.pixels;
      sheet.height = scale * TALL;
      const pen = sheet.getContext("2d")!;
      pen.scale(scale, scale);
      drawn[it.film](pen, 0);
      grain(pen, 0, 0, WIDE, TALL, scale);
      sheet.toBlob((blob) => {
        it.url = blob && URL.createObjectURL(blob);
        for (const listener of it.heard) listener();
        done();
      }, "image/webp", 0.92);
    }));
  }
  running = false;
}

const named = (film: FilmId, large?: boolean) => (large ? `${film}, large` : film);
/** Until the large one's dry, the other will do. */
export const printed = (film: FilmId, large?: boolean) => sheets.get(named(film, large))?.url ?? sheets.get(film)?.url ?? null;
/** Asks for one, and hears when it's dry. */
export function order(film: FilmId, listener: () => void, large?: boolean) {
  const name = named(film, large);
  let sheet = sheets.get(name);
  if (!sheet) {
    sheet = { film, pixels: large ? LARGE : PIXELS, url: null, heard: new Set() };
    sheets.set(name, sheet);
    waiting.push(sheet);
    if (!running) void run();
  }
  const { heard } = sheet;
  heard.add(listener);
  return () => void heard.delete(listener);
}
