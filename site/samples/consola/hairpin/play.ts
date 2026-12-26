/*
 * A race being driven: what time it is in it, where it's seen from, and all that
 * comes off a car that nobody has to steer, like smoke and light. It draws while
 * something moves, and stands still when nothing does.
 */
import { feelOf, getFeel } from "bisel";

import { through } from "../../volta/body/matrix.js";
import { LAMPS, WHEELS } from "./car.js";
import { flying, focalOf, overlook, type Eye } from "./eye.js";
import type { Feet } from "./feet.js";
import { REACH } from "./land.js";
import { alone, follow, pen, type Path } from "./lap.js";
import { byItself, eased, kindly, LAPS, line, order, step, TICK, willEnd, type Car, type Hand, type Race } from "./race.js";
import { along, lay, placeAt, turned, type Plan, type Road } from "./road.js";
import { FULL, makeScene, type Glow, type Seen } from "./scene.js";
import { makeMotor, type Motor } from "./sound.js";
import type { Rgb, Tones } from "./tones.js";

export type View = "behind" | "above";
/** Somebody on the road: the colour of their car and of their helmet, by its place among those that were read, and how they drive. The one without a hand is whoever's playing. */
export type Driver = { id: string; name: string; coat: number; hand?: Hand };
/** What to draw in: how large it is and how fine, how much of its foot is behind the machine, and where the model has room, all from its upper left corner. With nothing said of that it stays where it was. */
export type Frame = { width: number; height: number; sharp: number; foot: number; stand?: { left: number; top: number; right: number; bottom: number } };
export type Result = { id: string; name: string; time: number; best: number };
/** How it is in this picture. It's one and the same each time, and only good until the next. */
export type Now = {
  time: number; speed: number; charge: number;
  feet: Feet;
  /** Where everybody is, in metres from the middle of the land. */
  dots: { x: number; z: number }[];
  /** Where in the picture somebody's name goes, and how plainly it can be read. */
  tags: { x: number; y: number; clear: number; away: number }[];
  /** They're going round it the other way. */
  wrong: boolean;
};
export type Tellings = {
  onReady: () => void;
  /** Three, two, one, and 0 when it begins. */
  onCount: (left: number) => void;
  onPlace: (place: number, lap: number) => void;
  onPicture: (now: Now) => void;
  /** A lap of theirs, and how it went if it's worth keeping. */
  onLap: (time: number, path: Path) => void;
  onEnd: (results: Result[], slips: number) => void;
  /** Something hard, from 0 to 1, and from which side. */
  onHit: (what: "wall" | "bump", hard: number, side: number) => void;
  /** One of those went by, or was gone by. */
  onPass: (gained: boolean) => void;
};
export type Playing = NonNullable<ReturnType<typeof makePlaying>>;

const { abs, atan, atan2, cos, exp, hypot, max, min, sign, sin, random, PI } = Math;
const between = (value: number, low: number, high: number) => min(high, max(low, value));
const smooth = (from: number, to: number, value: number) => {
  const t = between((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Towards something, so much of what's left of the way in every second. */
const near = (from: number, to: number, quick: number, dt: number) => from + (to - from) * (1 - exp(-dt * quick));

/** How long it flies down to the road, and how long it's seen there before it's counted. */
const FLIGHT = 2.5;
/** How much larger the cars are for whoever looks from above. */
const GROWN = 1.9;
/** How many marks of tyres there can be, and how many puffs and sparks. */
const [MARKS, BITS] = [260, 120];
const OVER = 7;

/** Something that comes off a car and goes its own way: a puff, or a spark. */
type Bit = { kind: "smoke" | "dust" | "spark"; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; lasts: number; size: number };
/** What's seen of a car and doesn't matter to where it is. */
type Skin = { rolled: number; dive: number; sway: number; braking: number; pushing: number; pull: number; before: number; smoked: number; last: ({ x: number; y: number; z: number } | null)[] };
const bare = (): Skin => ({ rolled: 0, dive: 0, sway: 0, braking: 0, pushing: 0, pull: 0, before: 0, smoked: 0, last: [null, null] });

export function makePlaying(canvas: HTMLCanvasElement, calm: () => boolean, hands: () => Feet, tellings: Tellings) {
  const made = makeScene(canvas);
  if (!made) return null;
  let scene = made;
  let stand = { left: 0, top: 0, right: 1, bottom: 1 };
  let [road, tones, frame] = [null as Road | null, null as Tones | null, null as Frame | null];
  let mode: "model" | "race" | "held" | "over" = "model";
  let race: Race | null = null;
  let drivers: Driver[] = [];
  let me = 0;
  let view: View = "behind";
  let motor: Motor | null = null;

  let [asked, before, ready] = [0, 0, false];
  /** How far the model is turned, how far it still has to go, and how fast whoever let go of it had it going. */
  let [round, rounds, spun] = [1.12, 0, 0];
  let holding = false;
  /** From the model down to the road, and from behind it to above it, both from 0 to 1. */
  let [flown, risen] = [0, 0];
  /** Until it's let go, in seconds, and what was last said of that. */
  let [waits, counted] = [0, -1];
  let [left, time, since] = [0, 0, 0];
  /** Everybody as they were one step ago, for what's between two of them. */
  let was: { x: number; y: number; z: number; heading: number }[] = [];
  let skins: Skin[] = [];
  let [marks, bits] = [[] as Glow[], [] as Bit[]];
  let marked = 0;
  let [yaw, high, shake, wide] = [0, 0, 0, 0];
  let [said, placed] = ["", 0];
  let [wrong, stuck] = [0, 0];
  const written = pen();
  let ghost: { path: Path; name: string; coat: number } | null = null;
  let ghosted: ReturnType<typeof follow> = null;
  let began: number | null = null;
  let feet: Feet = { steer: 0, go: 0, brake: 0, push: false };
  const now: Now = { time: 0, speed: 0, charge: 0, feet, dots: [], tags: [], wrong: false };

  /** The slab from the side, in the part of the picture that's free. */
  const model = (): Eye => {
    const { width, height } = frame!;
    const corners = Array.from({ length: 16 }, (_, index) => {
      const angle = (index / 16) * PI * 2;
      const far = REACH * min(1.285, 1 / max(abs(cos(angle)), abs(sin(angle))));
      return [[cos(angle) * far, 12, sin(angle) * far], [cos(angle) * far, -16, sin(angle) * far]] as [number, number, number][];
    }).flat();
    return overlook(corners, round + rounds, 0.72, focalOf(24), width / height, { left: (stand.left / width) * 2 - 1, right: (stand.right / width) * 2 - 1, top: 1 - (stand.top / height) * 2, bottom: 1 - (stand.bottom / height) * 2 });
  };
  /** How it's seen from in there. A picture that's higher than it's wide has to stand further back for the same road. */
  const lookOut = (car: Seen, speed: number, pushing: number): Eye => {
    const { width, height, foot } = frame!;
    const aspect = width / height;
    const quick = speed / 72;
    const sy = foot / height;
    const narrow = smooth(1.2, 0.6, width / (height - foot));
    const behind = (): Eye => {
      const [back, up] = [8 + 1.1 * quick + 0.8 * narrow, 3 + 0.9 * narrow];
      const [c, s] = [cos(yaw), sin(yaw)];
      const rough = shake * shake * feelOf("shake");
      const [jx, jy] = [(random() - 0.5) * rough, (random() - 0.5) * rough];
      const focal = min((focalOf(57 + 10 * quick + 5 * pushing) * (height - foot)) / height, aspect / 0.62);
      // At the end there's a card beside it, where there's the width for both.
      const sx = mode === "over" ? 0.2 * smooth(0, 1.6, since) * (1 - narrow) : 0;
      return { x: car.x - c * back - s * jx, y: high + up + jy, z: car.z - s * back + c * jx, tx: car.x + c * 8, ty: high + 0.75 + sin(car.pitch) * 8 + jy, tz: car.z + s * 8, focal, roll: wide * -0.045 * quick, sx, sy };
    };
    const above = (): Eye => {
      const up = 1.02;
      const far = 215;
      return { x: car.x, y: car.y + sin(up) * far, z: car.z + cos(up) * far, tx: car.x, ty: car.y, tz: car.z, focal: min(focalOf(26), aspect / 0.17), roll: 0, sx: 0, sy };
    };
    return risen <= 0 ? behind() : risen >= 1 ? above() : flying(behind(), above(), smooth(0, 1, risen));
  };

  const seen = (car: Car, index: number, share: number): Seen => {
    const [one, skin] = [was[index] ?? car, skins[index]];
    const heading = one.heading + turned(car.heading - one.heading) * share;
    const [at, on] = [car.near * road!.step, cos(turned(car.heading - road!.heading[car.near]))];
    const off = sin(turned(car.heading - road!.heading[car.near]));
    const [slope, bank] = [along(road!, road!.slope, at), abs(car.side) > road!.half + 1 ? 0 : along(road!, road!.bank, at)];
    return {
      x: one.x + (car.x - one.x) * share, y: one.y + (car.y - one.y) * share, z: one.z + (car.z - one.z) * share, heading,
      pitch: atan(slope * on + bank * off), roll: atan(slope * off - bank * on), dive: skin.dive, sway: skin.sway, steer: car.steer, rolled: skin.rolled,
      coat: coatOf(drivers[index].coat), helmet: coatOf(drivers[index].coat + 1), braking: skin.braking, pushing: skin.pushing, clear: 1,
    };
  };
  const coatOf = (index: number): Rgb => tones!.coats[index % tones!.coats.length];

  /** What a car leaves behind it, and what it throws up. */
  const shed = (seen: Seen, car: Car, skin: Skin, dt: number) => {
    const [c, s] = [cos(seen.heading), sin(seen.heading)];
    const away = hypot(seen.x - race!.cars[me].x, seen.z - race!.cars[me].z);
    if (away > 130) return;
    const locks = car.braking && skin.braking > 0.85 && car.speed > 20 && car.speed < 52;
    const lets = !car.off && car.speed > 8 && (car.slide > 0.32 || locks);
    WHEELS.slice(0, 2).forEach(({ x, z }, index) => {
      const place = { x: seen.x + c * x - s * z, y: seen.y + 0.02, z: seen.z + s * x + c * z };
      const last = skin.last[index];
      if (!lets) return void (skin.last[index] = null);
      if (last && hypot(place.x - last.x, place.z - last.z) < 0.9) return;
      if (last) {
        const dark = min(0.5, locks ? 0.16 : car.slide * 0.62);
        marks[marked++ % MARKS] = [last.x, last.y, last.z, 0.2, place.x, place.y, place.z, 0.2, 0, 0, 0, dark, seen.y, 5];
      }
      skin.last[index] = place;
    });
    skin.smoked += dt;
    const puffs = (car.slide > 0.4 && car.speed > 12) || (car.off && car.speed > 6);
    if (puffs && skin.smoked > 0.045 && bits.length < BITS) {
      skin.smoked = 0;
      const side = random() < 0.5 ? -0.8 : 0.8;
      bits.push({ kind: car.off ? "dust" : "smoke", x: seen.x - c * 1.9 - s * side, y: seen.y + 0.25, z: seen.z - s * 1.9 + c * side, vx: car.vx * 0.3 + (random() - 0.5) * 2, vy: 0.7 + random(), vz: car.vz * 0.3 + (random() - 0.5) * 2, age: 0, lasts: 0.7 + random() * 0.5, size: 0.5 });
    }
    // Flat out, its floor touches the road now and then.
    if (car.pushing && car.speed > 45 && feelOf("sparks") && random() < dt * 34 && bits.length < BITS) sparks(seen.x - c * 2.2, seen.y + 0.08, seen.z - s * 2.2, car.vx * 0.55, car.vz * 0.55, 3, 2.2);
  };
  const sparks = (x: number, y: number, z: number, vx: number, vz: number, many: number, wild: number) => {
    if (!feelOf("sparks")) return;
    for (let index = 0; index < many && bits.length < BITS; index++) bits.push({ kind: "spark", x, y, z, vx: vx + (random() - 0.5) * wild * 3, vy: random() * wild * 1.6, vz: vz + (random() - 0.5) * wild * 3, age: 0, lasts: 0.22 + random() * 0.3, size: 0.03 });
  };

  /** All the light and shade there is besides what's lit: marks, smoke, sparks, lamps. */
  const lights = (cars: Seen[], view: number) => {
    const { night, tail, head, charge } = tones!;
    const [floor, glows]: [Glow[], Glow[]] = [[...marks], []];
    const size = 1 + (GROWN - 1) * view;
    for (const { x, y, z, heading, braking, pushing, clear } of cars) {
      const [c, s] = [cos(heading), sin(heading)];
      const at = (ahead: number, side: number) => [x + (c * ahead - s * side) * size, z + (s * ahead + c * side) * size] as const;
      if (clear < 1) continue;
      const [[ax, az], [bx, bz]] = [at(-2.6, 0), at(2.5, 0)];
      floor.push([ax, y + 0.03, az, 1.25 * size, bx, y + 0.03, bz, 1.1 * size, 0, 0, 0, night ? 0.62 : 0.34, y, 4]);
      if (pushing > 0.03) {
        // Light under it, and behind it what it has just used.
        const [[cx, cz], [dx, dz]] = [at(-1.2, 0), at(-2.4, 0)];
        const [ex, ez] = at(-2.4 - 4.4 * pushing, 0);
        floor.push([cx, y + 0.04, cz, 3 * size, cx, y + 0.04, cz, 3, charge[0] * 0.5 * pushing, charge[1] * 0.5 * pushing, charge[2] * 0.5 * pushing, 0, y, 3]);
        glows.push([dx, y + 0.42 * size, dz, 0.3 * size, ex, y + 0.36, ez, 0.12, charge[0] * 0.75 * pushing, charge[1] * 0.75 * pushing, charge[2] * 0.75 * pushing, 0, y, 2]);
      }
      if (!night) continue;
      const much = 0.2 + 0.6 * braking;
      const red = [tail[0] * much, tail[1] * much, tail[2] * much] as const;
      const [mx, mz] = at(LAMPS.tail.x - 0.1, 0);
      glows.push([mx, y + LAMPS.tail.y * size, mz, 0.75 * size, mx, y, mz, 0, ...red, 0, y, 0]);
      for (const side of [-1, 1]) {
        const [wx, wz] = at(LAMPS.wing.x - 0.06, LAMPS.wing.z * side);
        const [hx, hz] = at(LAMPS.head.x + 0.1, LAMPS.head.z * side);
        glows.push([wx, y + LAMPS.wing.y * size, wz, 0.55 * size, wx, y, wz, 0, ...red, 0, y, 0], [hx, y + LAMPS.head.y * size, hz, 0.5 * size, hx, y, hz, 0, head[0] * 0.45, head[1] * 0.45, head[2] * 0.42, 0, y, 0]);
      }
    }
    const [smoke, dust] = night ? [[0.3, 0.31, 0.35], [0.2, 0.18, 0.15]] : [[0.97, 0.97, 0.97], [0.8, 0.72, 0.56]];
    for (const { kind, x, y, z, vx, vy, vz, age, lasts, size } of bits) {
      const old = age / lasts;
      if (kind === "spark") glows.push([x, y, z, size, x - vx * 0.03, y - vy * 0.03, z - vz * 0.03, size * 0.4, 1 - old * 0.3, 0.8 - old * 0.5, 0.45 - old * 0.4, 0, y, 2]);
      else {
        const [r, g, b] = kind === "smoke" ? smoke : dust;
        const covers = 0.5 * (1 - old) * min(1, age * 14);
        const wide = size + age * 2.6;
        glows.push([x, y, z, wide, x, y, z, wide, r * covers, g * covers, b * covers, covers, y, 0]);
      }
    }
    return { floor, glows };
  };

  const draw = () => {
    if (!road || !tones || !frame) return;
    if (mode === "model") {
      scene.draw({ eye: model(), cars: [], grown: 1, air: 0, haze: 1, time, cheer: 0, dial: null, lights: 0, go: false, floor: [], glows: [] });
      return;
    }
    const { cars } = race!;
    const share = between(left / TICK, 0, 1);
    const all = cars.map((car, index) => seen(car, index, share));
    const [own, car] = [all[me], cars[me]];
    const eye = flying(model(), lookOut(own, car.speed, skins[me].pushing), calm() ? 1 : smooth(0, 1, flown));
    if (ghosted) all.push({ ...own, ...ghosted, pitch: atan(along(road, road.slope, ghosted.at)), roll: 0, dive: 0, sway: 0, steer: 0, braking: 0, pushing: 0, coat: coatOf(ghost!.coat), helmet: coatOf(ghost!.coat + 1), clear: 0.42 });
    // Whoever is playing comes first: it's round them that there's light.
    const from = smooth(0, 1, risen);
    const [mine, ...others] = [own, ...all.filter((each) => each !== own)];
    const { floor, glows } = lights(all, from);
    // Whoever is right behind stands between the car and the eye, and is seen through.
    for (const each of others) {
      const [dx, dz] = [each.x - own.x, each.z - own.z];
      const [ahead, aside] = [dx * cos(yaw) + dz * sin(yaw), abs(dz * cos(yaw) - dx * sin(yaw))];
      each.clear *= 1 - (1 - from) * (each.clear < 1 ? 0.9 : 0.75) * smooth(-1.5, -4, ahead) * smooth(-15, -12, ahead) * smooth(4.6, 3, aside);
    }
    const down = calm() ? 1 : smooth(0.86, 1, flown);
    const matrix = scene.draw({
      eye, cars: [mine, ...others], grown: 1 + (GROWN - 1) * from, air: calm() ? 1 : smooth(0.5, 0.86, flown), haze: 1 - 0.88 * from, time, cheer: calm() ? 0 : mode === "over" ? 1 : 0.3,
      dial: { shown: down * (1 - smooth(0, 0.4, risen)), speed: (abs(car.speed) * 3.6) / FULL, says: Math.round(abs(car.speed) * 3.6) },
      lights: waits > 0 ? min(3, max(0, 4 - Math.ceil(waits))) : race!.clock < 2.4 ? 3 : 0, go: waits <= 0, floor, glows,
    });
    const { width, height } = frame;
    now.dots = all.map(({ x, z }) => ({ x, z }));
    now.tags = [...all.entries()].filter(([, each]) => each !== own).map(([, { x, y, z }]) => {
      const high = 1.35 + 0.9 * from * GROWN;
      const { x: px, y: py, far } = through(matrix, x, y + high, z);
      const away = hypot(x - own.x, z - own.z);
      const clear = far > 0 && abs(px) < 1.05 && abs(py) < 1 ? smooth(105, 70, away) * smooth(3.5, 6, away) * down : 0;
      return { x: ((px + 1) / 2) * width, y: ((1 - py) / 2) * height - 16 * from, clear: from > 0.5 && far > 0 ? 1 : clear, away };
    });
    // Of two that would lie on each other only the nearer one is read.
    const shown = now.tags.filter(({ clear }) => clear > 0.02).sort((a, b) => a.away - b.away);
    shown.forEach((tag, index) => {
      if (shown.slice(0, index).some((other) => other.clear && abs(other.x - tag.x) < 74 && abs(other.y - tag.y) < 30)) tag.clear = 0;
    });
    Object.assign(now, { time: race!.clock - (race!.laps === null ? car.since : 0), speed: abs(car.speed), charge: car.charge, feet, wrong: wrong > 1.4 });
    tellings.onPicture(now);
  };

  /** One step of the race itself, and what there is to be said about it. */
  const once = () => {
    const { cars, laps } = race!;
    const [car, clock] = [cars[me], race!.clock];
    was = cars.map(({ x, y, z, heading }) => ({ x, y, z, heading }));
    const said = step(race!, (each, index) => {
      const { hand } = drivers[index];
      if (each.ended !== null || (index === me && mode === "over")) {
        // It's over: out of the others' way, and slowly.
        const { steer } = byItself(race!, each, { skill: 0.8, off: 2.4, bold: 0 });
        return { steer, go: 0, brake: 0.3, push: false };
      }
      return hand ? byItself(race!, each, kindly(race!, hand, each.at - car.at)) : eased(race!, each, feet);
    });
    if (laps === null) {
      if (began === null && car.at >= 0) {
        began = car.since = race!.clock;
        written.begin();
      }
      if (began !== null) written.write(race!.clock - car.since, car.at - road!.long * car.laps.length, car.side);
    } else if (clock <= 0) written.begin();
    else written.write(race!.clock - car.since, car.at - road!.long * car.laps.length, car.side);
    for (const each of said) {
      if (each.type === "lap" && each.car === me) {
        const path = written.end();
        written.begin();
        tellings.onLap(each.time, path);
      } else if (each.type === "end" && each.car === me) {
        mode = "over";
        since = 0;
        tellings.onEnd(order(cars).map((one) => ({ id: one.who, name: drivers[cars.indexOf(one)].name, time: willEnd(race!, one), best: min(...one.laps, Infinity) })).sort((a, b) => a.time - b.time), car.slips);
      } else if (each.type === "wall" || each.type === "bump") {
        const mine = each.car === me || (each.type === "bump" && each.other === me);
        const { x, y, z, vx, vz, heading } = cars[each.car];
        const side = each.type === "wall" ? each.way : sign(-(cars[each.other].x - x) * sin(heading) + (cars[each.other].z - z) * cos(heading));
        sparks(x - sin(heading) * side * 1, y + 0.4, z + cos(heading) * side * 1, vx * 0.6, vz * 0.6, Math.ceil(each.hard * 16), 3);
        if (!mine) continue;
        shake = max(shake, 0.35 + each.hard * 0.6);
        tellings.onHit(each.type, each.hard, each.car === me ? side : -side);
      }
    }
    // The wrong way round, or up against something and going nowhere.
    const off = abs(turned(car.heading - road!.heading[car.near]));
    wrong = mode === "race" && off > 1.9 && car.speed > 3 ? wrong + TICK : 0;
    stuck = mode === "race" && abs(car.speed) < 1.5 && feet.go > 0 && race!.clock > 2 ? stuck + TICK : 0;
    if (stuck > 1.6) {
      const at = car.at;
      const { x, y, z, heading } = placeAt(road!, at, 0);
      Object.assign(car, { x, y, z, heading, vx: 0, vz: 0, side: 0, slide: 0 });
      was[me] = { x, y, z, heading };
      stuck = 0;
    }
  };

  /** What's seen moves on, whether or not the race does. */
  const live = (dt: number) => {
    const { cars } = race!;
    time += dt;
    cars.forEach((car, index) => {
      const skin = skins[index];
      skin.rolled += car.speed * dt;
      skin.pull = near(skin.pull, (car.speed - skin.before) / max(dt, 0.001), 9, dt);
      skin.before = car.speed;
      skin.dive = near(skin.dive, between(skin.pull * 0.0007, -0.026, 0.014), 10, dt);
      skin.sway = near(skin.sway, -car.steer * min(1, car.speed / 30) * 0.022, 8, dt);
      skin.braking = near(skin.braking, car.braking ? 1 : 0, 22, dt);
      skin.pushing = near(skin.pushing, car.pushing ? 1 : 0, car.pushing ? 14 : 5, dt);
    });
    const share = between(left / TICK, 0, 1);
    cars.forEach((car, index) => shed(seen(car, index, share), car, skins[index], dt));
    for (const bit of bits) {
      bit.age += dt;
      bit.x += bit.vx * dt;
      bit.y = max(bit.kind === "spark" ? -99 : bit.y, bit.y + bit.vy * dt);
      bit.z += bit.vz * dt;
      if (bit.kind === "spark") bit.vy -= 16 * dt;
      else [bit.vx, bit.vz] = [bit.vx * exp(-dt * 2.4), bit.vz * exp(-dt * 2.4)];
    }
    bits = bits.filter(({ age, lasts }) => age < lasts);
    const car = cars[me];
    // It looks where the car is going more than where it's pointing, so that a slide is seen.
    const going = car.speed > 6 ? atan2(car.vz, car.vx) : car.heading;
    const about = mode === "over" && !calm() ? smooth(0.2, 6, since) * 2.5 : 0;
    const wanted = car.heading + turned(going - car.heading) * 0.55 + about;
    yaw += turned(wanted - yaw) * (1 - exp(-dt * (mode === "over" ? 3 : 7.5)));
    high = near(high, car.y, 14, dt);
    wide = near(wide, car.steer, 5, dt);
    shake = max(0, shake - dt * 2.4);
    ghosted = ghost && race!.laps === null && began !== null && mode !== "over" ? follow(road!, ghost.path, race!.clock - car.since) : null;
    const next = `${order(cars).indexOf(car) + 1} ${min(car.laps.length + 1, race!.laps ?? Infinity)}`;
    if (next !== said && mode === "race") {
      const [place, lap] = next.split(" ").map(Number);
      if (placed && place !== placed && waits <= 0 && race!.clock > 1) tellings.onPass(place < placed);
      [said, placed] = [next, place];
      tellings.onPlace(place, lap);
    }
  };
  const hear = () => {
    const { cars } = race!;
    const car = cars[me];
    if (!getFeel().sound) return void (motor = (motor?.close(), null));
    motor ??= makeMotor();
    let [least, beside] = [60, 0];
    for (const other of cars) {
      const [dx, dz] = [other.x - car.x, other.z - car.z];
      const far = hypot(dx, dz);
      if (other === car || far > least) continue;
      [least, beside] = [far, (-dx * sin(yaw) + dz * cos(yaw)) / max(4, far)];
    }
    motor?.set({ speed: min(1, abs(car.speed) / 74), go: car.ended === null ? feet.go * (waits > 0 ? 0.25 : 1) : 0, push: skins[me].pushing, slide: car.off ? 0 : min(1, car.slide * abs(car.aside) / 7), off: Number(car.off), near: 1 - least / 60, beside });
  };

  /** Too much for this card: a picture that's a little less fine is better than one that's late. */
  let [late, looked, best] = [0, 0, 1000];
  const pace = (gap: number) => {
    if (gap > 90 || mode !== "race") return;
    best = min(best, max(gap, 4));
    late += gap;
    if (++looked < 50) return;
    const usual = late / looked;
    [late, looked] = [0, 0];
    if (usual > max(17.8, best * 1.4) && scene.dense > 0.75 && frame) scene.resize(frame.width, frame.height, max(0.75, scene.dense * 0.82));
  };

  const tick = (moment: number) => {
    asked = 0;
    if (!scene.ready()) return wake();
    if (!ready) {
      ready = true;
      tellings.onReady();
    }
    const gap = moment - before;
    const dt = before ? min(0.1, max(0, gap / 1000)) : 0;
    before = moment;
    let more = false;
    if (mode === "model") {
      if (!holding) {
        rounds = abs(rounds) < 0.0006 ? 0 : near(rounds, 0, 6, dt);
        spun = abs(spun) < 0.01 ? 0 : near(spun, 0, 3.4, dt);
        round += spun * dt;
      }
      more = Boolean(rounds || spun);
    } else if (mode !== "held") {
      pace(gap);
      feet = mode === "race" ? hands() : { steer: 0, go: 0, brake: 0, push: false };
      flown = calm() ? 1 : min(1, flown + dt / FLIGHT);
      risen = calm() ? Number(view === "above") : between(risen + (view === "above" ? dt : -dt) / 0.7, 0, 1);
      if (waits > 0) {
        waits -= dt;
        const count = max(0, Math.ceil(waits));
        if (count !== counted && count <= 3) tellings.onCount((counted = count));
        left = 0;
      } else {
        left += dt;
        while (left >= TICK) {
          once();
          left -= TICK;
        }
      }
      if (mode === "over") since += dt;
      live(dt);
      hear();
      more = mode !== "over" || since < OVER;
      if (!more) motor?.hush();
    }
    draw();
    if (more) wake();
    else before = 0;
  };
  const wake = () => {
    asked ||= requestAnimationFrame(tick);
  };

  /** Everybody to their places. */
  const set = (plan: Plan, who: Driver[], against: boolean) => {
    road = lay(plan);
    scene.lay(road);
    drivers = who;
    me = who.findIndex(({ hand }) => !hand);
    race = against ? line(road, who.map(({ id }) => id), LAPS) : alone(road, who[me].id);
    const { cars } = race;
    was = cars.map(({ x, y, z, heading }) => ({ x, y, z, heading }));
    skins = cars.map(bare);
    [marks, marked, bits, said, placed, left, since, shake, wide, risen, wrong, stuck, began, ghosted] = [[], 0, [], "", 0, 0, 0, 0, 0, Number(view === "above"), 0, 0, null, null];
    [yaw, high] = [cars[me].heading, cars[me].y];
    written.begin();
  };

  // A card can be taken away, by a laptop that goes to sleep or by another that's stronger. When it's back everything is made again.
  const heard = new AbortController();
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), { signal: heard.signal });
  canvas.addEventListener("webglcontextrestored", () => {
    const next = makeScene(canvas);
    if (!next) return;
    scene = next;
    if (tones) scene.paint(tones);
    if (frame) scene.resize(frame.width, frame.height, frame.sharp);
    if (road) scene.lay(road);
    wake();
  }, { signal: heard.signal });

  return {
    fit(next: Frame) {
      frame = next;
      stand = next.stand ?? stand;
      scene.resize(next.width, next.height, next.sharp);
      if (ready) draw();
      else wake();
    },
    paint(next: Tones) {
      tones = next;
      scene.paint(next);
      if (ready) draw();
    },
    /** One of the roads as it stands there, for whoever is thinking about it. It comes round to where it's looked at from. */
    show(plan: Plan) {
      const other = road?.id !== plan.id;
      motor?.hush();
      road = lay(plan);
      scene.lay(road);
      mode = "model";
      flown = 0;
      spun = 0;
      rounds = calm() || !other ? 0 : -0.5;
      before = 0;
      wake();
    },
    /** A hand turns it, by so much. When it lets go it goes on for a while. */
    turn(by: number) {
      if (mode !== "model") return;
      [holding, spun] = [true, 0];
      round += by;
      wake();
    },
    letGo(speed: number) {
      holding = false;
      spun = calm() ? 0 : between(speed, -5, 5);
      if (mode === "model") wake();
    },
    /** Off they go. Alone, `after` is who they go after. */
    start(plan: Plan, who: Driver[], against: boolean, after: typeof ghost) {
      set(plan, who, against);
      ghost = after;
      mode = "race";
      // Again, and there's nothing to fly down from.
      waits = calm() || flown >= 1 ? 3.4 : FLIGHT + 2.2;
      counted = -1;
      before = 0;
      wake();
    },
    /** Somebody was quicker: from now on it's them you go after. */
    after(next: typeof ghost) {
      ghost = next;
    },
    hold() {
      if (mode !== "race") return;
      mode = "held";
      motor?.hush();
    },
    goOn() {
      if (mode !== "held") return;
      mode = "race";
      [waits, counted, before] = [3, -1, 0];
      wake();
    },
    look(next: View) {
      view = next;
      if (mode === "race") wake();
    },
    stop() {
      cancelAnimationFrame(asked);
      heard.abort();
      motor?.close();
      motor = null;
      scene.close();
    },
  };
}
