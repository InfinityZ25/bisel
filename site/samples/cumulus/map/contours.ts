/* Lines of the same value through a grid of them: coasts and heights to be cut out, and isobars to be drawn. */
import { hypot } from "../model/maths.js";

export type Grid = { across: number; down: number; /** How far apart they are, and where the first one is, in kilometres. */ step: number; left: number; top: number; values: Float32Array };
type Point = readonly [x: number, y: number];
export type Line = { points: Point[]; closed: boolean };

/** Which two sides of a cell the line goes through, for each way its corners can lie: top 0, right 1, bottom 2, left 3. */
const ways: readonly (readonly [number, number])[][] = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 1], [2, 3]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []];

export function linesAt({ across, down, step, left, top, values }: Grid, level: number): Line[] {
  const over = (column: number, row: number) => values[row * across + column] - level;
  // Every crossing lies on a side between two places of the grid, so that's its name.
  const next = new Map<number, number[]>();
  const spots = new Map<number, Point>();
  const crossing = (column: number, row: number, side: number) => {
    const [c, r, upright] = side === 0 ? [column, row, 0] : side === 1 ? [column + 1, row, 1] : side === 2 ? [column, row + 1, 0] : [column, row, 1];
    const key = (r * across + c) * 2 + upright;
    if (!spots.has(key)) {
      const [one, other] = [over(c, r), upright ? over(c, r + 1) : over(c + 1, r)];
      const share = one / (one - other);
      spots.set(key, [left + (c + (upright ? 0 : share)) * step, top + (r + (upright ? share : 0)) * step]);
    }
    return key;
  };
  const join = (one: number, other: number) => {
    const known = next.get(one);
    if (known) known.push(other);
    else next.set(one, [other]);
  };
  for (let row = 0; row < down - 1; row++) {
    for (let column = 0; column < across - 1; column++) {
      const way = Number(over(column, row) > 0) + 2 * Number(over(column + 1, row) > 0) + 4 * Number(over(column + 1, row + 1) > 0) + 8 * Number(over(column, row + 1) > 0);
      for (const [from, to] of ways[way]) {
        const [one, other] = [crossing(column, row, from), crossing(column, row, to)];
        join(one, other);
        join(other, one);
      }
    }
  }
  const lines: Line[] = [];
  const follow = (start: number) => {
    const points: Point[] = [spots.get(start)!];
    let [at, closed] = [start, false];
    for (;;) {
      const to = next.get(at)?.pop();
      if (to === undefined) break;
      const back = next.get(to)!;
      back.splice(back.indexOf(at), 1);
      if (to === start) {
        closed = true;
        break;
      }
      points.push(spots.get(to)!);
      at = to;
    }
    return { points, closed };
  };
  // The ones that end at the edge first, from their ends, and then the rings.
  for (const [key, joined] of next) if (joined.length === 1) lines.push(follow(key));
  for (const [key, joined] of next) if (joined.length) lines.push(follow(key));
  return lines.filter(({ points }) => points.length > 2);
}

export type Pen = { moveTo: (x: number, y: number) => void; lineTo: (x: number, y: number) => void; quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => void; closePath: () => void };
/** Draws one softly: through the middles, with the corners as what pulls it. */
export function trace(pen: Pen, { points, closed }: Line, place: (point: Point) => Point = (point) => point) {
  const all = points.map(place);
  const middle = (one: Point, other: Point): Point => [(one[0] + other[0]) / 2, (one[1] + other[1]) / 2];
  const start = closed ? middle(all.at(-1)!, all[0]) : all[0];
  pen.moveTo(...start);
  for (let index = closed ? 0 : 1; index < all.length - 1; index++) pen.quadraticCurveTo(...all[index], ...middle(all[index], all[index + 1]));
  if (closed) {
    pen.quadraticCurveTo(...all.at(-1)!, ...start);
    pen.closePath();
  } else pen.lineTo(...all.at(-1)!);
}
/** The same as the text of an SVG path. What's smaller than a few kilometres is left out. */
export function pathOf(lines: readonly Line[], least = 0): string {
  const text: string[] = [];
  const put = (letter: string) => (...figures: number[]) => void text.push(letter + figures.map((figure) => figure.toFixed(1)).join(" "));
  const pen: Pen = { moveTo: put("M"), lineTo: put("L"), quadraticCurveTo: put("Q"), closePath: put("Z") };
  for (const line of lines) {
    const long = line.points.reduce((sum, [x, y], index, all) => sum + (index ? hypot(x - all[index - 1][0], y - all[index - 1][1]) : 0), 0);
    if (long > least) trace(pen, line);
  }
  return text.join("");
}
