/*
 * A race being driven: what time it is in it, where it's seen from, and all that
 * comes off a car that nobody has to steer, like smoke and light. It draws while
 * something moves, and stands still when nothing does.
 */
import { feelOf, getFeel } from "@bisel/react";

import { through } from "../../volta/body/matrix.js";
import { flying, focalOf, overlook, type Eye } from "./eye.js";
import { still, type Feet } from "./feet.js";
import { REACH } from "./land.js";
import { alone, follow, pen, type Path } from "./lap.js";
import { panesFor, piece, type Pane } from "./panes.js";
import { byItself, eased, kindly, LAPS, lent, line, order, step, TICK, willEnd, type Car, type Hand, type Race } from "./race.js";
import { rideOf, type Ride, type RideId } from "./rides.js";
import { along, lay, placeAt, turned, type Plan, type Road } from "./road.js";
import { cornersOf, FULL, makeScene, type Glow, type Seen } from "./scene.js";
import { makeMotor, type Motor } from "./sound.js";
import type { Rgb, Tones } from "./tones.js";

export type View = "behind" | "above";
/** Somebody on the road: what they sit in, its colour and that of their helmet, by its place among those that were read, and how they drive. The ones without a hand are whoever's playing, and each has their own piece of the picture. */
export type Driver = { id: string; name: string; coat: number; ride: RideId; hand?: Hand; /** What they're doing with whatever they're holding. */ feet?: () => Feet };
/** What to draw in: how large it is and how fine, how much of its foot is behind the machine, and where the model has room, all from its upper left corner. With nothing said of that it stays where it was. */
export type Frame = { width: number; height: number; sharp: number; foot: number; stand?: { left: number; top: number; right: number; bottom: number; /** And from where down it's free once somebody looks at what they drive. */ near?: number } };
export type Result = { id: string; name: string; time: number; best: number };
/** How it is for one of those who are playing, in this picture. It's one and the same each time, and only good until the next. */
export type Now = {
  time: number; speed: number; charge: number;
  feet: Feet;
  /** Where in their piece of the picture somebody's name goes, and how plainly it can be read: everybody's but their own. */
  tags: { x: number; y: number; clear: number; away: number }[];
  /** They're going round it the other way. */
  wrong: boolean;
  /** How much the ground shakes them, from 0 to 1: the grass, and the quicker the more. */
  rough: number;
};
export type Tellings = {
  onReady: () => void;
  /** Three, two, one, and 0 when it begins. */
  onCount: (left: number) => void;
  onPlace: (seat: number, place: number, lap: number) => void;
  /** One for each who's playing, and where everybody is, in metres from the middle of the land. */
  onPicture: (now: readonly Now[], dots: readonly { x: number; z: number }[]) => void;
  /** A lap of theirs, and how it went if it's worth keeping. */
  onLap: (seat: number, time: number, path: Path) => void;
  /** One of several is over the line, and the others aren't yet. */
  onHome: (seat: number, place: number) => void;
  /** It's over for everybody. How often each who's playing was off the road is in the order they sit in. */
  onEnd: (results: Result[], slips: number[]) => void;
  /** Something hard, from 0 to 1, and from which side. */
  onHit: (seat: number, what: "wall" | "bump", hard: number, side: number) => void;
  /** One of those went by, or was gone by. */
  onPass: (seat: number, gained: boolean) => void;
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
/** How far before the line one of them stands while it's being looked at, and how long it takes to go there. */
const [STANDS, NEARER] = [-24, 1.1];
/** How long the last of several has, once the first of them is there. */
const PATIENCE = 60;

/** Something that comes off a car and goes its own way: a puff, or a spark. */
type Bit = { kind: "smoke" | "dust" | "spark"; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; lasts: number; size: number };
/** What's seen of a car and doesn't matter to where it is. */
type Skin = { rolled: number; dive: number; sway: number; braking: number; pushing: number; pull: number; before: number; smoked: number; last: ({ x: number; y: number; z: number } | null)[] };
/** One of those who are playing: what they see of it, and how it is for them. */
type Seat = {
  car: number;
  feet: Feet;
  view: View;
  pane: Pane;
  /** From behind it to above it, from 0 to 1. */
  risen: number;
  yaw: number; high: number; shake: number; wide: number;
  /** What was last said of their place. */
  said: string; placed: number;
  wrong: number; stuck: number;
  /** How long they've been over the line for the last time. */
  since: number | null;
  written: ReturnType<typeof pen>;
  motor: Motor | null;
  now: Now;
};
const bare = (): Skin => ({ rolled: 0, dive: 0, sway: 0, braking: 0, pushing: 0, pull: 0, before: 0, smoked: 0, last: [null, null] });

export function makePlaying(canvas: HTMLCanvasElement, calm: () => boolean, tellings: Tellings) {
  const made = makeScene(canvas);
  if (!made) return null;
  let scene = made;
  let stand: NonNullable<Frame["stand"]> = { left: 0, top: 0, right: 1, bottom: 1 };
  let [road, tones, frame] = [null as Road | null, null as Tones | null, null as Frame | null];
  let mode: "model" | "race" | "held" | "over" = "model";
  let race: Race | null = null;
  let drivers: Driver[] = [];
  let seats: Seat[] = [];

  let [asked, before, ready] = [0, 0, false];
  /** How far the model is turned, how far it still has to go, and how fast whoever let go of it had it going. */
  let [round, rounds, spun] = [1.12, 0, 0];
  let holding = false;
  /** From the model down to the road, from 0 to 1. */
  let flown = 0;
  /** Until it's let go, in seconds, and what was last said of that. */
  let [waits, counted] = [0, -1];
  let [left, time, since] = [0, 0, 0];
  /** Everybody as they were one step ago, for what's between two of them. */
  let was: { x: number; y: number; z: number; heading: number }[] = [];
  let skins: Skin[] = [];
  let [marks, bits] = [[] as Glow[], [] as Bit[]];
  let marked = 0;
  let ghost: { path: Path; coat: number; ride: Ride } | null = null;
  let ghosted: ReturnType<typeof follow> = null;
  let began: number | null = null;
  /** What stands before the line to be looked at, how near they've come to it from 0 to 1, whether that's where they want to be, and from how far round it's seen. */
  let parked: { ride: Ride; coat: number } | null = null;
  let [close, closer, aside] = [0, false, -0.72];
  /** Those who asked for one of them as a small picture, and haven't got it yet. */
  let wanted: { into: CanvasRenderingContext2D; ride: Ride; coat: number }[] = [];
  /** Whose piece of the picture is whose, however large it is now. */
  const divide = () => {
    // Whoever's off before the page has said how large it is gets their piece once it has.
    if (!frame) return;
    const panes = panesFor(seats.length, frame.width, frame.height, frame.foot);
    seats.forEach((seat, index) => (seat.pane = panes[index]));
  };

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
  /** It as it stands there, with nobody touching anything. */
  const standing = ({ ride, coat }: { ride: Ride; coat: number }, { x, y, z, heading } = placeAt(road!, STANDS, 0)): Seen => {
    const bend = along(road!, road!.slope, STANDS);
    return { ride, x, y, z, heading, pitch: atan(bend), roll: 0, dive: 0, sway: 0, steer: 0, rolled: 0, coat: coatOf(coat), helmet: coatOf(coat + 1), braking: 0, pushing: 0, clear: 1 };
  };
  /** And from close by, in the same part of the picture as the model. Any further away and whoever looks would stand among the people who watch. */
  const beside = (car: Seen): Eye => {
    const { width, height } = frame!;
    return overlook(cornersOf(car.ride, car), car.heading + aside + rounds, 0.15, focalOf(38), width / height, { left: (stand.left / width) * 2 - 1, right: (stand.right / width) * 2 - 1, top: 1 - ((stand.near ?? stand.top) / height) * 2, bottom: 1 - (stand.bottom / height) * 2 }, 7, 20);
  };
  /** Whatever is looked at while somebody chooses, or anything between the two. */
  const overview = (): Eye => (parked && close > 0 ? flying(model(), beside(standing(parked)), smooth(0, 1, close)) : model());
  /** How it's seen from in there. A picture that's higher than it's wide has to stand further back for the same road. */
  const lookOut = ({ pane: { width, height, foot }, risen, yaw, high, shake, wide, since: home }: Seat, car: Seen, speed: number, pushing: number): Eye => {
    const { behind: far, over, high: tall } = car.ride;
    const aspect = width / height;
    const quick = speed / 72;
    const sy = foot / height;
    const narrow = smooth(1.2, 0.6, width / (height - foot));
    const behind = (): Eye => {
      const [back, up] = [far + 1.1 * quick + 0.8 * narrow, over + 0.9 * narrow];
      // Over whoever is high the road ahead is seen from higher up.
      const to = 0.75 + max(0, tall - 1.8) * 0.75;
      const [c, s] = [cos(yaw), sin(yaw)];
      const rough = shake * shake * feelOf("shake");
      const [jx, jy] = [(random() - 0.5) * rough, (random() - 0.5) * rough];
      const focal = min((focalOf(57 + 10 * quick + 5 * pushing) * (height - foot)) / height, aspect / 0.62);
      // At the end there's a card beside it, where there's the width for both.
      const sx = home !== null && seats.length === 1 ? 0.2 * smooth(0, 1.6, home) * (1 - narrow) : 0;
      return { x: car.x - c * back - s * jx, y: high + up + jy, z: car.z - s * back + c * jx, tx: car.x + c * 8, ty: high + to + sin(car.pitch) * 8 + jy, tz: car.z + s * 8, focal, roll: wide * -0.045 * quick, sx, sy };
    };
    const above = (): Eye => {
      const [up, away] = [1.02, 215];
      return { x: car.x, y: car.y + sin(up) * away, z: car.z + cos(up) * away, tx: car.x, ty: car.y, tz: car.z, focal: min(focalOf(26), aspect / 0.17), roll: 0, sx: 0, sy };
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
      ride: car.ride, x: one.x + (car.x - one.x) * share, y: one.y + (car.y - one.y) * share, z: one.z + (car.z - one.z) * share, heading,
      pitch: atan(slope * on + bank * off), roll: atan(slope * off - bank * on), dive: skin.dive, sway: skin.sway, steer: car.steer, rolled: skin.rolled,
      coat: coatOf(drivers[index].coat), helmet: coatOf(drivers[index].coat + 1), braking: skin.braking, pushing: skin.pushing, clear: 1,
    };
  };
  const coatOf = (index: number): Rgb => tones!.coats[index % tones!.coats.length];

  /** What a car leaves behind it, and what it throws up. */
  const shed = (seen: Seen, car: Car, skin: Skin, dt: number) => {
    const [c, s] = [cos(seen.heading), sin(seen.heading)];
    if (seats.every((seat) => hypot(seen.x - race!.cars[seat.car].x, seen.z - race!.cars[seat.car].z) > 130)) return;
    const locks = car.braking && skin.braking > 0.85 && car.speed > 20 && car.speed < 52;
    const lets = !car.off && car.speed > 8 && (car.slide > 0.32 || locks);
    const { wheels, wide: half, tail, low } = car.ride;
    wheels.filter(({ turns }) => !turns).forEach(({ x, z, wide }, index) => {
      const place = { x: seen.x + c * x - s * z, y: seen.y + 0.02, z: seen.z + s * x + c * z };
      const last = skin.last[index];
      if (!lets) return void (skin.last[index] = null);
      if (last && hypot(place.x - last.x, place.z - last.z) < 0.9) return;
      if (last) {
        const dark = min(0.5, locks ? 0.16 : car.slide * 0.62);
        marks[marked++ % MARKS] = [last.x, last.y, last.z, wide * 0.48, place.x, place.y, place.z, wide * 0.48, 0, 0, 0, dark, seen.y, 5];
      }
      skin.last[index] = place;
    });
    skin.smoked += dt;
    const puffs = (car.slide > 0.4 && car.speed > 12) || (car.off && car.speed > 6);
    if (puffs && skin.smoked > 0.045 && bits.length < BITS) {
      skin.smoked = 0;
      const side = (random() < 0.5 ? -0.76 : 0.76) * half;
      bits.push({ kind: car.off ? "dust" : "smoke", x: seen.x + c * tail * 0.76 - s * side, y: seen.y + 0.25, z: seen.z + s * tail * 0.76 + c * side, vx: car.vx * 0.3 + (random() - 0.5) * 2, vy: 0.7 + random(), vz: car.vz * 0.3 + (random() - 0.5) * 2, age: 0, lasts: 0.7 + random() * 0.5, size: 0.4 + 0.1 * car.ride.weight });
    }
    // Flat out, its floor touches the road now and then, if it's as low as that.
    if (low < 0.2 && car.pushing && car.speed > 45 && feelOf("sparks") && random() < dt * 34 && bits.length < BITS) sparks(seen.x + c * tail * 0.88, seen.y + 0.08, seen.z + s * tail * 0.88, car.vx * 0.55, car.vz * 0.55, 3, 2.2);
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
    for (const { ride, x, y, z, heading, braking, pushing, clear } of cars) {
      const [c, s] = [cos(heading), sin(heading)];
      const at = (ahead: number, side: number) => [x + (c * ahead - s * side) * size, z + (s * ahead + c * side) * size] as const;
      if (clear < 1) continue;
      const { nose, tail: end, wide, low, back, sides } = ride;
      const [[ax, az], [bx, bz]] = [at(end - 0.1, 0), at(nose - 0.3, 0)];
      floor.push([ax, y + 0.03, az, wide * 1.19 * size, bx, y + 0.03, bz, wide * 1.05 * size, 0, 0, 0, (night ? 0.62 : 0.34) * (low > 0.5 ? 0.75 : 1), y, 4]);
      if (pushing > 0.03) {
        // Light under it, and behind it what it has just used.
        const [[cx, cz], [dx, dz]] = [at(end / 2, 0), at(end + 0.1, 0)];
        const [ex, ez] = at(end + 0.1 - 4.4 * pushing, 0);
        const out = low + 0.37;
        floor.push([cx, y + 0.04, cz, 3 * size, cx, y + 0.04, cz, 3, charge[0] * 0.5 * pushing, charge[1] * 0.5 * pushing, charge[2] * 0.5 * pushing, 0, y, 3]);
        glows.push([dx, y + out * size, dz, 0.3 * size, ex, y + out - 0.06, ez, 0.12, charge[0] * 0.75 * pushing, charge[1] * 0.75 * pushing, charge[2] * 0.75 * pushing, 0, y, 2]);
      }
      if (!night) continue;
      const much = 0.2 + 0.6 * braking;
      const red = [tail[0] * much, tail[1] * much, tail[2] * much] as const;
      /** One lamp, or two of them if it isn't in the middle. */
      const lamp = ({ x: ahead, y: high, z: out }: { x: number; y: number; z: number }, large: number, [r, g, b]: readonly [number, number, number]) => {
        for (const side of out ? [-1, 1] : [0]) {
          const [px, pz] = at(ahead, out * side);
          glows.push([px, y + high * size, pz, large * size, px, y, pz, 0, r, g, b, 0, y, 0]);
        }
      };
      lamp({ x: back.x - 0.1, y: back.y, z: 0 }, 0.75, red);
      if (sides) lamp({ ...sides, x: sides.x - 0.06 }, 0.55, red);
      lamp({ ...ride.head, x: ride.head.x + 0.1 }, 0.5, [head[0] * 0.45, head[1] * 0.45, head[2] * 0.42]);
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
    const { width, height, foot } = frame;
    if (mode === "model") {
      // There's nothing at the line to be seen from up there.
      const cars = parked && close > 0 ? [standing(parked)] : [];
      scene.draw([{ pane: { x: 0, y: 0, width, height, foot }, eye: overview(), cars, grown: 1, air: close > 0 ? smooth(0.5, 0.86, close) : 0, reach: close > 0.6 ? 16 : undefined, haze: 1, time, cheer: 0, dial: null, lights: 0, go: false, ...(cars.length ? lights(cars, 0) : { floor: [], glows: [] }) }]);
      return;
    }
    const { cars } = race!;
    const share = between(left / TICK, 0, 1);
    const all = cars.map((car, index) => seen(car, index, share));
    if (ghosted) all.push({ ...all[seats[0].car], ...ghosted, ride: ghost!.ride, pitch: atan(along(road, road.slope, ghosted.at)), roll: 0, dive: 0, sway: 0, steer: 0, braking: 0, pushing: 0, coat: coatOf(ghost!.coat), helmet: coatOf(ghost!.coat + 1), clear: 0.42 });
    const [whole, down] = [overview(), calm() ? 1 : smooth(0.86, 1, flown)];
    const waiting = waits > 0 ? min(3, max(0, 4 - Math.ceil(waits))) : race!.clock < 2.4 ? 3 : 0;
    const matrices = scene.draw(seats.map((seat) => {
      const { pane, risen, yaw } = seat;
      const [own, car] = [all[seat.car], cars[seat.car]];
      // All of them come down out of one picture, and it only falls apart as each goes to their own car.
      const eye = flying(piece(whole, width, height, pane), lookOut(seat, own, car.speed, skins[seat.car].pushing), calm() ? 1 : smooth(0, 1, flown));
      const from = smooth(0, 1, risen);
      const { floor, glows } = lights(all, from);
      // Whoever is right behind stands between the car and the eye, and is seen through.
      const others = all.filter((each) => each !== own).map((each): Seen => {
        const [dx, dz] = [each.x - own.x, each.z - own.z];
        const [ahead, aside] = [dx * cos(yaw) + dz * sin(yaw), abs(dz * cos(yaw) - dx * sin(yaw))];
        const hidden = (1 - from) * (each.clear < 1 ? 0.9 : 0.75) * smooth(-1.5, -4, ahead) * smooth(-15, -12, ahead) * smooth(4.6, 3, aside);
        return hidden ? { ...each, clear: each.clear * (1 - hidden) } : each;
      });
      return {
        pane, eye,
        // Whoever is playing comes first: it's round them that there's light.
        cars: [own, ...others], grown: 1 + (GROWN - 1) * from, air: calm() ? 1 : smooth(0.5, 0.86, max(flown, close)), haze: 1 - 0.88 * from, time, cheer: calm() ? 0 : seat.since !== null ? 1 : 0.3,
        dial: { shown: down * (1 - smooth(0, 0.4, risen)), speed: (abs(car.speed) * 3.6) / FULL, says: Math.round(abs(car.speed) * 3.6) },
        lights: waiting, go: waits <= 0, floor, glows,
      };
    }));
    seats.forEach(({ car: index, pane, risen, feet, wrong, now }, piece) => {
      const [own, car, from] = [all[index], cars[index], smooth(0, 1, risen)];
      now.tags = all.filter((each) => each !== own).map(({ ride, x, y, z }) => {
        const high = ride.high + 0.3 + 0.9 * from * GROWN;
        const { x: px, y: py, far } = through(matrices[piece], x, y + high, z);
        const away = hypot(x - own.x, z - own.z);
        const clear = far > 0 && abs(px) < 1.05 && abs(py) < 1 ? smooth(105, 70, away) * smooth(3.5, 6, away) * down : 0;
        return { x: ((px + 1) / 2) * pane.width, y: ((1 - py) / 2) * pane.height - 16 * from, clear: from > 0.5 && far > 0 ? 1 : clear, away };
      });
      // Of two that would lie on each other only the nearer one is read.
      const shown = now.tags.filter(({ clear }) => clear > 0.02).sort((a, b) => a.away - b.away);
      shown.forEach((tag, index) => {
        if (shown.slice(0, index).some((other) => other.clear && abs(other.x - tag.x) < 74 && abs(other.y - tag.y) < 30)) tag.clear = 0;
      });
      Object.assign(now, { time: car.ended ?? race!.clock - (race!.laps === null ? car.since : 0), speed: abs(car.speed), charge: car.charge, feet, wrong: wrong > 1.4, rough: mode === "race" && car.off ? min(1, abs(car.speed) / 40) : 0 });
    });
    tellings.onPicture(seats.map(({ now }) => now), all.map(({ x, z }) => ({ x, z })));
  };

  /** One step of the race itself, and what there is to be said about it. */
  const once = () => {
    const { cars, laps } = race!;
    const clock = race!.clock;
    was = cars.map(({ x, y, z, heading }) => ({ x, y, z, heading }));
    // The others wait for the last of you, and whoever of you is behind is lent a little.
    const out = seats.map(({ car }) => cars[car]).filter(({ ended }) => ended === null);
    const [last, best] = [min(...out.map(({ at }) => at)), max(...seats.map(({ car }) => cars[car].at))];
    if (seats.length > 1 && clock > 0) for (const car of out) car.charge = min(1, car.charge + lent(best - car.at));
    const said = step(race!, (each, index) => {
      const { hand } = drivers[index];
      if (each.ended !== null || (!hand && mode === "over")) {
        // It's over: out of the others' way, and slowly.
        const { steer } = byItself(race!, each, { skill: 0.8, off: 2.4, bold: 0 });
        return { steer, go: 0, brake: 0.3, push: false };
      }
      return hand ? byItself(race!, each, out.length ? kindly(race!, hand, each.at - last) : hand) : eased(race!, each, seats.find(({ car }) => car === index)!.feet);
    });
    for (const { car: index, written } of seats) {
      const car = cars[index];
      if (laps === null) {
        if (began === null && car.at >= 0) {
          began = car.since = race!.clock;
          written.begin();
        }
        if (began !== null) written.write(race!.clock - car.since, car.at - road!.long * car.laps.length, car.side);
      } else if (clock <= 0) written.begin();
      else written.write(race!.clock - car.since, car.at - road!.long * car.laps.length, car.side);
    }
    for (const each of said) {
      const seat = seats.findIndex(({ car }) => car === each.car);
      if (each.type === "lap" && seat >= 0) {
        const path = seats[seat].written.end();
        seats[seat].written.begin();
        tellings.onLap(seat, each.time, path);
      } else if (each.type === "end" && seat >= 0) {
        seats[seat].since = 0;
        if (seats.every(({ since }) => since !== null)) finish();
        else tellings.onHome(seat, order(cars).indexOf(cars[each.car]) + 1);
      } else if (each.type === "wall" || each.type === "bump") {
        const { x, y, z, vx, vz, heading } = cars[each.car];
        const side = each.type === "wall" ? each.way : sign(-(cars[each.other].x - x) * sin(heading) + (cars[each.other].z - z) * cos(heading));
        sparks(x - sin(heading) * side * 1, y + 0.4, z + cos(heading) * side * 1, vx * 0.6, vz * 0.6, Math.ceil(each.hard * 16), 3);
        for (const [index, { car }] of seats.entries()) {
          if (car !== each.car && !(each.type === "bump" && car === each.other)) continue;
          seats[index].shake = max(seats[index].shake, 0.35 + each.hard * 0.6);
          tellings.onHit(index, each.type, each.hard, car === each.car ? side : -side);
        }
      }
    }
    for (const seat of seats) {
      const car = cars[seat.car];
      const driven = mode === "race" && seat.since === null;
      // The wrong way round, or up against something and going nowhere.
      const off = abs(turned(car.heading - road!.heading[car.near]));
      seat.wrong = driven && off > 1.9 && car.speed > 3 ? seat.wrong + TICK : 0;
      seat.stuck = driven && abs(car.speed) < 1.5 && seat.feet.go > 0 && race!.clock > 2 ? seat.stuck + TICK : 0;
      if (seat.stuck > 1.6) {
        const { x, y, z, heading } = placeAt(road!, car.at, 0);
        Object.assign(car, { x, y, z, heading, vx: 0, vz: 0, side: 0, slide: 0 });
        was[seat.car] = { x, y, z, heading };
        seat.stuck = 0;
      }
    }
    if (mode === "race" && seats.some(({ since }) => since !== null && since > PATIENCE)) finish();
  };
  /** Everybody's there, or it has been long enough. Whoever isn't is given the time they would have had. */
  const finish = () => {
    const { cars } = race!;
    mode = "over";
    since = 0;
    for (const seat of seats) seat.since ??= 0;
    tellings.onEnd(order(cars).map((one) => ({ id: one.who, name: drivers[cars.indexOf(one)].name, time: willEnd(race!, one), best: min(...one.laps, Infinity) })).sort((a, b) => a.time - b.time), seats.map(({ car }) => cars[car].slips));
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
      skin.dive = near(skin.dive, car.ride.dives(skin.pull), car.ride.leans > 0 ? 6 : 10, dt);
      skin.sway = near(skin.sway, car.steer * min(1, car.speed / 30) * car.ride.leans, 8, dt);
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
    const placed = order(cars);
    for (const [index, seat] of seats.entries()) {
      const car = cars[seat.car];
      const home = seat.since !== null;
      // It looks where the car is going more than where it's pointing, so that a slide is seen.
      const going = car.speed > 6 ? atan2(car.vz, car.vx) : car.heading;
      const about = home && !calm() ? smooth(0.2, 6, seat.since!) * 2.5 : 0;
      const wanted = car.heading + turned(going - car.heading) * 0.55 + about;
      seat.yaw += turned(wanted - seat.yaw) * (1 - exp(-dt * (home ? 3 : 7.5)));
      seat.high = near(seat.high, car.y, 14, dt);
      seat.wide = near(seat.wide, car.steer, 5, dt);
      seat.shake = max(0, seat.shake - dt * 2.4);
      if (home) seat.since! += dt;
      const next = `${placed.indexOf(car) + 1} ${min(car.laps.length + 1, race!.laps ?? Infinity)}`;
      if (next === seat.said || mode !== "race" || home) continue;
      const [place, lap] = next.split(" ").map(Number);
      if (seat.placed && place !== seat.placed && waits <= 0 && race!.clock > 1) tellings.onPass(index, place < seat.placed);
      [seat.said, seat.placed] = [next, place];
      tellings.onPlace(index, place, lap);
    }
    const [first] = seats;
    ghosted = ghost && race!.laps === null && began !== null && mode !== "over" ? follow(road!, ghost.path, race!.clock - cars[first.car].since) : null;
  };
  const hear = () => {
    if (!frame) return;
    const { cars } = race!;
    const on = getFeel().sound > 0;
    for (const seat of seats) {
      const car = cars[seat.car];
      if (!on) {
        seat.motor?.close();
        seat.motor = null;
        continue;
      }
      // From where they sit, as far as that's to a side at all.
      const { x, width } = seat.pane;
      seat.motor ??= seats.length > 1 ? makeMotor((((x + width / 2) / frame.width) * 2 - 1) * 1.1, 0.72) : makeMotor();
      let [least, beside, voice] = [60, 0, 1];
      for (const other of cars) {
        const [dx, dz] = [other.x - car.x, other.z - car.z];
        const far = hypot(dx, dz);
        if (other === car || far > least) continue;
        [least, beside, voice] = [far, (-dx * sin(seat.yaw) + dz * cos(seat.yaw)) / max(4, far), other.ride.voice];
      }
      seat.motor?.set({ speed: min(1, abs(car.speed) / 74), go: car.ended === null ? seat.feet.go * (waits > 0 ? 0.25 : 1) : 0, push: skins[seat.car].pushing, slide: car.off ? 0 : min(1, car.slide * abs(car.aside) / 7), off: Number(car.off), near: 1 - least / 60, beside, voice: car.ride.voice, other: voice });
    }
  };
  const hush = () => seats.forEach(({ motor }) => motor?.hush());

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
        if (closer) aside += spun * dt;
        else round += spun * dt;
      }
      const goal = Number(closer && parked !== null);
      close = calm() ? goal : between(close + (goal > close ? dt : -dt) / NEARER, min(goal, close), max(goal, close));
      more = Boolean(rounds || spun) || close !== goal;
    } else if (mode !== "held") {
      pace(gap);
      flown = calm() ? 1 : min(1, flown + dt / FLIGHT);
      for (const seat of seats) {
        seat.feet = (mode === "race" && seat.since === null && drivers[seat.car].feet?.()) || still;
        seat.risen = calm() ? Number(seat.view === "above") : between(seat.risen + (seat.view === "above" ? dt : -dt) / 0.7, 0, 1);
      }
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
      if (!more) hush();
    }
    // Each of these is drawn where the picture is, which then covers it again.
    if (tones && wanted.length) for (const { into, ride, coat } of wanted.splice(0)) scene.portrait(into, { ...standing({ ride, coat }, { x: 0, y: 0, z: 0, heading: 0 }), pitch: 0 });
    draw();
    if (more) wake();
    else before = 0;
  };
  const wake = () => {
    asked ||= requestAnimationFrame(tick);
  };

  /** Everybody to their places. */
  const set = (plan: Plan, who: Driver[], against: boolean, views: readonly View[]) => {
    road = lay(plan);
    scene.lay(road);
    drivers = who;
    race = against ? line(road, who.map(({ id }) => id), LAPS, who.map(({ ride }) => ride)) : alone(road, who[0].id, who[0].ride);
    const { cars } = race;
    for (const { motor } of seats) motor?.close();
    was = cars.map(({ x, y, z, heading }) => ({ x, y, z, heading }));
    skins = cars.map(bare);
    [marks, marked, bits, left, since, began, ghosted] = [[], 0, [], 0, 0, null, null];
    seats = who.flatMap(({ hand }, car) => (hand ? [] : [car])).map((car, index): Seat => ({
      car, feet: still, view: views[index], pane: { x: 0, y: 0, width: 1, height: 1, foot: 0 }, risen: Number(views[index] === "above"), yaw: cars[car].heading, high: cars[car].y, shake: 0, wide: 0,
      said: "", placed: 0, wrong: 0, stuck: 0, since: null, written: pen(), motor: null, now: { time: 0, speed: 0, charge: 0, feet: still, tags: [], wrong: false, rough: 0 },
    }));
    divide();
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
      if (seats.length) divide();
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
      hush();
      road = lay(plan);
      scene.lay(road);
      mode = "model";
      flown = 0;
      spun = 0;
      rounds = calm() || !other ? 0 : -0.5;
      before = 0;
      wake();
    },
    /** What they'd drive, from close by, or nothing and it's the road they look at. It comes round to where it's looked at from, as the roads do. */
    approach(next: { ride: RideId; coat: number } | null) {
      closer = next !== null;
      if (next) {
        const ride = rideOf(next.ride);
        if (close > 0 && parked && parked.ride !== ride && !calm()) rounds = -0.6;
        parked = { ride, coat: next.coat };
      }
      if (mode === "model") wake();
    },
    /** One of them, drawn small into a canvas of theirs as soon as there's something to draw it with. */
    portrait(canvas: HTMLCanvasElement, id: RideId, coat: number) {
      const into = canvas.getContext("2d");
      if (!into) return;
      wanted = [...wanted.filter((each) => each.into !== into), { into, ride: rideOf(id), coat }];
      wake();
    },
    /** A hand turns it, by so much. When it lets go it goes on for a while. */
    turn(by: number) {
      if (mode !== "model") return;
      [holding, spun] = [true, 0];
      if (closer) aside += by;
      else round += by;
      wake();
    },
    letGo(speed: number) {
      holding = false;
      spun = calm() ? 0 : between(speed, -5, 5);
      if (mode === "model") wake();
    },
    /** Off they go. From where each of those who are playing looks at it is in the order they sit in. */
    start(plan: Plan, who: Driver[], against: boolean, views: readonly View[]) {
      set(plan, who, against, views);
      ghost = null;
      mode = "race";
      // Again, and there's nothing to fly down from.
      waits = calm() || flown >= 1 ? 3.4 : FLIGHT + 2.2;
      counted = -1;
      before = 0;
      wake();
    },
    /** From now on it's this lap you go after, in what it was driven in and in this colour. */
    after(path: Path, coat: number, ride: RideId) {
      ghost = { path, coat, ride: rideOf(ride) };
    },
    hold() {
      if (mode !== "race") return;
      mode = "held";
      hush();
    },
    goOn() {
      if (mode !== "held") return;
      mode = "race";
      [waits, counted, before] = [3, -1, 0];
      wake();
    },
    look(seat: number, next: View) {
      if (seats[seat]) seats[seat].view = next;
      if (mode === "race") wake();
    },
    stop() {
      cancelAnimationFrame(asked);
      heard.abort();
      for (const seat of seats) seat.motor?.close();
      scene.close();
    },
  };
}
