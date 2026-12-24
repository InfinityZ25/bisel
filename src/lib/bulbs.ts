/*
 * Where the bulbs of a letter go: along the middle of its strokes, evenly, as a
 * sign maker would drill them. The letter is drawn small, worn down to a line a
 * pixel wide (Zhang and Suen's thinning), and the line is walked. Wherever
 * strokes meet or turn there's a bulb, and the rest are shared out from there.
 */

/** A letter is this tall, in pixels, while it's worn down. */
const EM = 64;
const ROOM = 14;

type Point = [x: number, y: number];
/** A stretch between two places where strokes end or meet. The places are numbered, and -1 is an end. */
type Stretch = { path: Point[]; from: number; to: number };
const known = new Map<string, Point[]>();

/** The middle of every bulb, in ems from where the letter starts on its baseline. */
export function bulbsOf(letter: string, weight: string, family: string, gap = 0.112): Point[] {
  const key = `${letter}${weight}${family}`;
  let found = known.get(key);
  if (!found) known.set(key, (found = drill(letter, `${weight} ${EM}px ${family}`, gap * EM)));
  return found;
}

const apart = ([x, y]: Point, [u, v]: Point) => Math.hypot(u - x, v - y);
/** The way from one place to another, a pixel long. */
const way = (from: Point, to: Point): Point => {
  const long = apart(from, to) || 1;
  return [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
};
const along = ([x, y]: Point, [u, v]: Point) => x * u + y * v;
const lengths = (path: Point[]) => path.reduce<number[]>((far, point, at) => [...far, at ? far[at - 1] + apart(path[at - 1], point) : 0], []);
/** A place so far along a path, between two of its points if need be. */
function placeAt(path: Point[], far: number[], goal: number): Point {
  if (path.length < 2) return path[0];
  const next = Math.max(1, far.findIndex((each) => each >= goal - 1e-6));
  const share = (goal - far[next - 1]) / (far[next] - far[next - 1] || 1);
  return [0, 1].map((axis) => path[next - 1][axis] + (path[next][axis] - path[next - 1][axis]) * share) as Point;
}

function drill(letter: string, font: string, gap: number): Point[] {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.font = font;
  const width = (canvas.width = Math.ceil(pen.measureText(letter).width) + ROOM * 2);
  const height = (canvas.height = Math.ceil(EM * 1.5));
  pen.font = font;
  pen.fillText(letter, ROOM, EM);
  const { data } = pen.getImageData(0, 0, width, height);
  const ink = Uint8Array.from({ length: width * height }, (_, at) => (data[at * 4 + 3] > 127 ? 1 : 0));
  const solid = ink.slice();
  wear(ink, width);

  // Its eight neighbours, the nearest first, and clockwise from the one above.
  const beside = [-width, 1, width, -1, 1 - width, width + 1, width - 1, -width - 1];
  const round = [-width, 1 - width, 1, width + 1, width, width - 1, -1, -width - 1];
  const place = (at: number): Point => [(at % width) + 0.5, Math.floor(at / width) + 0.5];
  /** How far it is from here to the edge of the letter: half the stroke. */
  const deep = ([x, y]: Point) => {
    let least = ROOM;
    for (let down = -ROOM; down < ROOM; down += 1) for (let across = -ROOM; across < ROOM; across += 1) if (!solid[(Math.floor(y) + down) * width + Math.floor(x) + across]) least = Math.min(least, Math.hypot(across, down));
    return least;
  };

  /** How many ways lead out of here: one at an end, three or more where strokes meet. */
  const ways = (at: number) => round.reduce((sum, side, index) => sum + Number(!ink[at + side] && ink[at + round[(index + 1) % 8]]), 0);
  const worn = [...ink.keys()].filter((at) => ink[at]);
  if (!worn.length) return [];
  const half = worn.map((at) => deep(place(at))).sort((one, other) => one - other)[worn.length >> 1];
  const joints = new Map<number, number>();
  const nodes: Point[] = [];
  for (const start of worn) {
    if (joints.has(start) || ways(start) < 3) continue;
    const all = [start];
    joints.set(start, nodes.length);
    for (const at of all) for (const side of beside) if (ink[at + side] && !joints.has(at + side) && ways(at + side) > 2) joints.set(at + side, nodes.length), all.push(at + side);
    nodes.push([0, 1].map((axis) => all.reduce((sum, at) => sum + place(at)[axis], 0) / all.length) as Point);
  }
  const ends = worn.filter((at) => !joints.has(at) && ways(at) === 1);
  for (const at of joints.keys()) ink[at] = 0;

  let stretches: Stretch[] = [];
  const walk = (first: number, from: number) => {
    const path: Point[] = [];
    let met = -1;
    for (let at: number | undefined = first; at !== undefined && met < 0; ) {
      const near = beside.map((side) => at! + side);
      ink[at] = 0;
      path.push(place(at));
      met = near.map((next) => joints.get(next)).find((node) => node !== undefined && (node !== from || path.length > half * 3)) ?? -1;
      at = near.find((next) => ink[next]);
    }
    // The steps of the pixels are smoothed out of it.
    const smooth = path.map((_, at) => {
      const some = path.slice(Math.max(0, at - 2), at + 3);
      return [0, 1].map((axis) => some.reduce((sum, point) => sum + point[axis], 0) / some.length) as Point;
    });
    if (from < 0 && met < 0 && path.length > 12 && apart(path[0], path.at(-1)!) < 3) smooth.push(smooth[0]);
    stretches.push({ path: smooth, from, to: met });
  };
  for (const [at, node] of joints) for (const side of beside) if (ink[at + side]) walk(at + side, node);
  for (const at of [...ends, ...worn]) if (ink[at]) walk(at, -1);

  // Two that nearly touch are one: strokes that cross wear down to a short bridge.
  const same = nodes.map((_, at) => at);
  stretches = stretches.filter(({ path, from, to }) => {
    if (from < 0 || to < 0 || from === to || lengths(path).at(-1)! > half * 1.3) return true;
    const [one, other] = [same[from], same[to]];
    if (one === other) return false;
    nodes[one] = [0, 1].map((axis) => (nodes[one][axis] + nodes[other][axis]) / 2) as Point;
    same.forEach((node, at) => node === other && (same[at] = one));
    return false;
  });
  for (const each of stretches) for (const side of ["from", "to"] as const) if (each[side] >= 0) each[side] = same[each[side]];

  // The thinning runs on into the corners of an end. The last bulb has as much room in front of it as beside it, and a short arm keeps the little it has.
  stretches = stretches.filter((each) => {
    const loose = each.from < 0 && each.to < 0;
    if (loose && apart(each.path[0], each.path.at(-1)!) < 1) return true;
    const inside = Math.min(each.path.length >> 1, Math.round(half * 0.8));
    const own = (some: Point[]) => {
      const near = some.slice(inside, inside + Math.round(half * 2.5)).map(deep).sort((one, other) => one - other);
      return Math.min(half, near[Math.floor(near.length * 0.35)]) * 0.88;
    };
    const [front, back] = each.path.length < half * 1.5 ? [0, 0] : [own(each.path), own([...each.path].reverse())];
    if (each.to < 0) while (each.path.length > 1 && deep(each.path.at(-1)!) < back) each.path.pop();
    if (each.from < 0) while (each.path.length > 1 && deep(each.path[0]) < front) each.path.shift();
    if (loose) return true;
    // What's left of a stub is where the other two meet.
    const node = Math.max(each.from, each.to);
    const tip = each.to < 0 ? each.path.at(-1)! : each.path[0];
    if ((each.from >= 0 && each.to >= 0) || apart(nodes[node], tip) > gap * 0.95 || stretches.filter(({ from, to }) => from === node || to === node).length !== 3) return true;
    nodes[node] = tip;
    return false;
  });

  // Where strokes meet, the two that go most nearly straight on are one line, and the bulb is on it.
  type End = { stretch: Stretch; side: "from" | "to" };
  const partner = new Map<string, End>();
  const name = ({ stretch, side }: End) => `${stretches.indexOf(stretch)}${side}`;
  nodes.forEach((node, at) => {
    const arms = stretches.flatMap((stretch) => (["from", "to"] as const).filter((side) => stretch[side] === at).map((side) => {
      const path = side === "from" ? stretch.path : [...stretch.path].reverse();
      const near = path.find((point) => apart(node, point) > half * 1.5) ?? path.at(-1)!;
      const far = path.find((point) => apart(node, point) > half * 3) ?? path.at(-1)!;
      return { stretch, side, near, leads: apart(near, far) > 1 ? way(near, far) : way(node, near) };
    }));
    let best: { one: (typeof arms)[0]; other: (typeof arms)[0]; turn: number } | null = null;
    arms.forEach((one, index) => arms.slice(index + 1).forEach((other) => {
      const turn = along(one.leads, other.leads);
      if (turn < (best?.turn ?? (arms.length === 2 ? 2 : -0.7))) best = { one, other, turn };
    }));
    if (!best) return;
    const { one, other, turn } = best as { one: (typeof arms)[0]; other: (typeof arms)[0]; turn: number };
    partner.set(name(one), other).set(name(other), one);
    if (turn < -0.85) {
      const straight = way(one.near, other.near);
      const by = along([node[0] - one.near[0], node[1] - one.near[1]], straight);
      const spot: Point = [one.near[0] + straight[0] * by, one.near[1] + straight[1] * by];
      if (apart(spot, node) < half) node.splice(0, 2, ...spot);
    }
  });

  const kept: Point[] = [];
  const keep = (spot: Point) => {
    if (kept.every((one) => apart(one, spot) > gap * 0.66)) kept.push(spot);
  };
  const drilled = new Set<Stretch>();
  const spread: (() => void)[] = [];
  const follow = (first: Stretch, start: "from" | "to") => {
    /** The whole of the line, and where on it there has to be a bulb. */
    const path: Point[] = [];
    const marks: number[] = [];
    const mark = (node: number) => {
      marks.push(path.length);
      path.push(nodes[node]);
    };
    let at: End | undefined = { stretch: first, side: start };
    if (first[start] >= 0) mark(first[start]);
    while (at && !drilled.has(at.stretch)) {
      const { stretch, side }: End = at;
      drilled.add(stretch);
      const [from, to] = side === "from" ? [stretch.from, stretch.to] : [stretch.to, stretch.from];
      const own = side === "from" ? stretch.path : [...stretch.path].reverse();
      // Close to where they meet, the line leans towards the others. There it goes straight.
      path.push(...own.filter((point, index) => (from < 0 ? !index : to < 0 && index === own.length - 1) || (from < 0 || apart(point, nodes[from]) > half * 1.3) && (to < 0 || apart(point, nodes[to]) > half * 1.3)));
      if (to >= 0) mark(to);
      at = partner.get(name({ stretch, side: side === "from" ? "to" : "from" }));
    }
    let far = lengths(path);
    let long = far.at(-1)!;
    let line = path;
    let fixed = marks;
    const closed = !marks.length && path.length > 12 && apart(path[0], path.at(-1)!) < 1;
    if (!closed) {
      const corners = cornersOf(path, far, half, deep).filter(({ at }) => marks.every((index) => Math.abs(far[index] - at) > half * 2));
      line = [];
      fixed = [];
      path.forEach((point, index) => {
        const corner = corners.find((each) => each.at === far[index]);
        if (corner || marks.includes(index)) fixed.push(line.length);
        else if (corners.some(({ at }) => Math.abs(far[index] - at) < half * 1.3)) return;
        line.push(corner?.spot ?? point);
      });
      far = lengths(line);
      long = far.at(-1)!;
    }
    fixed.forEach((index) => keep(line[index]));
    const stops = [...new Set([0, ...fixed.map((index) => far[index]), long])];
    spread.push(() => {
      if (closed || long < gap * 0.5) {
        const count = Math.max(1, Math.round(long / gap));
        for (let bulb = 0; bulb < count; bulb += 1) keep(placeAt(line, far, closed ? (bulb / count) * long : long / 2));
        return;
      }
      if (stops.length === 3) {
        // From where another meets it, or where it turns, the same step both ways.
        const counts = [stops[1], long - stops[1]].map((each) => Math.max(1, Math.round(each / gap)));
        const step = long / (counts[0] + counts[1]);
        [-1, 1].forEach((side, index) => {
          for (let bulb = 1; bulb <= counts[index]; bulb += 1) keep(placeAt(line, far, Math.min(long, Math.max(0, stops[1] + side * bulb * step))));
        });
        return;
      }
      stops.slice(1).forEach((stop, index) => {
        const count = Math.max(1, Math.round((stop - stops[index]) / gap));
        for (let bulb = 0; bulb <= count; bulb += 1) keep(placeAt(line, far, stops[index] + ((stop - stops[index]) * bulb) / count));
      });
    });
  };
  // A line starts where it ends, and only then where it leaves another.
  const loose = ({ stretch, side }: End) => stretch[side] < 0 || !partner.has(name({ stretch, side }));
  for (const stretch of stretches) for (const side of ["from", "to"] as const) if (!drilled.has(stretch) && loose({ stretch, side })) follow(stretch, side);
  for (const stretch of stretches) if (!drilled.has(stretch)) follow(stretch, "from");
  // Those that have a place of their own come first, and the others keep clear of them.
  for (const each of spread) each();
  return kept.map(([x, y]) => [(x - ROOM) / EM, (y - EM) / EM]);
}

/** Where a line turns: straight before it, straight after it, and another way. A bend that's round is none. */
function cornersOf(path: Point[], far: number[], half: number, deep: (point: Point) => number) {
  const long = far.at(-1)!;
  const [short, wide] = [half * 0.9, half * 2.6];
  const found = path.flatMap((point, index) => {
    const at = far[index];
    if (at < half * 1.6 || long - at < half * 1.6) return [];
    const spot = (by: number) => placeAt(path, far, Math.min(long, Math.max(0, at + by)));
    const straight = (from: number, to: number) => {
      const [first, middle, last] = [from, (from + to) / 2, to].map(spot);
      const [x, y] = way(first, last);
      return Math.abs((middle[0] - first[0]) * y - (middle[1] - first[1]) * x) < 0.5 ? ([x, y] as Point) : null;
    };
    const [into, out] = [straight(-wide, -short), straight(short, wide)];
    if (!into || !out || along(into, out) > 0.55) return [];
    // The thinning cuts across it. The bulb goes where the two would have met, or as far out as there's room for it.
    const [before, after] = [spot(-short), spot(short)];
    const cross = into[0] * out[1] - into[1] * out[0];
    const by = Math.abs(cross) > 0.3 ? ((after[0] - before[0]) * out[1] - (after[1] - before[1]) * out[0]) / cross : 0;
    const met: Point = by ? [before[0] + into[0] * by, before[1] + into[1] * by] : point;
    if (apart(met, point) > half * 0.85) return [];
    const turn = along(into, out);
    const tip = way(out, into);
    let best = met;
    for (let on = 1; turn < -0.2 && on < half * 2.5; on += 1) {
      const next: Point = [met[0] + tip[0] * on, met[1] + tip[1] * on];
      if (deep(next) < half * 0.95) break;
      best = next;
    }
    return [{ at, spot: best, turn }];
  });
  const kept: typeof found = [];
  for (const each of found.sort((one, other) => one.turn - other.turn)) if (kept.every(({ at }) => Math.abs(at - each.at) > half * 2)) kept.push(each);
  return kept;
}

/** Wears what's drawn down to a line a pixel wide. */
function wear(ink: Uint8Array, width: number) {
  const round = [-width, 1 - width, 1, width + 1, width, width - 1, -1, -width - 1];
  let left = true;
  for (let pass = 0; left || pass % 2; pass += 1) {
    if (pass % 2 === 0) left = false;
    const worn: number[] = [];
    for (let at = width + 1; at < ink.length - width - 1; at += 1) {
      if (!ink[at]) continue;
      let around = 0;
      let edges = 0;
      for (let side = 0; side < 8; side += 1) {
        const here = ink[at + round[side]];
        around += here;
        if (!here && ink[at + round[(side + 1) % 8]]) edges += 1;
      }
      if (around < 2 || around > 6 || edges !== 1) continue;
      const [up, across, down, back] = [ink[at + round[0]], ink[at + round[2]], ink[at + round[4]], ink[at + round[6]]];
      if (pass % 2 ? up && back && (across || down) : across && down && (up || back)) continue;
      worn.push(at);
    }
    for (const at of worn) ink[at] = 0;
    if (worn.length) left = true;
  }
}
