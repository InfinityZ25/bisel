/*
 * Things set out round a point, for a menu that opens round a finger. Angles
 * are in degrees from straight up, and grow clockwise.
 */

/** So many slices side by side, `step` wide each, about the direction `mid`. A step below nothing goes the other way round. */
export type Fan = { mid: number; step: number; count: number };
export type Point = { x: number; y: number };

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const n = (value: number) => Number(value.toFixed(2));

export const along = (angle: number, far: number): Point => ({ x: Math.sin(rad(angle)) * far, y: -Math.cos(rad(angle)) * far });
export const angleOf = ({ x, y }: Point) => (Math.atan2(x, -y) * 180) / Math.PI;
export const angleAt = ({ mid, step, count }: Fan, index: number) => mid + (index - (count - 1) / 2) * step;
/** The short way from one angle to another. */
export const turn = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/**
 * How wide a name can be under its icon, both level on a slice so `far` out:
 * without touching the ones on either side, nor coming out over the end of the
 * fan. `text` is how tall it is.
 */
export function roomOn(fan: Fan, index: number, far: number, text: number, most: number) {
  const { x, y } = along(angleAt(fan, index), far);
  const apart = 2 * far * Math.sin(rad(Math.abs(fan.step)) / 2);
  const limits = [-1, 1].map((side) => {
    const edge = angleAt(fan, index + side / 2);
    const next = along(edge + 90, apart);
    if (index + side >= 0 && index + side < fan.count) {
      // Names side by side, or one next to the other's icon. Further down than that they're in nobody's way.
      if (Math.abs(next.y) < text) return Math.abs(next.x) - 3;
      return Math.abs(next.y) < text + 26 ? 2 * (Math.abs(next.x) - 12) : most;
    }
    // From the name, which is below the middle, to the line where the fan ends.
    const inward = along(edge - 90 * side * Math.sign(fan.step), 1);
    const inside = inward.x * x + inward.y * (y + 13) - 2 - 5 * Math.abs(inward.y);
    return Math.abs(inward.x) < 0.01 ? most : (2 * inside) / Math.abs(inward.x);
  });
  return Math.max(28, Math.min(most, ...limits));
}

/** The slice in a direction. A direction a little past either end still means the one at that end: `past`, in degrees. */
export function sliceAt(fan: Fan, angle: number, past = 0): number | null {
  const place = turn(fan.mid, angle) / fan.step + (fan.count - 1) / 2;
  const slack = 0.5 + past / Math.abs(fan.step);
  return place < -slack || place > fan.count - 1 + slack ? null : Math.min(fan.count - 1, Math.max(0, Math.round(place)));
}

/** How far a fan reaches from its point on each side, as a box. */
export function reachOf(fans: { fan: Fan; far: number }[], least: number) {
  const box = { left: -least, right: least, top: -least, bottom: least };
  for (const { fan, far } of fans) {
    const half = (Math.abs(fan.step) * fan.count) / 2;
    for (let at = -half; at <= half + 0.01; at += Math.min(10, half / 4)) {
      const { x, y } = along(fan.mid + at, far);
      Object.assign(box, { left: Math.min(box.left, x), right: Math.max(box.right, x), top: Math.min(box.top, y), bottom: Math.max(box.bottom, y) });
    }
  }
  return box;
}

/** How far something with that reach has to move for all of it to be in the window. */
export function moveIn(at: Point, reach: ReturnType<typeof reachOf>, room: { width: number; height: number }): Point {
  const back = (low: number, high: number, size: number) => (high - low > size ? (size - high - low) / 2 : Math.max(0, -low) - Math.max(0, high - size));
  return { x: back(at.x + reach.left, at.x + reach.right, room.width), y: back(at.y + reach.top, at.y + reach.bottom, room.height) };
}

/** Which way it opens from a button, which is always in the same place: up, unless near an edge another way leaves the menu closer to the finger, or keeps it from being under it. */
export function facing(at: Point, room: { width: number; height: number }, spread: number, far: number, least: number) {
  const ways = [0, -45, 45, -90, 90, -135, 135].map((mid) => {
    const fan = { mid, step: spread, count: 1 };
    const move = moveIn(at, reachOf([{ fan, far }], least), room);
    const off = Math.hypot(move.x, move.y);
    const covered = off > least - 12 && sliceAt(fan, angleOf({ x: -move.x, y: -move.y }), 8) !== null;
    return { mid, move, cost: off + Math.abs(mid) * 0.4 + (covered ? 90 : 0) };
  });
  return ways.reduce((best, way) => (way.cost < best.cost ? way : best));
}

/**
 * Where it opens round any point there is. A hand learns the directions, so they
 * don't turn: it's over the finger, and upside down under the top of the window.
 * Moved in from a side it also goes further off, until the finger is in the gap
 * between its ends and not on one of them.
 */
export function overHand(at: Point, room: { width: number; height: number }, spread: number, far: number, least: number) {
  const [over, under] = [0, 180].map((mid) => {
    const off = mid ? 1 : -1;
    const reach = reachOf([{ fan: { mid, step: spread, count: 1 }, far }], least);
    const { x } = moveIn(at, reach, room);
    const aside = Math.abs(x) > least - 12;
    const clear = aside ? Math.max(0, Math.abs(x) * Math.tan(rad(spread / 2 - 78))) : 0;
    const back = moveIn({ x: at.x + x, y: at.y + off * clear }, reach, room).y;
    return { mid, move: { x, y: off * clear + back }, back: Math.max(0, -off * back), spare: aside ? clear / 5 : least - 12 };
  });
  return over.back > over.spare && under.back < over.back ? under : over;
}

/** A slice of a ring with round corners, as an SVG path about the point 0, 0. */
export function slicePath(near: number, far: number, from: number, to: number, corner: number) {
  const round = Math.min(corner, (far - near) / 2, near * Math.sin(Math.min(Math.PI / 2, rad(to - from) / 2)) * 1.4);
  const [outer, inner] = [(Math.asin(round / (far - round)) * 180) / Math.PI, (Math.asin(round / (near + round)) * 180) / Math.PI];
  const [up, down] = [Math.sqrt((far - round) ** 2 - round ** 2), Math.sqrt((near + round) ** 2 - round ** 2)];
  const at = (angle: number, distance: number) => `${n(along(angle, distance).x)} ${n(along(angle, distance).y)}`;
  const large = (width: number) => (width > 180 ? 1 : 0);
  const bend = `A ${n(round)} ${n(round)} 0 0 1`;
  return [
    `M ${at(from, down)}`,
    `L ${at(from, up)}`,
    `${bend} ${at(from + outer, far)}`,
    `A ${far} ${far} 0 ${large(to - from - outer * 2)} 1 ${at(to - outer, far)}`,
    `${bend} ${at(to, up)}`,
    `L ${at(to, down)}`,
    `${bend} ${at(to - inner, near)}`,
    `A ${near} ${near} 0 ${large(to - from - inner * 2)} 0 ${at(from + inner, near)}`,
    `${bend} ${at(from, down)}`,
    "Z",
  ].join(" ");
}
