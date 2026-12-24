/*
 * One light for all of it. The sun stands somewhere over the land and stays
 * there while the road turns under it, so everything asks here which side is
 * lit and which way a shadow falls: the trees, the houses, the figure and the
 * water. It's low, and it goes round as the hours do. By night it's the moon.
 */
import { along } from "../model/road.js";
import type { Frame } from "./land.js";
import type { Kind } from "./sprites.js";
import { NEAR, sectionBy, type Eye, type Section } from "./view.js";

/** Radians to the right of north when it sets off, and how much further round in a second. */
const [BEARING, ROUND] = [-0.42, 0.0006];
/** How much longer a shadow is than what throws it. */
const LONG = 3.3;
export type Sun = {
  /** Radians to the right of where the eye looks, and what that comes to across and ahead. */
  turned: number;
  sin: number;
  cos: number;
  /** Where on the glass it is, if that's anywhere, and how much it's in the eye: 0 behind us, 1 straight ahead. */
  x: number;
  y: number;
  ahead: number;
};
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export function sunOver(eye: Eye, night: boolean, clock: number): Sun {
  const turned = wrap(BEARING + clock * ROUND - eye.yaw);
  const near = Math.max(-1.3, Math.min(1.3, turned));
  return { turned, sin: Math.sin(turned), cos: Math.cos(turned), x: eye.cx + Math.tan(near) * eye.focal, y: eye.horizon - eye.focal * (night ? 0.27 : 0.2), ahead: Math.max(0, 1 - Math.abs(turned) / 1.15) };
}

/** Half of what each looks like against the light, from its foot up: metres to the side and up. The other half is the same. */
const outlines: Partial<Record<string, [aside: number, up: number][]>> = {
  poplar: [[0.2, 0], [0.2, 0.9], [1.6, 1.6], [1.75, 4.5], [0.9, 10], [0, 13]],
  round: [[0.25, 0], [0.25, 2.2], [3, 2.6], [4.1, 4.2], [2.6, 6.4], [0, 8]],
  pine: [[0.2, 0], [0.2, 1], [2.5, 1], [1.3, 4.4], [1.9, 4.4], [0.8, 7.8], [1.1, 7.8], [0, 11]],
  bush: [[1.7, 0], [1.5, 1.1], [0, 1.9]],
  rock: [[2.8, 0], [1.9, 1.9], [0.4, 3.2]],
  cottage: [[4, 0], [4, 3.5], [3, 6.2], [0, 6.2]],
  terrace: [[5.6, 0], [5.6, 8.6], [3.8, 10.8], [1.9, 8.8], [0, 10.8]],
  barn: [[6, 0], [6, 4.2], [5, 6.8], [0, 6.8]],
  pylon: [[3, 0], [0.5, 27], [5.6, 26.2], [0, 34]],
  lamppost: [[0.09, 0], [0.09, 7.2]],
  sign: [[0.06, 0], [0.06, 1.6], [0.7, 1.8], [0.7, 3]],
  board: [[3.5, 2.5], [3.5, 5]],
  car: [[0.9, 0], [0.9, 0.8], [0.62, 1.45]],
  van: [[0.92, 0], [0.92, 2]],
  post: [[0.3, 0], [0.3, 1.9]],
};
const outlineOf = (kind: string) => outlines[kind] ?? (kind.startsWith("limit") || kind === "charger" || kind.startsWith("chevron") ? outlines.sign : kind.startsWith("board") ? outlines.board : kind.startsWith("van") ? outlines.van : /^(front|back)-/.test(kind) ? outlines.car : undefined);

let covered = false;
/** Whether the figure was in somebody's shade when they were last drawn. */
export const shadowOver = () => covered;
const foot: Section = { at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 };
/** Everybody's shadow at once, so that where two of them fall on the same place it's no darker. */
export function shadows(frame: Frame, things: readonly { at: number; kind: Kind | string; aside: number; size: number; up: number }[]) {
  const { pen, palette, eye, sections, count, road, drive, sun } = frame;
  if (palette.night) return;
  const { sin, cos } = sun;
  covered = false;
  pen.beginPath();
  for (const { at, kind, aside, size, up } of things) {
    const outline = up === 0 && at - drive.at < 230 ? outlineOf(kind) : undefined;
    if (!outline || !sectionBy(sections, count, at, foot) || (foot.far > NEAR && !foot.seen)) continue;
    const [x, far] = [foot.aside + aside * foot.cos, foot.far - aside * foot.sin];
    const tallest = outline[outline.length - 1][1] * size * LONG;
    // All of it behind us, or so far off that nobody would miss it.
    if (Math.max(far, far - cos * tallest) < NEAR || (far > 60 && Math.abs(x) > far * 1.3 + tallest)) continue;
    const slope = along(road.slope, at);
    // The figure, seen from its foot: how far along it is, and how far to the side.
    const [rx, rf] = [-x, eye.behind - far];
    const [on, off] = [-rx * sin - rf * cos, rx * cos - rf * sin];
    if (on > 0 && on < tallest && Math.abs(off) < outline[Math.floor(outline.length / 2)][0] * size) covered = true;
    const put = (across: number, away: number, first: boolean) => {
      const [dx, df] = [cos * across - sin * away, -sin * across - cos * away];
      const to = Math.max(NEAR, far + df);
      const [px, py] = [eye.cx + (eye.focal * (x + dx)) / to, eye.horizon + (eye.focal * (eye.z - foot.z - slope * (dx * foot.sin + df * foot.cos))) / to];
      if (first) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    };
    for (let index = 0; index < outline.length; index++) put(-outline[index][0] * size, outline[index][1] * size * LONG, index === 0);
    for (let index = outline.length - 1; index >= 0; index--) put(outline[index][0] * size, outline[index][1] * size * LONG, false);
    pen.closePath();
  }
  pen.fillStyle = palette.cast;
  pen.fill();
}
