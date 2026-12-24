/*
 * The shape of a lamp, worked out as if it had been turned: a line down one
 * side, spun round. Eight units are a centimetre, the middle of the foot is at
 * 0,0 and up is negative. Every shade has the same points in the same order, so
 * anything between two of them is a shade as well.
 */
import type { Lamp, ShadeId } from "./data.js";

export const CM = 8;
/** The picture's own box: the lamp's foot is 72 above its lower edge. */
export const BOX = "-320 -568 640 640";
/** How high the bulb is above the lower rim of the shade. */
export const BULB = 82;
/** Where the pull cord leaves the switch, from the rim of the shade. */
export const CORD = { x: 25, y: 17 };

/** Across, down, and how much further down the front of it is than its sides, seen a little from above. */
type Point = readonly [number, number, number?];
export type Weights = Record<ShadeId, number>;
/** Everything about a lamp that can be half-way between two others. */
export type Pose = Weights & { /** In centimetres, foot to top. */ height: number };
export const kinds: ShadeId[] = ["cone", "drum", "dome", "globe"];
export const poseOf = (lamp: Lamp): Pose => ({ cone: 0, drum: 0, dome: 0, globe: 0, [lamp.shade]: 1, height: lamp.height });

const TOP = 8;
const SIDE = 26;
const UNDER = 8;
const range = (count: number) => Array.from({ length: count }, (_, index) => (index + 1) / count);
const quarter = Math.PI / 2;

/** Cloth on two rings. Seen from half-way up, the upper rim curves up and the lower one down. */
const tube = (top: number, bottom: number, height: number): Point[] => [
  [0, -height - 5],
  ...range(TOP).map((at): Point => [top * Math.sin(at * quarter), -height - 5 * Math.cos(at * quarter)]),
  ...range(SIDE).map((at): Point => [top + (bottom - top) * at, -height * (1 - at)]),
  ...range(UNDER).map((at): Point => [bottom * Math.cos(at * quarter), 8 * Math.sin(at * quarter)]),
];
const dome = (radius: number, height: number): Point[] => {
  const at = (angle: number): Point => [radius * Math.sin(angle) ** 0.94, -height * Math.cos(angle) ** 0.96];
  const cap = 0.3;
  return [[0, -height], ...range(TOP).map((each) => at(each * cap)), ...range(SIDE).map((each) => at(cap + each * (quarter - cap - 0.0001))), ...range(UNDER).map((each): Point => [radius * Math.cos(each * quarter), 8 * Math.sin(each * quarter)])];
};
const globe = (radius: number): Point[] => {
  const [cap, neck] = [0.42, 2.9];
  const at = (angle: number): Point => [radius * Math.sin(angle), radius * (Math.cos(neck) - Math.cos(angle))];
  return [at(0), ...range(TOP).map((each) => at(each * cap)), ...range(SIDE).map((each) => at(cap + each * (neck - cap))), ...range(UNDER).map((each): Point => [radius * Math.sin(neck) * Math.cos(each * quarter), 3 * Math.sin(each * quarter)])];
};

const outlines: Record<ShadeId, Point[]> = { cone: tube(62, 146, 166), drum: tube(121, 130, 158), dome: dome(138, 136), globe: globe(103) };
/** How tall each shade is, in units. */
const tallness: Record<ShadeId, number> = { cone: 166, drum: 158, dome: 136, globe: 203 };
/** How far up and down its light gets out: the slope of the ray that just clears each rim, and whether there's a hole there at all. */
const openings: Record<ShadeId, { up: number; open: number; down: number }> = {
  cone: { up: 1.35, open: 1, down: 0.56 },
  drum: { up: 0.63, open: 1, down: 0.63 },
  dome: { up: 1.2, open: 0, down: 0.58 },
  globe: { up: 0.3, open: 1, down: 0.3 },
};

const mixed = (pose: Weights, value: (kind: ShadeId) => number) => kinds.reduce((sum, kind) => sum + (pose[kind] ? pose[kind] * value(kind) : 0), 0);
export const shadeHeight = (pose: Weights) => mixed(pose, (kind) => tallness[kind]);
/** How far the lower rim of the shade is above the table. */
export const rimAt = (pose: Pose) => pose.height * CM - shadeHeight(pose);
export const lightOf = (pose: Weights) => ({
  up: mixed(pose, (kind) => openings[kind].up),
  open: mixed(pose, (kind) => openings[kind].open),
  down: mixed(pose, (kind) => openings[kind].down),
  cloth: pose.cone + pose.drum,
  glass: pose.globe,
});

/** How long the pull cord is: shorter where there's less stem, so the bead never lies on the foot. */
export const cordOfPose = (pose: Pose) => Math.max(60, Math.min(rimAt(pose) * 0.43, 116));

const n = (value: number) => String(Math.round(value * 10) / 10);
const line = (points: Point[]) => points.map(([x, y], index) => `${index ? "L" : "M"}${n(x)} ${n(y)}`).join("");
const mirror = (points: Point[]) => points.map(([x, y]): Point => [-x, y]);
const closed = (side: Point[]) => `${line([...side, ...mirror(side).reverse()])}Z`;
/** A line down its face, as far round as `turn`: -1 is one edge, 0 the middle, 1 the other. */
const meridian = (side: Point[], turn: number) => side.map(([x, y, low = 0]): Point => [x * turn, y + low * Math.sqrt(1 - turn * turn)]);
/** From that line to the edge. */
const beyond = (side: Point[], turn: number, down = 0) => `${line(meridian(side, turn))}V${n(side[side.length - 1][1] + down)}H${turn < 0 ? -400 : 400}V${n(side[0][1])}Z`;

/** Light comes from the window, at the start: the far side darkens a little at a time, so no step is seen. */
const far = Array.from({ length: 20 }, (_, index) => Math.sin((-6 + index * 4.9) * (Math.PI / 180)));
const near = Array.from({ length: 7 }, (_, index) => -Math.sin((52 + index * 6) * (Math.PI / 180)));
export const turns = [...far, ...near];
const stemTurns = [0.1, 0.3, 0.5, 0.66, 0.8, 0.9, -0.78, -0.92];

const stemSide = (tall: number): Point[] => {
  return Array.from({ length: 30 }, (_, index): Point => {
    // Closer together towards the foot, where it curves.
    const up = tall * (1 - index / 29) ** 1.9;
    const across = 11 + 5 * (1 - up / tall) + 45 * Math.exp(-up / 25);
    return [across, -up - 7, across * 0.245 * Math.exp(-up / 50)];
  });
};

const FOOT = { rx: 61, ry: 15 };

/** The foot is the same however tall the lamp is: its upright edge, and the cut along the top of it. */
export const FOOT_EDGE = `M${-FOOT.rx} -7A${FOOT.rx} ${FOOT.ry} 0 0 0 ${FOOT.rx} -7V0A${FOOT.rx} ${FOOT.ry} 0 0 1 ${-FOOT.rx} 0Z`;
export const FOOT_CUT = `M${-FOOT.rx} -7A${FOOT.rx} ${FOOT.ry} 0 0 0 ${FOOT.rx} -7`;
export const STRIPS = 5;

export type Drawing = Record<string, string>;
/** Every line of it, by name. Drawn once for a still picture, and over and over while it changes. */
export function drawLamp(pose: Pose): Drawing {
  const outline = outlines.cone.map((_, index): Point => [mixed(pose, (kind) => outlines[kind][index][0]), mixed(pose, (kind) => outlines[kind][index][1])]);
  const rim = rimAt(pose);
  const stem = stemSide(rim - 34);
  const hem = (from: number, gap: number, curve: number) => {
    const at = outline.findLast(([, y], index) => index >= TOP && index <= TOP + SIDE && (from ? y >= outline[TOP][1] : true) && (from ? y - outline[TOP][1] <= gap : -y >= gap)) ?? outline[TOP];
    // Between two points it's where the line is.
    const next = outline[outline.indexOf(at) + 1];
    const y = from ? outline[TOP][1] + gap : -gap;
    const x = at[0] + (next[0] - at[0]) * Math.min(1, Math.max(0, (y - at[1]) / (next[1] - at[1] || 1)));
    return `M${n(-x)} ${n(y)}A${n(x)} ${Math.abs(curve)} 0 0 ${curve > 0 ? 0 : 1} ${n(x)} ${n(y)}`;
  };
  const drawing: Drawing = {
    shade: closed(outline),
    hemTop: hem(1, 8, -5),
    hemBottom: hem(0, 9, 8),
    lip: `M${n(-outline[TOP + SIDE][0])} 0A${n(outline[TOP + SIDE][0])} 8 0 0 0 ${n(outline[TOP + SIDE][0])} 0`,
    stem: `${line(stem)}L${FOOT.rx} 0A${FOOT.rx} ${FOOT.ry} 0 0 1 ${-FOOT.rx} 0L${line(mirror(stem).reverse()).slice(1)}Z`,
  };
  // Where a surface catches the window: a few strips, each inside the last, so it has no edge.
  const strip = (side: Point[], from: number, to: number) => `${line(meridian(side, from))}L${line(meridian(side, to).reverse()).slice(1)}Z`;
  for (let index = 0; index < STRIPS; index += 1) {
    drawing[`shine${index}`] = strip(stem, -0.7 + index * 0.05, -0.18 - index * 0.05);
  }
  for (let index = 0; index < STRIPS * 2; index += 1) drawing[`gleam${index}`] = strip(outline.slice(2, TOP + SIDE), -0.85 + index * 0.02, -0.42 - index * 0.02);
  turns.forEach((turn, index) => (drawing[`round${index}`] = beyond(outline, turn)));
  drawing.measure = `M-196 0V${n(-pose.height * CM)}M-203 0H-189M-203 ${n(-pose.height * CM)}H-189`;
  stemTurns.forEach((turn, index) => (drawing[`turned${index}`] = beyond(stem, turn, 30)));
  return drawing;
}
export const stemRounds = stemTurns.length;

/** Only the shade, for an icon. */
export const silhouette = (kind: ShadeId) => closed(outlines[kind]);
/** Its width at the widest, in centimetres. */
export const widthOf = (kind: ShadeId) => Math.round((Math.max(...outlines[kind].map(([x]) => x)) * 2) / CM);
export const heightOf = (kind: ShadeId) => Math.round(tallness[kind] / CM);
