/* The way there laid out from above: how it's turned, where the names go so that they cover none of it, and how it climbs. */
import { along, STEP, type Road } from "../model/road.js";
import { seaOf } from "./sea.js";

/** The hills under it are stretched to whatever there is. */
export const [WIDE, HIGH] = [320, 34];
export type Box = readonly [wide: number, tall: number];
const EDGE = { x: 26, y: 32 };
const n = (value: number) => value.toFixed(1);

type Point = readonly [x: number, y: number, metres: number];
type Laid = { scale: number; placed: Point[] };

/** Turned by so much, and as large as it goes into the box. */
function turn(points: Point[], [wide, tall]: Box, degrees: number): Laid | null {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const turned = points.map(([x, y, metres]) => [x * cos - y * sin, x * sin + y * cos, metres] as const);
  // Nobody reads a way that goes from right to left.
  if (turned.at(-1)![0] < turned[0][0]) return null;
  const [xs, ys] = [turned.map(([x]) => x), turned.map(([, y]) => y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((wide - EDGE.x * 2) / (right - left), (tall - EDGE.y * 2) / (bottom - top));
  const [dx, dy] = [(wide - (right + left) * scale) / 2, (tall - (bottom + top) * scale) / 2];
  return { scale, placed: turned.map(([x, y, metres]) => [x * scale + dx, y * scale + dy, metres] as const) };
}
/** Where on it so many metres are. */
function spot(placed: Point[], metres: number): [number, number] {
  const next = Math.max(1, placed.findIndex((point) => point[2] >= metres));
  const [a, b] = [placed[next - 1], placed[next] ?? placed.at(-1)!];
  const share = Math.min(1, Math.max(0, (metres - a[2]) / (b[2] - a[2] || 1)));
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
}
export type Written = { x: number; y: number; textAnchor: "start" | "end" | "middle" };
/** Where a name goes: beside its place, wherever it covers least of the road and all of it can be read. And how bad that still is. */
function write(placed: Point[], [wide, tall]: Box, [x, y]: [number, number], text: string): { at: Written; bad: number } {
  const long = text.length * 7.3;
  let best = { at: { x, y, textAnchor: "middle" } as Written, bad: Infinity };
  for (const textAnchor of ["start", "end", "middle"] as const) {
    for (const down of [-16, 5, 25, -36, 45]) {
      if (textAnchor === "middle" && down === 5) continue;
      const aside = down === 5 ? 15 : 6;
      const from = textAnchor === "start" ? x + aside : textAnchor === "end" ? x - long - aside : x - long / 2;
      const top = y + down - 11;
      const out = Math.max(0, 6 - from) + Math.max(0, from + long + 6 - wide) + Math.max(0, 4 - top) + Math.max(0, top + 20 - tall);
      const covered = placed.filter(([px, py]) => px > from - 5 && px < from + long + 5 && py > top - 4 && py < top + 18).length;
      // Further off only where it's crowded, or it's anybody's.
      const bad = out * 20 + covered * 3 + (down === 5 ? 1 : Math.abs(down) > 30 ? Math.abs(down) / 7 : 0);
      if (bad < best.bad) best = { at: { x: textAnchor === "start" ? from : textAnchor === "end" ? from + long : x, y: y + down, textAnchor }, bad };
    }
  }
  return best;
}

/** Fitted into its box: turned whichever way makes the most of it, unless a slightly smaller one leaves room for the names. */
export function fit(road: Road, box: Box) {
  const every = Math.max(1, Math.round(road.count / 260));
  const points: Point[] = [];
  for (let index = 0; index < road.count; index += every) points.push([road.x[index], -road.y[index], index * STEP]);
  const last = Math.min(road.count, Math.floor(road.long / STEP)) - 1;
  points.push([road.x[last], -road.y[last], road.long]);
  const ways = Array.from({ length: 36 }, (_, index) => turn(points, box, index * 10)).filter((each) => each !== null).sort((a, b) => b.scale - a.scale);
  const named = ways.filter(({ scale }) => scale > ways[0].scale * 0.8).map(({ placed }) => {
    const [start, charger, end] = [0, road.charger.metres, road.long].map((metres) => spot(placed, metres));
    /** It ends where it began, and that has a name already. */
    const home = Math.hypot(end[0] - start[0], end[1] - start[1]) < 30;
    const names = [write(placed, box, charger, road.charger.name), ...(home ? [] : [write(placed, box, end, road.route.name)])];
    return { placed, charger, end, names: names.map(({ at }) => at), bad: names.reduce((sum, { bad }) => sum + bad, 0) };
  });
  const { placed, charger, end, names } = named.find(({ bad }) => bad < 3) ?? named.reduce((best, each) => (each.bad < best.bad ? each : best));
  const at = (metres: number) => spot(placed, metres);
  /** Which way it's going there, as a step of one. */
  const way = (metres: number) => {
    const [[x, y], [px, py]] = [at(metres), at(metres - 250)];
    const long = Math.hypot(x - px, y - py) || 1;
    return [(x - px) / long, (y - py) / long];
  };
  // The hills it goes over, without the bumps.
  const heights = Array.from({ length: 81 }, (_, index) => {
    let sum = 0;
    for (let near = -4; near <= 4; near++) sum += along(road.z, Math.min(road.long, Math.max(0, ((index + near * 0.8) / 80) * road.long)));
    return sum / 9;
  });
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  const coast = road.legs.find(({ leg }) => leg.side === "coast");
  return {
    at,
    charger,
    end,
    names,
    line: `M${placed.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`,
    sea: coast ? seaOf(placed.map(([x, y, metres]) => [x, y, metres > coast.from + 300 && metres < coast.to] as const), ...box) : "",
    climb: `M${heights.map((height, index) => `${n((index / 80) * WIDE)} ${n(HIGH - 4 - ((height - low) / (high - low || 1)) * (HIGH - 10))}`).join("L")}`,
    /** Side roads, a little way in: what wasn't taken. */
    stubs: road.junctions.map(({ at: metres }, index) => {
      const [[x, y], [ux, uy]] = [at(metres), way(metres)];
      const long = 30 + (index % 2) * 18;
      return `M${n(x)} ${n(y)}q${n(ux * long * 0.6)} ${n(uy * long * 0.6)} ${n(ux * long - uy * 9)} ${n(uy * long + ux * 9)}`;
    }).join(""),
  };
}
