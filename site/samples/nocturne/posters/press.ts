/* What every poster is printed with: flat inks, one typeface and a little paper. A poster is 200 wide and 300 tall, whatever size it's drawn at. */

export type Pen = CanvasRenderingContext2D;
/** Draws a poster as it is so many seconds after it woke up. At 0 it's as it hangs on the wall. */
export type Poster = (pen: Pen, seconds: number) => void;
export const [WIDE, TALL] = [200, 300];
export const { PI, sin, cos, abs, min, max, floor, hypot } = Math;
export const TAU = PI * 2;

/** The same numbers every time, for a scatter somebody chose. */
export function seeded(seed: number) {
  let state = seed * 0x9e3779b1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
export const mix = (from: number, to: number, at: number) => from + (to - from) * at;
export const within = (value: number, low = 0, high = 1) => min(high, max(low, value));
/** 0 until the first, 1 from the second, and gently in between. */
export const ease = (from: number, to: number, at: number) => {
  const share = within((at - from) / (to - from));
  return share * share * (3 - 2 * share);
};
const parts = (ink: string) => (ink[0] === "#" ? [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16)) : ink.slice(4, -1).split(" ").map(Number));
/** One ink with some of another in it: "#rrggbb", or what this gave before. */
export const blend = (one: string, other: string, share: number) => {
  const [from, to] = [parts(one), parts(other)];
  return `rgb(${from.map((value, at) => Math.round(mix(value, to[at], share))).join(" ")})`;
};

export function ground(pen: Pen, ink: string) {
  pen.fillStyle = ink;
  // Past its edges as well: an opening picture shows more of the sheet than hangs on the wall.
  pen.fillRect(-400, -200, 1000, 700);
}
export function disc(pen: Pen, ink: string, x: number, y: number, radius: number, tall = radius, turn = 0) {
  pen.fillStyle = ink;
  pen.beginPath();
  pen.ellipse(x, y, radius, tall, turn, 0, TAU);
  pen.fill();
}
export function cut(pen: Pen, ink: string | CanvasGradient, points: (readonly [number, number])[]) {
  pen.fillStyle = ink;
  pen.beginPath();
  points.forEach(([x, y]) => pen.lineTo(x, y));
  pen.closePath();
  pen.fill();
}
/** A shape as an svg writes it, for what has a waist. */
export function draw(pen: Pen, ink: string, path: string) {
  pen.fillStyle = ink;
  pen.fill(new Path2D(path));
}
export function line(pen: Pen, ink: string, width: number, path: string | Path2D, cap: CanvasLineCap = "round") {
  Object.assign(pen, { strokeStyle: ink, lineWidth: width, lineCap: cap, lineJoin: "round" });
  pen.stroke(typeof path === "string" ? new Path2D(path) : path);
}
export function bar(pen: Pen, ink: string, x: number, y: number, width: number, height: number, round: number | number[] = 0) {
  pen.fillStyle = ink;
  pen.beginPath();
  pen.roundRect(x, y, width, height, round);
  pen.fill();
}
/** Draws something moved, turned and enlarged, and puts the pen back. */
export function at(pen: Pen, x: number, y: number, turn: number, size: number, what: () => void) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.scale(size, size);
  what();
  pen.restore();
}
/** Whatever is drawn is a piece of card standing this high. A shadow isn't enlarged with the drawing, so it's told by how much. */
export function raised(pen: Pen, height: number, what: () => void, ink = "rgb(20 4 8 / 0.5)") {
  const { a, b } = pen.getTransform();
  const size = hypot(a, b);
  pen.save();
  Object.assign(pen, { shadowColor: ink, shadowBlur: height * 2.2 * size, shadowOffsetX: 0, shadowOffsetY: height * size });
  what();
  pen.restore();
}

export type Lettering = { weight?: number; /** Between letters, in ems. */ track?: number; /** Between lines, in ems. */ line?: number; align?: "left" | "center" | "right" };
/**
 * Words, letter by letter: one browser in three can't be told how far apart to
 * set them, and a title at its own spacing looks like a file name.
 */
export function letters(pen: Pen, ink: string, words: string, x: number, y: number, size: number, { weight = 620, track = -0.045, line: apart = 0.98, align = "left" }: Lettering = {}) {
  pen.fillStyle = ink;
  pen.font = `${weight} ${size}px "Geist Variable", Geist, ui-sans-serif, system-ui, sans-serif`;
  pen.textBaseline = "alphabetic";
  pen.textAlign = "left";
  words.split("\n").forEach((row, index) => {
    const wide = (text: string) => pen.measureText(text).width;
    const long = wide(row) + track * size * (row.length - 1);
    const from = x - (align === "center" ? long / 2 : align === "right" ? long : 0);
    [...row].forEach((letter, place) => pen.fillText(letter, from + wide(row.slice(0, place + 1)) - wide(letter) + place * track * size, y + index * size * apart));
  });
}
/** The small print. */
export const credit = (pen: Pen, ink: string, words: string, x: number, y: number, align: Lettering["align"] = "left") => letters(pen, ink, words, x, y, 6.4, { weight: 480, track: -0.01, line: 1.35, align });
