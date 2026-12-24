/* The road itself: tarmac, lines, the light the lamps throw on it, and the band of light along the way the car means to go. */
import { ahead, lineAt } from "../model/drive.js";
import { bayAt, LANE } from "../model/road.js";
import type { Frame } from "./land.js";
import { fade } from "./palette.js";
import { ground, sectionAt, spot, type Point, type Section } from "./view.js";

const here: Point = { x: 0, y: 0, far: 0 };
const [low, high]: Section[] = [0, 0].map(() => ({ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }));
export const rightEdge = (section: Section) => LANE * section.lanes + 0.45;
export const LEFT_EDGE = -LANE - 0.45;
/** At the charger the road is as much wider as a lane of its own needs. */
export const BAY_WIDE = 8;

/** A strip between two lines along the road, in as many pieces as the crests leave of it. Each begins afresh: without that a line as thin as a hair runs from the first one to every other. */
function strip({ pen, eye, sections, count }: Frame, left: (section: Section) => number, right: (section: Section) => number, where: (section: Section) => boolean = () => true) {
  pen.beginPath();
  const there = (index: number) => index < count && sections[index].seen && where(sections[index]);
  for (let from = 0; from < count; from++) {
    if (!there(from)) continue;
    let to = from;
    while (there(to + 1)) to++;
    // It carries on under whatever is just nearer, so no gap shows at a crest.
    const first = Math.max(0, from - 1);
    for (let index = first; index <= to; index++) { spot(eye, sections[index], left(sections[index]), 0, here); if (index === first) pen.moveTo(here.x, here.y); else pen.lineTo(here.x, here.y); }
    for (let index = to; index >= first; index--) { spot(eye, sections[index], right(sections[index]), 0, here); pen.lineTo(here.x, here.y); }
    pen.closePath();
    from = to;
  }
  pen.fill();
}
/** A piece of the road, across it and along it. */
function slab({ pen, eye, sections, count }: Frame, from: number, to: number, left: number, right: number) {
  if (!sectionAt(sections, count, from, low) || !low.seen || !sectionAt(sections, count, to, high)) return;
  pen.beginPath();
  for (const [section, aside] of [[low, left], [low, right], [high, right], [high, left]] as const) { spot(eye, section, aside, 0, here); pen.lineTo(here.x, here.y); }
  pen.fill();
}

export function tarmac(frame: Frame) {
  const { pen, palette, eye, road, drive, sections, count } = frame;
  const { horizon, height, focal } = eye;
  // Where one road leaves another, the old one goes on without us.
  for (const junction of road.junctions) {
    if (Math.abs(junction.at - drive.at) > 400 || !sectionAt(sections, count, junction.at - 34, low)) continue;
    const [sin, cos] = [low.sin, low.cos];
    pen.fillStyle = palette.roadFar;
    pen.beginPath();
    for (const [along_, aside] of [[0, -4], [120, -4], [120, 4], [0, 4]]) {
      const far = low.far + along_ * cos - aside * sin;
      const x = low.aside + along_ * sin + aside * cos;
      ground(eye, low.z, x, far, here);
      pen.lineTo(here.x, here.y);
    }
    pen.fill();
  }
  const outer = (section: Section) => rightEdge(section) + BAY_WIDE * bayAt(road, section.at);
  pen.fillStyle = palette.gravel;
  strip(frame, () => LEFT_EDGE - 0.9, (section) => outer(section) + 0.9);
  const worn = pen.createLinearGradient(0, horizon, 0, height);
  worn.addColorStop(0, palette.roadFar);
  worn.addColorStop(0.75, palette.roadNear);
  pen.fillStyle = worn;
  strip(frame, () => LEFT_EDGE, outer);
  if (!palette.night && frame.sun.ahead > 0.02) {
    // Against the sun the road shines, as it does for anyone driving into one.
    const { x, ahead } = frame.sun;
    const reach = height - horizon;
    const shine = pen.createRadialGradient(x, horizon, 0, x, horizon, reach);
    shine.addColorStop(0, fade(palette.sun, 0.95 * ahead));
    shine.addColorStop(0.3, fade(palette.sun, 0.42 * ahead));
    shine.addColorStop(1, fade(palette.sun, 0));
    pen.fillStyle = shine;
    strip(frame, () => LEFT_EDGE, outer);
  }

  // Seams across it, which is most of what says how fast this is.
  pen.fillStyle = palette.seam;
  for (let seam = Math.ceil((drive.at - 5) / 11) * 11; seam < drive.at + 110; seam += 11) {
    if (!sectionAt(sections, count, seam, low)) continue;
    pen.globalAlpha = 0.42 * (1 - (seam - drive.at) / 118);
    slab(frame, seam, seam + 0.32, LEFT_EDGE, outer(low));
  }
  pen.globalAlpha = 1;

  if (palette.night) headlights(frame);

  const paint = pen.createLinearGradient(0, horizon, 0, height * 0.9);
  paint.addColorStop(0, fade(palette.line, palette.night ? 0.12 : 0.5));
  paint.addColorStop(palette.night ? 0.16 : 0.1, fade(palette.line, palette.night ? 0.62 : 0.9));
  paint.addColorStop(1, fade(palette.line, palette.night ? 0.88 : 1));
  pen.fillStyle = paint;
  strip(frame, () => LEFT_EDGE + 0.32, () => LEFT_EDGE + 0.5);
  strip(frame, (section) => outer(section) - 0.5, (section) => outer(section) - 0.32);
  // Where the lane to the charger leaves, the edge goes with it and the line that's left has gaps.
  for (let dash = Math.ceil((drive.at - 8) / 6) * 6; dash < drive.at + 180; dash += 6) {
    if (bayAt(road, dash) > 0.04 && sectionAt(sections, count, dash, low)) slab(frame, dash, dash + 3, rightEdge(low) - 0.5, rightEdge(low) - 0.32);
  }
  for (let dash = Math.ceil((drive.at - 8) / 12) * 12; dash < drive.at + focal * 0.36; dash += 12) {
    if (!sectionAt(sections, count, dash, low)) continue;
    const wide = low.lanes > 1.5;
    if (wide) slab(frame, dash, dash + 4, LANE - 0.08, LANE + 0.08);
    else slab(frame, dash, dash + 4, -0.08, 0.08);
  }
  // With two lanes to a side nobody crosses the middle: two lines, and no gaps.
  const broad = (section: Section) => section.lanes > 1.5;
  if (sections.some((section, index) => index < count && broad(section))) {
    strip(frame, () => -0.24, () => -0.1, broad);
    strip(frame, () => 0.1, () => 0.24, broad);
  }
}

/** Two pools that run into each other, softer the further they reach. */
function headlights({ pen, palette, eye, drive, sections, count }: Frame) {
  for (const [far, across, deep, much] of [[15, 6.2, 11.5, 0.26], [36, 8.5, 26, 0.2]]) {
    if (!sectionAt(sections, count, drive.at + far, low) || !low.seen) continue;
    const middle = spot(eye, low, drive.side);
    const [x, y] = [middle.x, middle.y];
    const wide = (eye.focal * across) / low.far;
    const tall = Math.max(6, eye.focal * (eye.z - low.z) * (1 / Math.max(3, low.far - deep) - 1 / low.far) * 0.8);
    pen.save();
    pen.translate(x, y + tall * 0.18);
    pen.scale(1, tall / wide);
    const pool = pen.createRadialGradient(0, 0, 0, 0, 0, wide);
    pool.addColorStop(0, fade(palette.head, much));
    pool.addColorStop(0.45, fade(palette.head, much * 0.5));
    pool.addColorStop(1, fade(palette.head, 0));
    pen.fillStyle = pool;
    pen.fillRect(-wide, -wide, wide * 2, wide * 2);
    pen.restore();
  }
}

/** Where it's going to go, as light on the road: there while it drives itself, and as strong as `much`. */
export function intent(frame: Frame, much: number) {
  if (much < 0.01) return;
  const { pen, palette, eye, road, drive, sections, count } = frame;
  const { focal, horizon } = eye;
  const reach = Math.min(170, 34 + drive.speed * 4.2, drive.stop - drive.at + 5);
  /** Metres either side of where it's going, for the part of it that's drawn. */
  const line = (way: 1 | -1, off: number) => {
    for (let index = way > 0 ? 0 : count - 1; index >= 0 && index < count; index += way) {
      const section = sections[index];
      const away = section.at - drive.at;
      if (away < 3 || away > reach || !section.seen) continue;
      // From where it is over to the lane it wants, at the pace it's going.
      const share = Math.min(1, away / (12 + drive.speed * 2.4));
      const eased = share * share * (3 - 2 * share);
      spot(eye, section, drive.side + (lineAt(drive, road, section.at, section.lanes) - drive.side) * eased + off, 0, here);
      pen.lineTo(here.x, here.y);
    }
  };
  const near = horizon + (focal * eye.up) / (eye.behind + 2);
  const far = horizon + (focal * eye.up) / (eye.behind + reach);
  const run = (strong: number) => {
    const light = pen.createLinearGradient(0, near, 0, far);
    light.addColorStop(0, fade(palette.lampDeep, 0));
    light.addColorStop(0.22, fade(palette.lampDeep, strong * much));
    light.addColorStop(0.75, fade(palette.lampDeep, strong * 0.6 * much));
    light.addColorStop(1, fade(palette.lampDeep, 0));
    return light;
  };
  // Two rails, and between them only a breath of it.
  for (const [left, right, strong] of [[-1, 1, palette.night ? 0.24 : 0.26], [-1.06, -0.92, 0.95], [0.92, 1.06, 0.95]]) {
    pen.fillStyle = run(strong);
    pen.beginPath();
    line(1, left);
    line(-1, right);
    pen.fill();
  }
}

/**
 * What keeps the foot from getting what it asks for: the road between us and
 * whoever that is, in the colour of a warning, with a bar behind their bumper.
 */
export function heldBack(frame: Frame, much: number) {
  const { pen, palette, eye, drive, sections, count } = frame;
  const other = much > 0.01 ? ahead(drive) : null;
  if (!other || !sectionAt(sections, count, other.at - 3.4, high) || !high.seen) return;
  const near = eye.horizon + (eye.focal * eye.up) / (eye.behind + 3);
  const run = pen.createLinearGradient(0, near, 0, spot(eye, high, other.side, 0, here).y);
  run.addColorStop(0, fade(palette.warn, 0));
  run.addColorStop(1, fade(palette.warn, 0.62 * much));
  pen.fillStyle = run;
  pen.beginPath();
  const edge = (way: 1 | -1) => {
    for (let index = way > 0 ? 0 : count - 1; index >= 0 && index < count; index += way) {
      const section = sections[index];
      const share = (section.at - drive.at - 3) / (other.at - 3.4 - drive.at - 3);
      if (share < 0 || share > 1 || !section.seen) continue;
      spot(eye, section, drive.side + (other.side - drive.side) * share + way * -0.95, 0, here);
      pen.lineTo(here.x, here.y);
    }
  };
  const end = (off: number) => { spot(eye, high, other.side + off, 0, here); pen.lineTo(here.x, here.y); };
  edge(1);
  end(-0.95);
  end(0.95);
  edge(-1);
  pen.fill();
  pen.fillStyle = fade(palette.warn, much);
  slab(frame, other.at - 3.4, other.at - 2.9, other.side - 1.05, other.side + 1.05);
}
