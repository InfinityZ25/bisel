/* Everything that stands up: trees, houses, walls, signs, other people, and what goes over the road. Put down from the far end to the near one. */
import { along, BAY, bayAt, LANE, sideAt, type Road } from "../model/road.js";
import type { Side } from "../model/routes.js";
import { near as inSight, postsOf } from "./bay.js";
import type { Frame } from "./land.js";
import { fade } from "./palette.js";
import { LEFT_EDGE, rightEdge } from "./lane.js";
import type { Kind } from "./sprites.js";
import { shadows } from "./sun.js";
import { sectionAt, spot, type Point, type Section } from "./view.js";

/** What goes along with the road for a while: how high it begins and ends, and whether its top is seen in the light. */
const runs = {
  hedge: { from: 0, to: 1.25, deep: 1.1, face: "leafShade", top: "leaf" },
  garden: { from: 0, to: 0.95, deep: 0.3, face: "stone", top: "stoneTop" },
  rail: { from: 0.42, to: 0.78, deep: 0, face: "rail", top: "rail" },
  kerb: { from: 0, to: 0.16, deep: 2.2, face: "concreteShade", top: "pavement" },
} as const;
type Run = keyof typeof runs;
type Thing = { at: number; kind: Kind | Run | "bridge" | "tunnel" | "mouth"; aside: number; up: number; size: number; flip: boolean; much: number };
const here: Point = { x: 0, y: 0, far: 0 };
const there: Point = { x: 0, y: 0, far: 0 };
const [low, high]: Section[] = [0, 0].map(() => ({ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }));
const pool: Thing[] = Array.from({ length: 420 }, () => ({ at: 0, kind: "round", aside: 0, up: 0, size: 1, flip: false, much: 1 }));
let used = 0;
const list: Thing[] = [];
const put = (at: number, kind: Thing["kind"], aside: number, { up = 0, size = 1, flip = false, much = 1 } = {}) => {
  if (used >= pool.length) return;
  const thing = pool[used++];
  thing.at = at; thing.kind = kind; thing.aside = aside; thing.up = up; thing.size = size; thing.flip = flip; thing.much = much;
  list.push(thing);
};

/** The same figure every time for a place, from 0 to 1. */
const chance = (place: number, salt: number) => {
  let mixed = Math.imul(place * 73856093 + salt * 19349663, 0x5bd1e995);
  mixed ^= mixed >>> 15;
  mixed = Math.imul(mixed, 0x27d4eb2d);
  return ((mixed ^ (mixed >>> 13)) >>> 0) / 4294967296;
};
/** Metres from one place where something may stand to the next. */
const PLACE = 9;
/** How often there's something there, how near the road it comes, how far from it, and what it is. */
const growing: Record<Side, { often: number; near: number; deep: number; kinds: Kind[] }> = {
  town: { often: 0.56, near: 13, deep: 15, kinds: ["cottage", "terrace", "cottage", "round", "terrace", "poplar"] },
  fields: { often: 0.36, near: 6, deep: 66, kinds: ["round", "poplar", "bush", "bush", "round", "barn", "poplar"] },
  woods: { often: 0.92, near: 6, deep: 34, kinds: ["pine", "pine", "round", "pine", "bush", "poplar"] },
  coast: { often: 0.3, near: 7, deep: 46, kinds: ["bush", "rock", "pine", "bush", "cottage", "round"] },
  pass: { often: 0.6, near: 6, deep: 40, kinds: ["rock", "pine", "pine", "rock", "bush"] },
};
const inTunnel = (road: Road, at: number, room = 0) => road.tunnels.some(([from, to]) => at > from - room && at < to + room);

/** Beside each kind of land runs something else: gardens in a town, hedges between fields, and a rail where it goes down to the water. */
function beside(road: Road, from: number, to: number) {
  for (let place = Math.floor(from / PLACE); place * PLACE < to; place++) {
    const at = place * PLACE;
    if (inTunnel(road, at, 16) || inTunnel(road, at + PLACE, 16)) continue;
    const side = sideAt(road, at);
    const junction = road.junctions.some((each) => Math.abs(each.at - at) < 34);
    const edge = LANE * along(road.lanes, at) + 0.45;
    const bay = bayAt(road, at) > 0.01 && at > road.charger.metres - BAY.in - 20;
    for (const way of [-1, 1]) {
      const verge = way > 0 ? edge : -LEFT_EDGE;
      // Whatever grows or stands there leaves gaps, a few places long.
      const gap = chance(Math.floor(place / 3), way + 40) < 0.3;
      if (side === "town") {
        if (junction) continue;
        put(at, "kerb", way * (verge + 0.5), { size: PLACE });
        if (!gap) put(at, "garden", way * (verge + 4.6), { size: PLACE });
      } else if (side === "fields" && !gap && !junction && !(bay && way > 0)) put(at, "hedge", way * (verge + 4.2), { size: PLACE });
      else if ((side === "coast" || side === "pass") && way < 0) put(at, "rail", -(verge + 1.15), { size: PLACE });
    }
  }
}

/** Finds what there is between the figure and as far as anyone can see. */
export function gather({ road, drive, palette, sections, count, alone }: Frame) {
  used = 0;
  list.length = 0;
  const [first, last] = [sections[0].at, sections[Math.max(0, count - 1)].at];
  /** Metres from the middle line to the verge on our side, wherever that has got to. */
  const verge = (at: number) => LANE * (sectionAt(sections, count, at, low)?.lanes ?? along(road.lanes, at)) + 8 * bayAt(road, at);
  beside(road, drive.at - 8, Math.min(last, drive.at + 260));
  for (let place = Math.ceil(first / PLACE); place * PLACE < Math.min(last, drive.at + 520); place++) {
    const at = place * PLACE;
    if (inTunnel(road, at, 14)) continue;
    // Past a couple of hundred metres every other one is enough: they stand in front of each other.
    if (at - drive.at > 260 && place % 2) continue;
    const side = sideAt(road, at);
    const { often, near, deep, kinds } = growing[side];
    const right = verge(at);
    for (const way of [-1, 1]) {
      const salt = way + 2;
      // The water comes up to the road on that side, and on a pass there's only air.
      if ((side === "coast" || side === "pass") && way < 0) continue;
      if (chance(place, salt) > often) continue;
      const kind = kinds[Math.floor(chance(place, salt + 5) * kinds.length)];
      const house = kind === "cottage" || kind === "terrace" || kind === "barn";
      if (house && place % 2) continue;
      const away = near + deep * chance(place, salt + 9) ** 1.7 + (house ? 5 : 0);
      put(at, kind, way > 0 ? right + away : -LANE - away, { size: 0.72 + 0.5 * chance(place, salt + 13), flip: chance(place, salt + 17) < 0.5 });
    }
    if (side === "town" && place % 4 === 0) {
      put(at, "lamppost", right + 2.4, { flip: true });
      if (palette.night) put(at - 0.1, "glow-pane", right + 0.7, { up: 4.8, much: 0.7 });
    }
    if (side !== "town" && side !== "woods" && place % 40 === 0) put(at, "pylon", 58);
    if (side === "coast" && place % 26 === 0) put(at + 140, "boat", -150 - 260 * chance(place, 71), { up: -5, size: 0.8 + chance(place, 73) * 0.7, flip: chance(place, 72) < 0.5 });
  }
  for (let post = Math.ceil((drive.at - 5) / 50) * 50; post < Math.min(last, drive.at + 330); post += 50) {
    if (inTunnel(road, post) || sideAt(road, post) === "town") continue;
    // They stand on the verge, however many lanes there are before it.
    for (const aside of [LEFT_EDGE - 1.1, verge(post) + 0.45 + 1.1]) put(post, "glow-lamp", aside, { up: 0.42, size: palette.night ? 0.75 : 0.34, much: palette.night ? 0.9 : 0 });
  }
  for (const post of road.posts) {
    if (post.at < first || post.at > Math.min(last, drive.at + 330)) continue;
    const right = verge(post.at) + 2.6;
    if (post.kind === "limit") for (const aside of [right, LEFT_EDGE - 2.2]) put(post.at, `limit-${post.limit}`, aside);
    else if (post.kind === "charger") put(post.at, "charger", right, { size: 1.15 });
    else if (post.kind === "board") put(post.at, `board-${post.way}|${post.text}`, post.way.endsWith("left") ? LEFT_EDGE - 5.4 : right + 3.4);
    else for (let step = 0; step < 4; step++) put(post.at + 24 + step * 15, post.way > 0 ? "chevron-right" : "chevron-left", post.way > 0 ? LEFT_EDGE - 2 : right - 0.6, { size: 0.72 });
  }
  if (inSight(road, drive.at)) for (const { at, aside } of postsOf(road)) put(at, "post", aside);
  if (!alone) for (const other of drive.others) {
    if (other.at < first || other.at > drive.at + 420) continue;
    const oncoming = other.way < 0;
    put(other.at, other.van ? (oncoming ? "van-front" : "van-back") : oncoming ? `front-${other.paint}` : `back-${other.paint}`, other.side);
    if (!palette.night) continue;
    const up = other.van ? 0.78 : 0.52;
    for (const aside of [-0.68, 0.68]) put(other.at - 0.2, oncoming ? "glow-head" : "glow-tail", other.side + aside, { up: up - (oncoming ? 1.3 : 0.8), size: 1, much: oncoming ? 0.95 : 0.75 });
  }
  if (palette.night && !alone) for (const other of drive.others) {
    // The road is damp enough to have them in it.
    if (other.at < drive.at - 4 || other.at > drive.at + 260) continue;
    put(other.at - 0.3, other.way < 0 ? "streak-head" : "streak-tail", other.side, { up: -3.4, much: 0.5 });
  }
  for (const at of road.bridges) if (at > first - 14 && at < drive.at + 460) put(at, "bridge", 0);
  for (const [from, to] of road.tunnels) {
    if (to < first || from > Math.min(last, drive.at + 460)) continue;
    // The walls go behind whoever is in there, and the way in goes in front of them.
    put(to, "tunnel", 0);
    if (from > drive.at) put(from, "mouth", 0);
  }
  list.sort((one, other) => other.at - one.at);
}
/** What all of that keeps the sun from. It lies on the ground, so it comes before anything that stands on it. */
export const shade = (frame: Frame) => shadows(frame, list);

/** Puts down whatever is further than the figure, or nearer. */
export function stand(frame: Frame, near: boolean) {
  const { pen, eye, sections, count, sprites, drive } = frame;
  const split = drive.at - 0.4;
  for (const thing of list) {
    // What's as long as this goes past the figure, and is behind it and in front of it at once. A kerb never hides any of it, and has the ring's light on it.
    if (thing.kind === "kerb") { if (!near) run(frame, thing, runs.kerb, -Infinity, Infinity); continue; }
    if (thing.kind in runs) { run(frame, thing, runs[thing.kind as Run], near ? -Infinity : split, near ? split : Infinity); continue; }
    if ((thing.at < split && thing.kind !== "tunnel") !== near) continue;
    if (thing.kind === "bridge") { bridge(frame, thing.at); continue; }
    if (thing.kind === "tunnel") { tunnel(frame, thing.at); continue; }
    if (thing.kind === "mouth") { mouth(frame, thing.at); continue; }
    if (!thing.much && !frame.palette.night) { marker(frame, thing); continue; }
    const section = sectionAt(sections, count, thing.at, low);
    if (!section) continue;
    spot(eye, section, thing.aside, thing.up, here);
    if (here.far < 2.4) continue;
    // Which side of it is lit goes by where it stands: the ones to either side of the sun have their backs to each other.
    const lit = frame.sun.sin * here.far - frame.sun.cos * (here.x - eye.cx) * (here.far / eye.focal) < 0;
    const sprite = sprites(thing.kind as Kind, lit !== thing.flip);
    const [wide, tall] = [(sprite.wide * thing.size * eye.focal) / here.far, (sprite.tall * thing.size * eye.focal) / here.far];
    if (tall < 0.7 || here.x + wide < -30 || here.x - wide > eye.width + 30) continue;
    // Behind a crest only the top of it shows.
    const hidden = thing.up < 0 ? 0 : Math.max(0, here.y - section.crest - 1);
    if (hidden >= tall) continue;
    const shows = 1 - hidden / tall;
    // What's far away is nearly the colour of the air.
    const air = thing.much * (here.far > 160 ? Math.max(0.12, 1 - (here.far - 160) / 420) : 1);
    if (air !== 1) pen.globalAlpha = air;
    if (thing.flip) {
      pen.save();
      pen.translate(here.x, 0);
      pen.scale(-1, 1);
      pen.drawImage(sprite.image, 0, 0, sprite.image.width, sprite.image.height * shows, -wide / 2, here.y - tall, wide, tall * shows);
      pen.restore();
    } else pen.drawImage(sprite.image, 0, 0, sprite.image.width, sprite.image.height * shows, here.x - wide / 2, here.y - tall, wide, tall * shows);
    if (air !== 1) pen.globalAlpha = 1;
  }
}

/** A post with a band of the car's colour on it. */
function marker({ pen, palette, eye, sections, count }: Frame, { at, aside }: Thing) {
  if (!sectionAt(sections, count, at, low) || !low.seen) return;
  spot(eye, low, aside, 0, here);
  const [wide, tall] = [(0.13 * eye.focal) / here.far, (0.95 * eye.focal) / here.far];
  if (tall < 1.5 || here.far < 3.8) return;
  pen.fillStyle = palette.plate;
  pen.fillRect(here.x - wide / 2, here.y - tall, wide, tall);
  pen.fillStyle = palette.lampDeep;
  pen.fillRect(here.x - wide / 2, here.y - tall * 0.84, wide, tall * 0.2);
}

/** A length of wall, hedge or rail, or what of it lies between two places: its side towards the road, and its top where it has one. */
function run(frame: Frame, { at, aside, size }: Thing, { from, to, deep, face: side, top }: (typeof runs)[Run], after: number, before: number) {
  const { pen, palette, eye, sections, count, drive } = frame;
  // From as near as the eye can see: that's a different place in every mode, and what isn't cut there is gone all at once.
  const [begin, end] = [Math.max(at, after, drive.at - eye.behind + 1), Math.min(at + size, before)];
  if (end <= begin) return;
  // Each goes a little into the next one, so that no light comes through between them.
  const [near, far] = [sectionAt(sections, count, begin, low), sectionAt(sections, count, end + 0.4, high)];
  if (!near || !far || (!near.seen && !far.seen) || near.far < 0.6) return;
  const out = aside + Math.sign(aside) * deep;
  if (deep) {
    pen.fillStyle = palette[top];
    face(frame, [[near, aside, to], [near, out, to], [far, out, to], [far, aside, to]]);
  }
  pen.fillStyle = palette[side];
  face(frame, [[near, aside, from], [near, aside, to], [far, aside, to], [far, aside, from]]);
  // The end of it, where the next one isn't there.
  if (deep > 0.2 && to > 0.5) face(frame, [[near, aside, from], [near, aside, to], [near, out, to], [near, out, from]]);
  if (side === "rail") for (const post of [0, 0.5]) {
    const stands = at + size * post;
    if (stands < begin || stands >= end || !sectionAt(sections, count, stands, near)) continue;
    face(frame, [[near, aside - 0.05, 0], [near, aside - 0.05, 0.5], [near, aside + 0.05, 0.5], [near, aside + 0.05, 0]]);
  }
}

/** A face with four corners, each to one side and at some height of one of two places on the road. */
function face({ pen, eye }: Frame, corners: [section: Section, aside: number, up: number][]) {
  pen.beginPath();
  for (const [section, aside, up] of corners) { spot(eye, section, aside, up, there); pen.lineTo(there.x, there.y); }
  pen.fill();
}

/** Another road, going over. */
function bridge(frame: Frame, at: number) {
  const { pen, palette, sections, count } = frame;
  const back = sectionAt(sections, count, at + 9, high);
  if (!back) return;
  const front = sectionAt(sections, count, at, low);
  const right = rightEdge(back) + 3.4;
  if (!front) {
    // Going under it: what's left of it is overhead.
    return;
  }
  pen.fillStyle = fadeShade(palette.shade);
  face(frame, [[front, LEFT_EDGE, 0.01], [front, right - 3, 0.01], [back, right - 3, 0.01], [back, LEFT_EDGE, 0.01]]);
  pen.fillStyle = palette.concreteShade;
  for (const aside of [LEFT_EDGE - 3.4, right]) face(frame, [[front, aside + (aside > 0 ? 0 : 1.4), 0], [front, aside + (aside > 0 ? 0 : 1.4), 6.4], [back, aside + (aside > 0 ? 0 : 1.4), 6.4], [back, aside + (aside > 0 ? 0 : 1.4), 0]]);
  pen.fillStyle = palette.concrete;
  for (const aside of [LEFT_EDGE - 3.4, right]) face(frame, [[front, aside, -1], [front, aside + 1.4, -1], [front, aside + 1.4, 6.4], [front, aside, 6.4]]);
  pen.fillStyle = palette.concreteShade;
  face(frame, [[front, -90, 6.2], [front, 90, 6.2], [back, 90, 6.2], [back, -90, 6.2]]);
  pen.fillStyle = palette.concrete;
  face(frame, [[front, -90, 6.2], [front, 90, 6.2], [front, 90, 7.5], [front, -90, 7.5]]);
  pen.fillStyle = palette.ridge;
  face(frame, [[front, -90, 7.5], [front, 90, 7.5], [front, 90, 7.62], [front, -90, 7.62]]);
  pen.fillStyle = palette.concreteShade;
  face(frame, [[front, -90, 7.62], [front, 90, 7.62], [front, 90, 8.5], [front, -90, 8.5]]);
}
const shades = new Map<string, string>();
const fadeShade = (colour: string) => {
  let faint = shades.get(colour);
  if (!faint) shades.set(colour, (faint = colour.startsWith("rgb") ? colour : `${colour.slice(0, -1)} / 0.3)`));
  return faint;
};

const [left, tall] = [LEFT_EDGE - 1.3, 5.6];
const right = (section: Section) => rightEdge(section) + 1.3;

/** Under a hill. Inside, the walls are drawn over everything but the way out. */
function tunnel(frame: Frame, at: number) {
  const { pen, palette, eye, road, drive, sections, count } = frame;
  const [from, to] = road.tunnels.find(([, end]) => end === at)!;
  const inside: Section[] = [];
  const start = sectionAt(sections, count, Math.max(sections[0].at + 0.05, from), { ...low });
  if (start) inside.push(start);
  for (let index = 0; index < count; index++) if (sections[index].at > (start?.at ?? from) && sections[index].at < to && sections[index].far > 1) inside.push(sections[index]);
  const end = sectionAt(sections, count, to, { ...high });
  if (end) inside.push(end);
  if (inside.length < 2) return;
  const wall = (side: (section: Section) => number, tone: string) => {
    pen.fillStyle = tone;
    pen.beginPath();
    for (const section of inside) { spot(eye, section, side(section), 0, there); pen.lineTo(there.x, there.y); }
    for (const section of [...inside].reverse()) { spot(eye, section, side(section), tall, there); pen.lineTo(there.x, there.y); }
    pen.fill();
  };
  if (!palette.night) {
    // From out in the sun it's a black hole with lamps in it.
    pen.fillStyle = palette.under;
    pen.beginPath();
    for (const section of inside) { spot(eye, section, left, 0, there); pen.lineTo(there.x, there.y); }
    for (const section of [...inside].reverse()) { spot(eye, section, right(section), 0, there); pen.lineTo(there.x, there.y); }
    pen.fill();
  }
  wall(() => left, palette.tunnelWall);
  wall(right, palette.tunnelShade);
  pen.fillStyle = palette.tunnelRoof;
  pen.beginPath();
  for (const section of inside) { spot(eye, section, left, tall, there); pen.lineTo(there.x, there.y); }
  for (const section of [...inside].reverse()) { spot(eye, section, right(section), tall, there); pen.lineTo(there.x, there.y); }
  pen.fill();
  const last = inside[inside.length - 1];
  if (!end) {
    // The far end isn't in sight: it goes on into the dark.
    pen.fillStyle = palette.tunnelShade;
    face(frame, [[last, left, 0], [last, left, tall], [last, right(last), tall], [last, right(last), 0]]);
  } else if (palette.noon) {
    // It's day out there, and to eyes that have got used to the dark that's only white.
    pen.fillStyle = palette.head;
    face(frame, [[last, left, 0], [last, left, tall], [last, right(last), tall], [last, right(last), 0]]);
  }
  for (let light = Math.ceil(Math.max(from + 4, drive.at - 5) / 14) * 14; light < Math.min(to - 6, drive.at + 330); light += 14) {
    if (!sectionAt(sections, count, light, low) || !sectionAt(sections, count, light + 5, high)) continue;
    pen.fillStyle = palette.head;
    pen.globalAlpha = 0.95;
    face(frame, [[low, left + 0.02, 4.1], [low, left + 0.02, 4.45], [high, left + 0.02, 4.45], [high, left + 0.02, 4.1]]);
    face(frame, [[low, right(low) - 0.02, 4.1], [low, right(low) - 0.02, 4.45], [high, right(high) - 0.02, 4.45], [high, right(high) - 0.02, 4.1]]);
    pen.globalAlpha = 1;
  }
  if (!end || !palette.noon) return;
  // It comes in along the walls and over the road, and more of it the nearer it is.
  spot(eye, last, 1.6, 2.6, there);
  const wide = Math.min(eye.width * 1.4, (eye.focal * 15) / last.far);
  const glare = pen.createRadialGradient(there.x, there.y, 0, there.x, there.y, wide);
  glare.addColorStop(0, fade(palette.head, 0.85));
  glare.addColorStop(0.3, fade(palette.head, 0.4));
  glare.addColorStop(1, fade(palette.head, 0));
  pen.fillStyle = glare;
  pen.fillRect(there.x - wide, there.y - wide, wide * 2, wide * 2);
}

/** From outside: the hill it goes into, with a hole in it. */
function mouth({ pen, palette, eye, sections, count }: Frame, from: number) {
  const mouth = sectionAt(sections, count, from, low);
  if (!mouth) return;
  const outline = (corners: [number, number][]) => {
    for (const [index, [aside, up]] of corners.entries()) { spot(eye, mouth, aside, up, there); if (index) pen.lineTo(there.x, there.y); else pen.moveTo(there.x, there.y); }
    pen.closePath();
  };
  const hill: [number, number][] = [[-130, -2], [-96, 5], [-54, 13], [-22, 19], [12, 21], [46, 16], [92, 7], [140, -2]];
  const hole: [number, number][] = [[left, -0.2], [left, tall], [right(mouth), tall], [right(mouth), -0.2]];
  pen.fillStyle = palette.hillNear;
  pen.beginPath();
  outline(hill);
  outline(hole);
  pen.fill("evenodd");
  pen.fillStyle = palette.wall;
  pen.beginPath();
  outline([[left - 1.6, -0.2], [left - 1.6, tall + 1.7], [right(mouth) + 1.6, tall + 1.7], [right(mouth) + 1.6, -0.2]]);
  outline(hole);
  pen.fill("evenodd");
}
/** Whether it's under a hill there, and how far to the next light on the wall, from 0 to 1. */
export const underLights = (road: Road, at: number) => (inTunnel(road, at) ? 1 - ((at + 3) % 14) / 14 : null);
