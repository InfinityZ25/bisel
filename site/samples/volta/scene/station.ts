/*
 * The place it charges at: a lane of its own beside the road, a long flat roof
 * over it with the car's own colour running along, and a row of posts. The one
 * that's ours stands to the left, where it can be seen from the wheel, and its
 * cable comes over to the ring.
 */
import { bayAt, baySide, type Road } from "../model/road.js";
import { POST, ROOF, near } from "./bay.js";
import type { Frame } from "./land.js";
import { fade } from "./palette.js";
import { sectionAt, spot, type Point, type Section } from "./view.js";

/** Where the lamps in the roof are, along it. */
const LAMPS = [-12, -4.5, 3, 10.5];
const [low, high, one]: Section[] = [0, 0, 0].map(() => ({ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }));
const here: Point = { x: 0, y: 0, far: 0 };

/** What falls over the face from a lamp overhead: where down it, and how bright. */
export function overhead(road: Road, at: number): { at: number; much: number } | null {
  const past = at - road.charger.metres;
  if (past < ROOF.from - 6 || past > ROOF.to + 2 || bayAt(road, at) < 0.6) return null;
  let nearest = Infinity;
  for (const lamp of LAMPS) if (Math.abs(lamp - past) < Math.abs(nearest)) nearest = lamp - past;
  // Ahead it's low in the face, and it climbs out over the top as it goes over.
  return { at: Math.max(0, Math.min(1, nearest / 7 + 0.12)), much: 0.85 * Math.max(0, 1 - Math.abs(nearest) / 8) };
}

export function roof(frame: Frame) {
  const { pen, palette, eye, road, drive, sections, count } = frame;
  const { metres } = road.charger;
  if (!near(road, drive.at)) return;
  const middle = baySide(road);
  // As much of it as is in front of the eye.
  const begin = Math.max(metres + ROOF.from, drive.at - eye.behind + 1.1);
  if (begin > metres + ROOF.to || !sectionAt(sections, count, begin, low) || !sectionAt(sections, count, metres + ROOF.to, high)) return;
  const fresh = begin === metres + ROOF.from;
  const face = (corners: [section: Section, aside: number, up: number][]) => {
    pen.beginPath();
    for (const [section, aside, up] of corners) { spot(eye, section, middle + aside, up, here); pen.lineTo(here.x, here.y); }
    pen.fill();
  };
  // Flat, whatever the road does under it.
  const level = low.z;
  const lift = high.z - level;
  const far = (up: number) => up - lift;
  const { left, right, up, thick } = ROOF;
  // What holds it up, on the side away from the road.
  pen.fillStyle = palette.concreteShade;
  for (const at of [ROOF.to - 2, -1, ROOF.from + 2]) {
    if (!sectionAt(sections, count, metres + at, one) || one.far < 1) continue;
    face([[one, right - 1, 0], [one, right - 1, up + level - one.z], [one, right - 0.55, up + level - one.z], [one, right - 0.55, 0]]);
  }
  pen.fillStyle = palette.night ? palette.roof : palette.wallShade;
  face([[low, left, up], [low, right, up], [high, right, far(up)], [high, left, far(up)]]);
  // Its near edge, and the one along the road, which is all of it that's seen from further off.
  pen.fillStyle = palette.concrete;
  face([[low, left, up], [low, left, up + thick], [high, left, far(up + thick)], [high, left, far(up)]]);
  if (fresh) {
    pen.fillStyle = palette.wall;
    face([[low, left, up], [low, right, up], [low, right, up + thick], [low, left, up + thick]]);
  }
  // One line of the car's own colour all the way along, and white ones across where people stand.
  pen.fillStyle = palette.night ? palette.lamp : palette.lampDeep;
  face([[low, left - 0.01, up + 0.17], [low, left - 0.01, up + 0.33], [high, left - 0.01, far(up + 0.33)], [high, left - 0.01, far(up + 0.17)]]);
  if (fresh) face([[low, left, up + 0.17], [low, right, up + 0.17], [low, right, up + 0.33], [low, left, up + 0.33]]);
  pen.fillStyle = palette.head;
  for (const lamp of LAMPS) {
    if (!sectionAt(sections, count, metres + lamp, one) || one.far < 1.2) continue;
    const back = { ...one };
    if (!sectionAt(sections, count, metres + lamp + 0.7, one)) continue;
    face([[back, left + 1.3, up + level - back.z - 0.02], [back, right - 1.3, up + level - back.z - 0.02], [one, right - 1.3, up + level - one.z - 0.02], [one, left + 1.3, up + level - one.z - 0.02]]);
  }
}

/** On the ground: its shade by day, and what its lamps do by night. */
export function floor(frame: Frame) {
  const { pen, palette, eye, road, drive, sections, count } = frame;
  if (!near(road, drive.at) || !sectionAt(sections, count, road.charger.metres - 1, one) || !one.seen && one.far > 1) return;
  const middle = baySide(road);
  if (palette.night) {
    const { x, y, far } = spot(eye, one, middle, 0, here);
    const [wide, tall] = [(eye.focal * 9) / far, Math.max(5, eye.focal * (eye.z - one.z) * (1 / Math.max(2.2, far - 13) - 1 / far) * 0.9)];
    pen.save();
    pen.translate(x, y);
    pen.scale(1, tall / wide);
    const pool = pen.createRadialGradient(0, 0, 0, 0, 0, wide);
    pool.addColorStop(0, fade(palette.head, 0.3));
    pool.addColorStop(0.5, fade(palette.head, 0.13));
    pool.addColorStop(1, fade(palette.head, 0));
    pen.fillStyle = pool;
    pen.fillRect(-wide, -wide, wide * 2, wide * 2);
    pen.restore();
    return;
  }
  const [begin, end] = [Math.max(road.charger.metres + ROOF.from, drive.at - eye.behind + 1), road.charger.metres + ROOF.to];
  if (begin > end || !sectionAt(sections, count, begin, low) || !sectionAt(sections, count, end, high)) return;
  pen.fillStyle = palette.cast;
  pen.beginPath();
  for (const [section, aside] of [[low, ROOF.left], [low, ROOF.right], [high, ROOF.right], [high, ROOF.left]] as const) { spot(eye, section, middle + aside, 0, here); pen.lineTo(here.x, here.y); }
  pen.fill();
}

const socket: Point = { x: 0, y: 0, far: 0 };
/**
 * From its holster on the post to the ring. `much` is how far over it is, and
 * `run` how far the light in it has got, or null with nothing going through.
 */
export function cable(frame: Frame, foot: { x: number; y: number; across: number }, much: number, run: number | null) {
  const { pen, palette, eye, road, sections, count } = frame;
  if (much < 0.004 || !sectionAt(sections, count, road.charger.metres + POST.ahead, one)) return;
  const { x, y, far } = spot(eye, one, baySide(road) + POST.left + 0.34, POST.socket, socket);
  const metre = eye.focal / far;
  // It swings out over the road and comes down on the ring.
  const rest = { x: x + metre * 0.12, y: y + metre * 0.75 };
  const to = { x: rest.x + (foot.x - foot.across - rest.x) * much, y: rest.y + (foot.y - rest.y) * much - Math.sin(Math.PI * Math.min(1, much)) * metre * 1.3 };
  const sag = Math.max(y, to.y) + metre * (0.75 - 0.25 * much);
  const [a, b] = [{ x: x + (to.x - x) * 0.22, y: sag }, { x: x + (to.x - x) * 0.72, y: sag }];
  const trace = () => { pen.beginPath(); pen.moveTo(x, y); pen.bezierCurveTo(a.x, a.y, b.x, b.y, to.x, to.y); };
  pen.lineCap = "round";
  trace();
  pen.strokeStyle = palette.night ? palette.concreteShade : palette.onPlate;
  pen.lineWidth = Math.max(3, metre * 0.09);
  pen.stroke();
  trace();
  pen.strokeStyle = fade(palette.night ? palette.lamp : palette.lampDeep, 0.35 + 0.6 * Math.max(0, much * 4 - 3));
  pen.lineWidth = Math.max(1.4, metre * 0.034);
  pen.stroke();
  // The plug.
  pen.fillStyle = palette.head;
  pen.beginPath();
  pen.arc(to.x, to.y, Math.max(3, metre * 0.09), 0, 7);
  pen.fill();
  if (run === null) return;
  // Drops of light, one behind the other, from the post to the car.
  for (let drop = 0; drop < 5; drop++) {
    const t = (run + drop / 5) % 1;
    const u = 1 - t;
    const [w0, w1, w2, w3] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
    pen.globalAlpha = Math.min(1, t * 6, u * 6);
    pen.beginPath();
    pen.arc(x * w0 + a.x * w1 + b.x * w2 + to.x * w3, y * w0 + a.y * w1 + b.y * w2 + to.y * w3, Math.max(2.4, metre * 0.062), 0, 7);
    pen.fill();
  }
  pen.globalAlpha = 1;
}
