/*
 * Where things are on the glass. The eye rides behind the figure and a little
 * above it, turns into a bend a moment after the road does, and sees every
 * point of the road where it really is.
 */
import { spring, type Moving } from "../spring.js";
import type { Drive } from "../model/drive.js";
import { along, type Road } from "../model/road.js";

/** Metres from the figure to each cross-section of the road that's drawn: close together where they're large. Those behind the eye are only there for what throws a shadow past it. */
export const AHEAD: number[] = [-58, -46, -35, -25, -16];
for (let at = -7; at < 640; at += at < -2 ? 1 : at < 24 ? 3 : at < 80 ? 5 : at < 200 ? 10 : at < 380 ? 18 : 32) AHEAD.push(at);
export const NEAR = 0.9;

export type Eye = {
  width: number;
  height: number;
  /** Where straight ahead is on the glass. */
  cx: number;
  horizon: number;
  /** Pixels for a metre, a metre away. */
  focal: number;
  /** Metres behind the figure, and above the road. */
  behind: number;
  up: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sin: number;
  cos: number;
};
export type Section = {
  /** Metres along the road. */
  at: number;
  /** Metres away and to the right, of the middle line. */
  far: number;
  aside: number;
  /** How far the road is turned from where the eye looks. */
  sin: number;
  cos: number;
  z: number;
  lanes: number;
  /** Whether a crest hides it, and how high up the glass whatever is nearer reaches. */
  seen: boolean;
  crest: number;
};
export type Point = { x: number; y: number; far: number };

export const makeSections = (): Section[] => AHEAD.map(() => ({ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }));

/** Puts the eye where it belongs for where the car is. `yaw` and `z` are kept by whoever draws, because they follow slowly. */
export function aim(eye: Eye, road: Road, drive: Drive, yaw: number, z: number) {
  const heading = along(road.heading, drive.at);
  eye.yaw = yaw;
  eye.sin = Math.sin(yaw);
  eye.cos = Math.cos(yaw);
  const [x, y] = [along(road.x, drive.at) + Math.cos(heading) * drive.side, along(road.y, drive.at) - Math.sin(heading) * drive.side];
  eye.x = x - eye.sin * eye.behind;
  eye.y = y - eye.cos * eye.behind;
  eye.z = z + eye.up;
}

/**
 * The eye turns a moment after the road does, and rides over a hill a moment
 * after the car. With the car going twenty times as fast there's no such thing
 * as a moment, or it would be metres above the road or under it: then it's
 * simply where the car is.
 */
export function follow(pose: { yaw: Moving; z: Moving }, road: Road, drive: Pick<Drive, "at" | "speed">, seconds: number, quick: boolean) {
  if (quick) {
    Object.assign(pose.yaw, { at: along(road.heading, drive.at), speed: 0 });
    Object.assign(pose.z, { at: along(road.z, drive.at), speed: 0 });
    return;
  }
  spring(pose.yaw, along(road.heading, drive.at + 3 + drive.speed * 0.32), seconds, Math.max(0.22, 1.5 - drive.speed * 0.05));
  spring(pose.z, along(road.z, drive.at + drive.speed * 0.12), seconds, 0.5);
}

/** Where the road is, from here. Returns how many of the sections make sense: past a tight corner the rest are behind the trees. */
export function survey(sections: Section[], eye: Eye, road: Road, from: number): number {
  let crest = Infinity;
  let count = 0;
  for (let index = 0; index < sections.length; index++) {
    const section = sections[index];
    const at = from + AHEAD[index];
    // Before the beginning and past the end it goes straight on.
    const inside = Math.min(road.long, Math.max(0, at));
    const heading = along(road.heading, inside);
    const over = at - inside;
    const [dx, dy] = [along(road.x, inside) + Math.sin(heading) * over - eye.x, along(road.y, inside) + Math.cos(heading) * over - eye.y];
    section.at = at;
    section.far = dx * eye.sin + dy * eye.cos;
    section.aside = dx * eye.cos - dy * eye.sin;
    section.sin = Math.sin(heading - eye.yaw);
    section.cos = Math.cos(heading - eye.yaw);
    section.z = along(road.z, inside);
    section.lanes = along(road.lanes, inside);
    if (section.cos < 0.05 && at > from + 20) break;
    count = index + 1;
    if (section.far < NEAR) {
      section.seen = false;
      section.crest = eye.height * 2;
      continue;
    }
    const y = eye.horizon + (eye.focal * (eye.z - section.z)) / section.far;
    section.seen = y < crest + 0.6;
    crest = Math.min(crest, y);
    section.crest = crest;
  }
  return count;
}

/** A spot beside the road: metres to the right of its middle line, and above it. */
export function spot(eye: Eye, section: Section, aside: number, up = 0, into: Point = { x: 0, y: 0, far: 0 }): Point {
  const far = Math.max(NEAR, section.far - aside * section.sin);
  into.far = far;
  into.x = eye.cx + (eye.focal * (section.aside + aside * section.cos)) / far;
  into.y = eye.horizon + (eye.focal * (eye.z - section.z - up)) / far;
  return into;
}
/** A spot on the ground round the figure: metres to the right of the eye's own line, and away from it. */
export function ground(eye: Eye, z: number, aside: number, far: number, into: Point = { x: 0, y: 0, far: 0 }): Point {
  into.far = Math.max(NEAR, far);
  into.x = eye.cx + (eye.focal * aside) / into.far;
  into.y = eye.horizon + (eye.focal * (eye.z - z)) / into.far;
  return into;
}
/** The section at a place on the road, worked out between two that are drawn. null when it isn't in sight. */
export function sectionAt(sections: Section[], count: number, at: number, into: Section): Section | null {
  return sectionBy(sections, count, at, into) && into.far > 0.1 ? into : null;
}
/** The same for a place behind the eye as well. */
export function sectionBy(sections: Section[], count: number, at: number, into: Section): Section | null {
  if (count < 2 || at < sections[0].at || at > sections[count - 1].at) return null;
  let low = 0;
  let high = count - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (sections[middle].at <= at) low = middle;
    else high = middle;
  }
  const [one, other] = [sections[low], sections[high]];
  const share = (at - one.at) / (other.at - one.at || 1);
  const mix = (from: number, to: number) => from + (to - from) * share;
  into.at = at;
  into.far = mix(one.far, other.far);
  into.aside = mix(one.aside, other.aside);
  into.sin = mix(one.sin, other.sin);
  into.cos = mix(one.cos, other.cos);
  into.z = mix(one.z, other.z);
  into.lanes = mix(one.lanes, other.lanes);
  into.seen = one.seen || other.seen;
  into.crest = one.crest;
  return into;
}
