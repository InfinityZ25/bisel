/*
 * The country as a drawing: the coast, the hills and the three lines, worked
 * out from a handful of points. There are two drawings of it. The wide one has
 * the line running across, the tall one has it running down, for a phone.
 */
import { clock, hub, towns, type Call, type Journey, type LineId, type TownId } from "./data.js";

export type Point = [x: number, y: number];
export type Track = { points: Point[]; /** How far along each point is. */ at: number[]; length: number; d: string; stops: Partial<Record<TownId, number>> };
/** A place on the network: so far along one of its lines. */
export type Spot = { line: LineId; s: number };
export type Hill = [x: number, y: number, rx: number, ry: number, height: number];
export type Country = {
  width: number;
  height: number;
  tracks: Record<LineId, Track>;
  coast: string;
  land: string;
  island: string;
  contours: string[];
  /** Which way a town's name goes from its dot. */
  names: Record<TownId, "above" | "below" | "start" | "end">;
  /** Where north is, in degrees from up. */
  north: number;
};

const round = (value: number) => Math.round(value * 10) / 10;
const middle = ([ax, ay]: Point, [bx, by]: Point) => `${round((ax + bx) / 2)} ${round((ay + by) / 2)}`;
/** Through the middles of its sides, a line of short straight pieces becomes a curve. */
const draw = (points: Point[]) => `M${points[0].map(round).join(" ")}${points.slice(1, -1).map((point, index) => `Q${point.map(round).join(" ")} ${middle(point, points[index + 2])}`).join("")}L${points.at(-1)!.map(round).join(" ")}`;
const ring = (points: Point[]) => `M${middle(points[0], points[1])}${points.map((_, index) => `Q${points[(index + 1) % points.length].map(round).join(" ")} ${middle(points[(index + 1) % points.length], points[(index + 2) % points.length])}`).join("")}Z`;

/** A smooth line through points, as many short straight ones. Also says where each of the points ended up. */
function smooth(points: Point[], step: number, closed = false): { line: Point[]; marks: number[] } {
  const line: Point[] = [];
  const marks: number[] = [];
  const count = points.length;
  const pick = (index: number) => (closed ? points[(index + count) % count] : points[Math.max(0, Math.min(count - 1, index))]);
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [a, b, c, d] = [pick(index - 1), pick(index), pick(index + 1), pick(index + 2)];
    marks.push(line.length);
    const pieces = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let piece = 0; piece < pieces; piece += 1) {
      const t = piece / pieces;
      line.push([0, 1].map((axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3)) as Point);
    }
  }
  if (!closed) {
    marks.push(line.length);
    line.push(points[count - 1]);
  }
  return { line, marks };
}

type Mark = [x: number, y: number, town?: TownId];
function track(marks: Mark[]): Track {
  const { line, marks: places } = smooth(marks.map(([x, y]) => [x, y]), 5);
  const at = [0];
  for (let index = 1; index < line.length; index += 1) at.push(at[index - 1] + Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]));
  const stops: Track["stops"] = {};
  marks.forEach(([, , id], index) => id && (stops[id] = at[places[index]]));
  return { points: line, at, length: at.at(-1)!, d: draw(line), stops };
}

/** Lines of equal height over a few round hills, each a closed curve. */
function contours(hills: Hill[], levels: number[], [x0, y0, x1, y1]: [number, number, number, number], cell: number): string[] {
  const height = (x: number, y: number) => hills.reduce((sum, [cx, cy, rx, ry, top]) => sum + top * Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2), 0) * (1 + 0.1 * Math.sin(x / 31 + y / 47) + 0.07 * Math.sin(x / 17 - y / 23));
  const columns = Math.ceil((x1 - x0) / cell);
  const rows = Math.ceil((y1 - y0) / cell);
  const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => (i === 0 || j === 0 || i === columns || j === rows ? 0 : height(x0 + i * cell, y0 + j * cell))));
  return levels.map((level) => {
    const places = new Map<string, Point>();
    const joined = new Map<string, string[]>();
    const cross = (i: number, j: number, down: boolean) => {
      const key = `${i} ${j} ${down}`;
      if (!places.has(key)) {
        const [a, b] = [grid[j][i], down ? grid[j + 1][i] : grid[j][i + 1]];
        const t = (level - a) / (b - a);
        places.set(key, [x0 + (i + (down ? 0 : t)) * cell, y0 + (j + (down ? t : 0)) * cell]);
      }
      return key;
    };
    const join = (a: string, b: string) => {
      joined.set(a, [...(joined.get(a) ?? []), b]);
      joined.set(b, [...(joined.get(b) ?? []), a]);
    };
    for (let j = 0; j < rows; j += 1)
      for (let i = 0; i < columns; i += 1) {
        const over = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]].map((each) => each > level);
        const edges = [over[0] !== over[1] && cross(i, j, false), over[1] !== over[2] && cross(i + 1, j, true), over[2] !== over[3] && cross(i, j + 1, false), over[3] !== over[0] && cross(i, j, true)].filter((edge): edge is string => edge !== false);
        for (let index = 0; index + 1 < edges.length; index += 2) join(edges[index], edges[index + 1]);
      }
    const seen = new Set<string>();
    let path = "";
    for (const start of joined.keys()) {
      if (seen.has(start)) continue;
      const loop: Point[] = [];
      let here: string | undefined = start;
      while (here && !seen.has(here)) {
        seen.add(here);
        loop.push(places.get(here)!);
        here = joined.get(here)!.find((next) => !seen.has(next));
      }
      if (loop.length < 5) continue;
      path += ring(loop);
    }
    return path;
  });
}

type Drawing = { width: number; height: number; tracks: Record<LineId, Mark[]>; coast: Point[]; corners: Point[]; island: Point[]; hills: Hill[]; levels: number[]; view: [number, number, number, number]; cell: number; names: Country["names"]; north: number };
function country({ tracks, coast, corners, island, hills, levels, view, cell, ...rest }: Drawing): Country {
  const shore = smooth(coast, 9).line;
  return {
    ...rest,
    tracks: { coast: track(tracks.coast), fell: track(tracks.fell), ferry: track(tracks.ferry) },
    coast: draw(shore),
    land: `${draw(shore)}${corners.map((corner) => `L${corner.join(" ")}`).join("")}Z`,
    island: ring(smooth(island, 7, true).line),
    contours: contours(hills, levels, view, cell),
  };
}

export const wide = country({
  width: 1440,
  height: 560,
  north: 0,
  tracks: {
    coast: [[128, 330, "averil"], [196, 322], [276, 346, "sallow"], [350, 372], [430, 388, "lanthorn"], [508, 350], [594, 318, "tarn"], [686, 334], [786, 356, "merrow"], [888, 340], [986, 312, "pell"], [1080, 328], [1180, 340], [1296, 352, "orrin"]],
    fell: [[594, 318, "tarn"], [606, 268], [656, 226, "fellgate"], [706, 200], [722, 158], [778, 128, "vell"]],
    ferry: [[986, 312, "pell"], [988, 366], [1024, 416], [1092, 440, "corrow"]],
  },
  coast: [[-700, 440], [-420, 452], [-240, 408], [-90, 420], [20, 384], [84, 392], [118, 356], [156, 358], [184, 384], [232, 396], [268, 372], [304, 384], [346, 424], [392, 448], [440, 456], [468, 426], [496, 388], [548, 354], [600, 346], [646, 362], [704, 386], [778, 396], [852, 388], [914, 370], [956, 336], [998, 334], [1022, 362], [1076, 382], [1150, 374], [1214, 372], [1262, 392], [1316, 402], [1352, 376], [1366, 326], [1404, 290], [1476, 262], [1580, 270], [1720, 232], [1900, 238], [2200, 200]],
  corners: [[2200, -200], [-700, -200]],
  island: [[1066, 438], [1096, 420], [1142, 414], [1196, 424], [1226, 444], [1218, 470], [1172, 482], [1124, 474], [1084, 464]],
  hills: [[800, 40, 170, 120, 1], [980, 60, 150, 110, 0.82], [640, 30, 140, 90, 0.7], [1190, 90, 170, 110, 0.72], [1420, 40, 180, 120, 0.8], [1700, 60, 200, 130, 0.9], [430, 90, 120, 60, 0.3], [150, 130, 150, 70, 0.26], [-160, 160, 200, 110, 0.6], [-460, 120, 200, 140, 0.8]],
  levels: [0.16, 0.28, 0.4, 0.54, 0.7, 0.88, 1.06, 1.24, 1.42, 1.6],
  view: [-740, -260, 2040, 320],
  cell: 18,
  names: { averil: "above", sallow: "above", lanthorn: "above", tarn: "below", merrow: "above", pell: "above", orrin: "above", fellgate: "end", vell: "end", corrow: "end" },
});

export const tall = country({
  width: 390,
  height: 620,
  north: 90,
  tracks: {
    coast: [[262, 82, "averil"], [264, 116], [240, 156, "sallow"], [204, 190], [184, 226, "lanthorn"], [204, 262], [226, 302, "tarn"], [216, 338], [194, 374, "merrow"], [202, 410], [222, 446, "pell"], [212, 486], [190, 530, "orrin"]],
    fell: [[226, 302, "tarn"], [240, 276], [272, 266], [302, 254, "fellgate"], [326, 238], [342, 212, "vell"]],
    ferry: [[222, 446, "pell"], [184, 450], [140, 434], [96, 442, "corrow"]],
  },
  coast: [[270, -600], [230, -420], [250, -240], [214, -110], [222, -30], [214, 20], [236, 62], [232, 96], [204, 124], [196, 148], [212, 164], [184, 182], [136, 206], [118, 234], [146, 254], [176, 272], [196, 296], [186, 328], [160, 354], [150, 382], [166, 414], [198, 436], [198, 456], [172, 480], [158, 510], [140, 536], [148, 566], [196, 584], [244, 606], [280, 680], [270, 800], [310, 1000]],
  corners: [[1100, 1000], [1100, -600]],
  island: [[104, 420], [114, 444], [100, 474], [72, 490], [44, 472], [42, 440], [70, 420]],
  hills: [[384, 190, 90, 130, 1], [380, 350, 90, 100, 0.7], [410, 510, 110, 120, 0.8], [400, 40, 90, 90, 0.7], [580, 260, 120, 280, 0.9]],
  levels: [0.2, 0.34, 0.48, 0.64, 0.8, 0.96, 1.12, 1.28],
  view: [180, -120, 900, 780],
  cell: 14,
  names: { averil: "end", sallow: "end", lanthorn: "end", tarn: "end", merrow: "end", pell: "end", orrin: "end", fellgate: "below", vell: "above", corrow: "above" },
});

/* ---- Finding places on it ---- */

export const spotOf = (map: Country, id: TownId): Spot => {
  const { line } = towns.find((each) => each.id === id)!;
  return { line, s: map.tracks[line].stops[id]! };
};
export function pointAt(map: Country, { line, s }: Spot): { x: number; y: number; angle: number } {
  const { at, points } = map.tracks[line];
  let [low, high] = [0, at.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (at[middle] <= s) low = middle;
    else high = middle;
  }
  const t = (s - at[low]) / (at[high] - at[low] || 1);
  const [a, b] = [points[low], points[high]];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
}
/** The place on the lines nearest to a point. */
export function nearest(map: Country, x: number, y: number): Spot {
  let best: Spot = { line: "coast", s: 0 };
  let least = Infinity;
  for (const line of ["coast", "fell", "ferry"] as const) {
    const { points, at } = map.tracks[line];
    points.forEach(([px, py], index) => {
      const away = (px - x) ** 2 + (py - y) ** 2;
      if (away < least) [least, best] = [away, { line, s: at[index] }];
    });
  }
  return best;
}
export function townNear(map: Country, spot: Spot): TownId {
  let best: TownId = "averil";
  let least = Infinity;
  for (const { id } of towns) {
    const away = distance(map, spot, spotOf(map, id));
    if (away < least) [least, best] = [away, id];
  }
  return best;
}

type Piece = { line: LineId; from: number; to: number };
const hubOf = (map: Country, line: LineId) => (line === "coast" ? 0 : map.tracks.coast.stops[hub[line]]!);
/** The way from one place to another along the lines. */
export function way(map: Country, a: Spot, b: Spot): Piece[] {
  if (a.line === b.line) return [{ line: a.line, from: a.s, to: b.s }];
  const pieces: Piece[] = [];
  if (a.line !== "coast") pieces.push({ line: a.line, from: a.s, to: 0 });
  pieces.push({ line: "coast", from: a.line === "coast" ? a.s : hubOf(map, a.line), to: b.line === "coast" ? b.s : hubOf(map, b.line) });
  if (b.line !== "coast") pieces.push({ line: b.line, from: 0, to: b.s });
  return pieces;
}
const size = (pieces: Piece[]) => pieces.reduce((sum, piece) => sum + Math.abs(piece.to - piece.from), 0);
export const distance = (map: Country, a: Spot, b: Spot) => size(way(map, a, b));
/** So far along a way. A little past its end it goes on along the same line. */
export function along(pieces: Piece[], far: number): Spot {
  let left = far;
  for (const [index, { line, from, to }] of pieces.entries()) {
    const long = Math.abs(to - from);
    if (left <= long || index === pieces.length - 1) return { line, s: from + Math.sign(to - from) * left };
    left -= long;
  }
  return { line: pieces[0].line, s: pieces[0].to };
}

/** Where a journey is at a minute of its day, what it's doing, and how far through its calls it has got. */
export function whereAt(map: Country, journey: Journey, minute: number): { spot: Spot; line: LineId } {
  const { from, to, line, share } = between(journey, minute);
  // It pulls out gently and slows down for the platform.
  const eased = share < 0.5 ? 2 * share * share * 0.5 + share * 0.5 : 1 - (2 * (1 - share) ** 2 * 0.5 + (1 - share) * 0.5);
  const pieces = way(map, spotOn(map, line, from), spotOn(map, line, to));
  return { spot: along(pieces, size(pieces) * eased), line };
}
/** A town on the line it's being left by, so the train to the hills starts from its own platform. */
const spotOn = (map: Country, line: LineId, id: TownId): Spot => (line !== "coast" && id === hub[line] ? { line, s: 0 } : spotOf(map, id));

type Between = { from: TownId; to: TownId; line: LineId; share: number; leg: number; standing: boolean };
export function between(journey: Journey, minute: number): Between {
  for (const [leg, { service, calls }] of journey.legs.entries()) {
    const { line } = service;
    for (let index = 0; index < calls.length; index += 1) {
      const call = calls[index];
      // Before it leaves, and while it stands at a stop.
      if (minute <= call.leaves || (index === calls.length - 1 && leg === journey.legs.length - 1)) return { from: call.town, to: call.town, line, share: 0, leg, standing: true };
      const next: Call | undefined = calls[index + 1];
      if (next && minute < next.arrives) return { from: call.town, to: next.town, line, share: (minute - call.leaves) / (next.arrives - call.leaves), leg, standing: false };
    }
  }
  const last = journey.legs.at(-1)!;
  return { from: journey.to, to: journey.to, line: last.service.line, share: 0, leg: journey.legs.length - 1, standing: true };
}

const name = (id: TownId) => towns.find((each) => each.id === id)!.name;
/** "Between Tarn Cross and Merrow Sands", "At Pell Harbour, changing". */
export function placeAt(journey: Journey, minute: number): string {
  const { from, to, standing, leg } = between(journey, minute);
  if (!standing) return `${name(from)} to ${name(to)}`;
  const last = leg > 0 ? journey.legs[leg - 1].calls.at(-1)! : null;
  return last?.town === from && minute >= last.arrives && minute < journey.legs[leg].calls[0].leaves ? `Changing at ${name(from)} until ${clock(journey.legs[leg].calls[0].leaves)}` : `At ${name(from)}`;
}
