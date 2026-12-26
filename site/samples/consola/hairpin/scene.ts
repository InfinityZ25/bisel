/*
 * All that's seen of it, for the graphics card. A place is handed over once,
 * when somebody chooses it. After that a picture only says where the cars are and
 * where it's looked at from.
 */
import { about, move, size, times, turn, type Matrix } from "../../volta/body/matrix.js";
import { bodies } from "./bodies.js";
import { wheel, type Tyre } from "./car.js";
import { makeCard, type Shape } from "./card.js";
import { focalOf, overlook, see, type Eye } from "./eye.js";
import { CORNER, landOf, REACH, SEA, type Kind } from "./land.js";
import type { Pane } from "./panes.js";
import type { Ride, RideId } from "./rides.js";
import { drop, highAt, KERB, VERGE, type Road } from "./road.js";
import { carFragment, carVertex, dialFragment, dialVertex, glowFragment, glowVertex, landFragment, landVertex, nothing, roadFragment, roadVertex, skyFragment, skyVertex, waterFragment, worldFragment, worldVertex } from "./shaders.js";
import { LIGHTS, RAIL, shapes, slice } from "./shapes.js";
import { stuff, type Rgb, type Tones } from "./tones.js";

/** A car as it's seen. */
export type Seen = {
  ride: Ride;
  x: number; y: number; z: number; heading: number;
  /** Nose up, and leaning to its right, as the road does. */
  pitch: number; roll: number;
  /** The same, and only of what stands on its wheels. A motorbike does it with all it has. */
  dive: number; sway: number;
  steer: number;
  /** How far round its wheels are. */
  rolled: number;
  /** What it's painted in, and what whoever sits in it wears. */
  coat: Rgb; helmet: Rgb;
  braking: number; pushing: number;
  /** Less than 1 and it's somebody who was here before. */
  clear: number;
};
/** One light or one shade: from here to there, how wide at each, its colour and how much it covers, the ground under it, and what kind. */
export type Glow = readonly [x: number, y: number, z: number, wide: number, tx: number, ty: number, tz: number, wider: number, red: number, green: number, blue: number, covers: number, ground: number, kind: number];
export type Picture = {
  /** The piece of the whole that this is, in pixels from the upper left corner. */
  pane: Pane;
  eye: Eye;
  cars: readonly Seen[];
  /** How much larger than they are they're drawn, for whoever looks from far above. */
  grown: number;
  /** 0 for a model that stands in the room, 1 for being in it. */
  air: number;
  /** How far round the first car there are shades, in metres, if it isn't as far as somebody needs who drives. */
  reach?: number;
  /** How much of the haze there is: none of it for whoever looks down through it. */
  haze: number;
  /** Seconds, for what goes round, and how glad everybody is. */
  time: number;
  cheer: number;
  /** The dial round the first car. */
  dial: { shown: number; speed: number; /** In km/h, as it's written. */ says: number } | null;
  /** The three lights over the line: how many are on, and whether they're the last. */
  lights: number;
  go: boolean;
  floor: readonly Glow[];
  glows: readonly Glow[];
};

const { abs, cos, sin, max, min, hypot, PI, round } = Math;
/** How many of each there's room for. */
const [FLOORS, AIRS] = [420, 260];
/** The land as a net: so many rings from its middle out, and so many places round each. */
const [RINGS, ROUND] = [74, 296];
/** What the dial goes up to, in km/h. */
export const FULL = 300;
const none = move(0, 0, 0);
/** Every corner of the room one of them takes up, wherever it stands. */
export const cornersOf = ({ nose, tail, wide, high }: Ride, { x, y, z, heading }: Pick<Seen, "x" | "y" | "z" | "heading">) => {
  const [c, s] = [cos(heading), sin(heading)];
  return [nose, tail].flatMap((ahead) => [-wide, wide].flatMap((aside) => [0, high].map((up) => [x + c * ahead - s * aside, y + up, z + s * ahead + c * aside] as const)));
};

/** A place on the side of the land, so far round from 0 to 1. */
function rim(share: number) {
  const straight = 2 * (REACH - CORNER);
  const long = 4 * straight + 2 * PI * CORNER;
  let at = share * long;
  for (let side = 0; side < 4; side++) {
    const facing = (side * PI) / 2;
    const [ox, oz] = [cos(facing), sin(facing)];
    if (at <= straight) return [ox * REACH - oz * (at - straight / 2), oz * REACH + ox * (at - straight / 2)];
    at -= straight;
    const bow = (PI / 2) * CORNER;
    if (at <= bow) {
      const angle = facing + at / CORNER;
      const [cx, cz] = [(ox - oz) * (REACH - CORNER), (oz + ox) * (REACH - CORNER)];
      return [cx + cos(angle) * CORNER, cz + sin(angle) * CORNER];
    }
    at -= bow;
  }
  return [REACH, 0];
}

/** Digits side by side, and what they're digits of. */
function printed() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1408, height: 256 });
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.font = '600 232px "Geist Variable", system-ui, sans-serif';
  pen.textAlign = "center";
  for (let digit = 0; digit < 10; digit++) {
    pen.save();
    pen.translate(digit * 128 + 64, 214);
    pen.scale(0.86, 1.12);
    pen.fillText(String(digit), 0, 0);
    pen.restore();
  }
  return canvas;
}

export type Scene = NonNullable<ReturnType<typeof makeScene>>;
export function makeScene(canvas: HTMLCanvasElement) {
  const card = makeCard(canvas);
  if (!card) return null;
  const { gl } = card;
  const world = card.program(worldVertex, worldFragment);
  const worldShade = card.program(worldVertex, nothing);
  const ground = card.program(landVertex, landFragment);
  const water = card.program(landVertex, waterFragment);
  const tar = card.program(roadVertex, roadFragment);
  const sky = card.program(skyVertex, skyFragment);
  const car = card.program(carVertex, carFragment);
  const carShade = card.program(carVertex, nothing);
  const dial = card.program(dialVertex, dialFragment);
  const glow = card.program(glowVertex, glowFragment);
  const lit = [world, ground, water, tar, car];
  const [mirrored, shades] = [card.picture("colour"), card.picture("depth")];

  /** Whatever nobody drives is never made. */
  const forms = new Map<RideId | Tyre, Shape>();
  const formOf = (id: RideId | Tyre) => {
    let form = forms.get(id);
    if (!form) {
      const { points, faces } = id in bodies ? bodies[id as RideId]() : wheel(id as Tyre);
      forms.set(id, (form = card.hold(points, [3, 3, 1], faces)));
    }
    return form;
  };
  const plane = card.hold(new Float32Array([[-5, -5], [5, -5], [-5, 5], [5, -5], [5, 5], [-5, 5]].flatMap(([x, z]) => [x, 0, z])), [3]);
  const whole = card.hold(new Float32Array(3), [1]);
  const six = () => card.hold(new Float32Array(6), [1]);
  const [floors, airs] = [six(), six()];
  const [lists, fill] = [[new Float32Array(FLOORS * 14), new Float32Array(AIRS * 14)], [card.spread(floors, 1, [4, 4, 4, 2], FLOORS * 14), card.spread(airs, 1, [4, 4, 4, 2], AIRS * 14)]];
  floors.times = airs.times = 0;
  let figures: WebGLTexture | null = null;

  let tones: Tones | null = null;
  /** What the place is made of, once it has been handed over. */
  let place: { road: Road; land: Shape; water: Shape | null; tar: Shape; rail: Shape; skirt: Shape; things: Shape[]; half: number; sea: boolean; lamps: Glow[]; pools: Glow[] } | null = null;

  /** The road and what it lies in, as shapes. Until the next place is chosen they stay with the card. */
  const lay = (road: Road) => {
    if (place?.road === road) return;
    if (place) for (const each of [place.land, place.water, place.tar, place.rail, place.skirt, ...place.things]) if (each) card.forget(each);
    const land = landOf(road);
    // The land, in rings: each a smaller one of its own outline.
    const edge = Array.from({ length: ROUND }, (_, index) => rim(index / ROUND));
    const count = 1 + RINGS * ROUND;
    const at = (ring: number, index: number) => (ring === 0 ? 0 : 1 + (ring - 1) * ROUND + ((index + ROUND) % ROUND));
    const places = new Float32Array(count * 3);
    places.set([0, land.high(0, 0), 0]);
    for (let ring = 1; ring <= RINGS; ring++) for (let index = 0; index < ROUND; index++) {
      const share = ring / RINGS;
      const [x, z] = edge[index].map((each) => each * share);
      places.set([x, land.high(x, z), z], at(ring, index) * 3);
    }
    const points = new Float32Array(count * 6);
    const faces: number[] = [];
    for (let ring = 0; ring <= RINGS; ring++) for (let index = 0; index < (ring ? ROUND : 1); index++) {
      const own = at(ring, index);
      const [a, b, c, d] = [at(min(RINGS, ring + 1), index), at(max(0, ring - 1), index), at(ring, index + 1), at(ring, index - 1)].map((each) => places.subarray(each * 3, each * 3 + 3));
      const [u, v] = [[0, 1, 2].map((axis) => a[axis] - b[axis]), [0, 1, 2].map((axis) => c[axis] - d[axis])];
      const n = ring ? [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]] : [0, 1, 0];
      const long = hypot(...n) * (n[1] < 0 ? -1 : 1) || 1;
      points.set([...places.subarray(own * 3, own * 3 + 3), n[0] / long, n[1] / long, n[2] / long], own * 6);
      if (ring === RINGS) continue;
      faces.push(at(ring, index), at(ring + 1, index), at(ring + 1, index + 1));
      if (ring) faces.push(at(ring, index), at(ring + 1, index + 1), at(ring, index + 1));
      else for (let next = 1; next < ROUND; next++) faces.push(0, at(1, next), at(1, next + 1));
    }

    // Its side: a cut edge that catches the light, and what's under the grass.
    const side: number[] = [];
    const sided: number[] = [];
    const foot = -17;
    const strip = (from: (index: number) => number[], to: (index: number) => number[], of: number, up: number) => {
      const first = side.length / 7;
      for (let index = 0; index <= ROUND; index++) {
        const [x, z] = edge[index % ROUND];
        const [bx, bz] = [edge[(index + 1) % ROUND][0] - edge[(index + ROUND - 1) % ROUND][0], edge[(index + 1) % ROUND][1] - edge[(index + ROUND - 1) % ROUND][1]];
        const wide = hypot(bx, bz);
        const [nx, nz] = [bz / wide, -bx / wide];
        for (const [out, y] of [from(index % ROUND), to(index % ROUND)]) side.push(x + nx * out, y, z + nz * out, nx * (1 - up), up, nz * (1 - up), of);
        if (index) sided.push(...[-2, -1, 0, -1, 1, 0].map((each) => first + index * 2 + each));
      }
    };
    const tops = edge.map(([x, z]) => land.high(x, z));
    const wet = (index: number) => land.sea && tops[index] < SEA;
    const top = (index: number) => (wet(index) ? SEA : tops[index]);
    strip((index) => [0, top(index)], (index) => [1.7, top(index) - 1.7], stuff("lip"), 0.7);
    strip((index) => [1.7, top(index) - 1.7], (index) => [1.7, wet(index) ? tops[index] - 1.7 : top(index) - 1.8], stuff("sea"), 0);
    strip((index) => [1.7, min(top(index) - 1.7, tops[index] - 1.7)], (index) => [1.7, min(tops[index] - 6, foot + 5)], stuff("earth"), 0);
    strip((index) => [1.7, min(tops[index] - 6, foot + 5)], () => [1.7, foot], stuff("loam"), 0);

    // The road, slice by slice.
    const { half } = road;
    const cuts = slice(half);
    const across = [...cuts.map((each) => -each).reverse(), 0, ...cuts];
    const wide = across.length;
    const way = new Float32Array((road.count + 1) * wide * 10);
    const laid: number[] = [];
    for (let index = 0; index <= road.count; index++) {
      const each = index % road.count;
      across.forEach((to, column) => {
        const [sideways, on] = [[-road.across[each], road.ahead[each]], [road.ahead[each], road.across[each]]];
        const far = abs(to) - half;
        const fall = far > KERB + 0.4 ? 1.5 : drop(far);
        const lean = abs(to) > half + KERB ? -Math.sign(to) * 0.15 : road.bank[each];
        const n = [-sideways[0] * lean - on[0] * road.slope[each], 1, -sideways[1] * lean - on[1] * road.slope[each]];
        const long = hypot(...n);
        way.set([road.x[each] + sideways[0] * to, road.y[each] + road.bank[each] * max(-half - KERB, min(half + KERB, to)) - fall, road.z[each] + sideways[1] * to, n[0] / long, n[1] / long, n[2] / long, to, index * road.step, road.bend[each], road.line[each]], (index * wide + column) * 10);
        if (index < road.count && column < wide - 1) {
          const corner = index * wide + column;
          laid.push(corner, corner + wide, corner + 1, corner + 1, corner + wide, corner + wide + 1);
        }
      });
    }
    // And the rail beside it.
    const railed: number[] = [];
    const rails: number[] = [];
    for (const to of [-1, 1]) for (let part = 0; part < RAIL.length - 1; part++) for (let index = 0; index <= road.count; index++) {
      const each = index % road.count;
      const [sx, sz] = [-road.across[each] * to, road.ahead[each] * to];
      const y = highAt(road, each * road.step, to * (half + VERGE));
      const [[a, b], [c, d]] = [RAIL[part], RAIL[part + 1]];
      const [up, out] = [-(c - a), d - b];
      const long = hypot(up, out) || 1;
      for (const [far, high] of [[a, b], [c, d]]) railed.push(road.x[each] + sx * (half + VERGE + far), y + high, road.z[each] + sz * (half + VERGE + far), (-sx * out) / long, part === 4 ? 1 : -up / long, (-sz * out) / long, stuff("steel"));
      if (index) rails.push(...[-2, -1, 0, -1, 1, 0].map((next) => railed.length / 7 - 2 + next));
    }

    const stands = shapes(half);
    const things = (Object.keys(stands) as Kind[]).flatMap((kind) => {
      const all = land.things.filter((thing) => thing.kind === kind);
      if (!all.length) return [];
      const form = card.hold(stands[kind].points, [3, 3, 1], stands[kind].faces);
      card.spread(form, 3, [4, 4], new Float32Array(all.flatMap(({ x, y, z, turn, size, tint, spin = 0, hop = 0 }) => [x, y, z, turn, size, tint, spin, hop])));
      return [form];
    });
    const alone = (list: number[], corners: number[]) => {
      const shape = card.hold(new Float32Array(list), [3, 3, 1], new Uint32Array(corners));
      card.spread(shape, 3, [4, 4], new Float32Array([0, 0, 0, 0, 1, 0.5, 0, 0]));
      return shape;
    };
    const ring = Array.from({ length: 24 * ROUND }, (_, index) => [Math.floor(index / ROUND) + 1, index % ROUND]).flatMap(([out, index]) => [edge[index][0] * (out / 24), SEA, edge[index][1] * (out / 24), 0, 1, 0]);
    const rung = Array.from({ length: 23 * ROUND }, (_, index) => [Math.floor(index / ROUND), index % ROUND]).flatMap(([out, index]) => {
      const [a, b] = [out * ROUND + index, out * ROUND + ((index + 1) % ROUND)];
      return [a, a + ROUND, b, b, a + ROUND, b + ROUND];
    });
    place = {
      road, half, sea: land.sea,
      land: card.hold(points, [3, 3], new Uint32Array(faces)),
      water: land.sea ? card.hold(new Float32Array(ring), [3, 3], new Uint32Array(rung)) : null,
      tar: card.hold(way, [3, 3, 4], new Uint32Array(laid)),
      rail: alone(railed, rails),
      skirt: alone(side, sided),
      things, lamps: [], pools: [],
    };
    warm();
  };
  /** The lamps' own light, in the colour of the hour. */
  const warm = () => {
    if (!place || !tones) return;
    const { lamps } = landOf(place.road);
    const [r, g, b] = tones.lampWarm;
    place.lamps = tones.night ? lamps.map(({ x, y, z, ground }) => [x, y, z, 2.1, x, y, z, 2.1, r * 0.8, g * 0.8, b * 0.8, 0, ground, 0] as const) : [];
    place.pools = tones.night ? lamps.map(({ x, z, ground }) => [x, ground + 0.1, z, 11, x, ground + 0.1, z, 11, r * 0.34, g * 0.34, b * 0.34, 0, ground, 3] as const) : [];
  };

  /** One car, in as many pieces as it has. */
  const put = (program: typeof car, { ride, x, y, z, heading, pitch, roll, dive, sway, steer, rolled }: Seen, grown: number) => {
    const at = times(times(move(x, y, z), times(turn("y", -heading), size(grown, grown, grown))), times(turn("z", pitch), turn("x", roll)));
    const [{ x: behind, round: axle }] = ride.wheels;
    // Its wheels stay on the road when the rest of it leans. A motorbike leans as one, and rears up round the wheel behind.
    const whole = ride.leans > 0;
    const leant = whole ? times(times(at, turn("x", sway)), about(dive > 0 ? behind : -behind, axle, 0, "z", dive)) : times(at, times(turn("z", dive), turn("x", sway)));
    for (const { x, z, round, wide, turns } of ride.wheels) {
      const out = turns ? times(move(x, round, z), turn("y", -steer * (whole ? 0.12 : 0.4))) : move(x, round, z);
      program.set({ part: times(times(whole ? leant : at, out), times(turn("z", -rolled / round), times(z < 0 ? turn("y", PI) : none, size(round, round, wide)))) });
      card.draw(formOf(ride.lugs ? "lugs" : z ? "plain" : "both"));
    }
    program.set({ part: leant });
    card.draw(formOf(ride.id));
  };
  /** What all of a car's skin has to know, whoever sits in it. */
  const skin = ({ second, band, tail, head, skyHigh, skyMid, skyLow, road, charge }: Tones) => ({ second, band, tail, head, skyHigh, skyMid, skyLow, road, charge });
  /** One of them on its own, as large as what it's drawn into, for whoever is choosing. It's drawn in a corner of the picture and taken from there, so the picture itself has to be drawn again. */
  const portrait = (into: CanvasRenderingContext2D, seen: Seen) => {
    if (!tones || gl.isContextLost()) return;
    const { width, height } = into.canvas;
    const focal = focalOf(20);
    const eye = overlook(cornersOf(seen.ride, seen), 0.62, 0.2, focal, width / height, { left: -0.98, right: 0.98, top: 0.96, bottom: -0.96 }, 2);
    const sight = see(eye, width / height, 1, 200);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    const dark = Number(tones.night);
    car.use();
    car.set({ ...skin(tones), view: sight.view, eye: sight.eye, sun: [0.5, 0.7, 0.5], haze: tones.skyLow, ridge: tones.ridge, night: dark, fog: 0, air: 0, shaded: 0, texel: 1, shadeView: none, shades: 0, lampAt: new Float32Array(16), lampTo: new Float32Array(16), mirror: 1, coat: seen.coat, helmet: seen.helmet, braking: 0, pushing: 0, clear: 1, low: seen.ride.low, ground: 0 });
    put(car, seen, 1);
    gl.disable(gl.SCISSOR_TEST);
    into.clearRect(0, 0, width, height);
    into.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  };

  let dense = 1;
  /** One piece of the picture. What's read back from the wet of the road is as large as the largest of them. */
  const draw = ({ pane, eye, cars, grown, air, reach: around, haze, time, cheer, dial: shown, lights, go, floor, glows }: Picture, most: readonly [number, number]): Matrix => {
    if (!tones || !place) return none;
    const { night } = tones;
    const [left, right, top, bottom] = [pane.x, pane.x + pane.width, pane.y, pane.y + pane.height].map((each) => round(each * dense));
    const [width, height] = [max(1, right - left), max(1, bottom - top)];
    const corner = [left, canvas.height - bottom] as const;
    const aspect = width / height;
    const above = hypot(eye.x - eye.tx, eye.y - eye.ty, eye.z - eye.tz);
    const sight = see(eye, aspect, max(0.4, above * 0.06), above + 1500);
    const [first] = cars;
    // Low enough for the shades to be long, and never in the way of the road ahead.
    const sun = night ? [0.42, 0.34, -0.84] : [0.56, 0.6, -0.57];

    // The lights over the line, each a lamp in a dark box.
    const { road } = place;
    const [hx, hz] = [road.ahead[0], road.across[0]];
    const [on, off] = [go ? [0.3, 1, 0.5] : [1, 0.2, 0.12], [0.09, 0.03, 0.03]];
    const gantry = LIGHTS.map(({ x, y, z }, index): Glow => {
      const [r, g, b] = index < lights ? on : off;
      const [px, pz] = [road.x[0] + hx * x - hz * z, road.z[0] + hz * x + hx * z];
      return [px, road.y[0] + y, pz, index < lights ? 1.9 : 1.5, px, road.y[0] + y, pz, 1, r, g, b, index < lights ? 0.6 : 0.9, road.y[0], 1];
    });
    const hand = (list: Float32Array, into: (typeof fill)[number], all: readonly Glow[], room: number) => {
      const much = min(room, all.length);
      for (let index = 0; index < much; index++) list.set(all[index], index * 14);
      into(list.subarray(0, much * 14), much);
    };
    hand(lists[0], fill[0], [...place.pools, ...floor], FLOORS);
    hand(lists[1], fill[1], [...gantry, ...(air > 0.02 ? place.lamps : place.lamps.map((each) => [...each.slice(0, 3), 5.5, ...each.slice(4)] as unknown as Glow)), ...glows], AIRS);

    const near = cars.filter(({ clear }) => clear === 1).slice(0, 4);
    const lampAt = new Float32Array(16);
    const lampTo = new Float32Array(16);
    if (night && air > 0.02) near.forEach(({ ride: { head }, x, y, z, heading, pitch }, index) => {
      const [c, s] = [cos(heading), sin(heading)];
      const down = -0.035 + pitch;
      lampAt.set([x + c * head.x, y + head.y + 0.22, z + s * head.x, 1], index * 4);
      lampTo.set([c * cos(down), sin(down), s * cos(down), (index ? 0.75 : 1) * air], index * 4);
    });

    // By day the sun throws shades: near by when we're in it, and everywhere when it stands before us.
    const reach = around ?? (air > 0.5 ? 92 : 470);
    let shadeView: Matrix = none;
    const fine = min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    if (!night) {
      const [cx, cy, cz] = around ? [first.x, first.y, first.z] : air > 0.5 ? [first.x + cos(first.heading) * 44, first.y, first.z + sin(first.heading) * 44] : [0, 0, 0];
      const eyeOf = { x: cx + sun[0] * 600, y: cy + sun[1] * 600, z: cz + sun[2] * 600, tx: cx, ty: cy, tz: cz, focal: 1, roll: 0, sx: 0, sy: 0 };
      const { right: along, up } = see(eyeOf, 1, 1, 2);
      // It moves by whole dots, or every edge would crawl.
      const dot = (2 * reach) / fine;
      const [a, b] = [along, up].map((way) => round((way[0] * cx + way[1] * cy + way[2] * cz) / dot) * dot);
      const c = sun[0] * cx + sun[1] * cy + sun[2] * cz;
      const deep = around || air > 0.5 ? 260 : 700;
      shadeView = new Float32Array([along[0] / reach, up[0] / reach, -sun[0] / deep, 0, along[1] / reach, up[1] / reach, -sun[1] / deep, 0, along[2] / reach, up[2] / reach, -sun[2] / deep, 0, -a / reach, -b / reach, c / deep, 1]);
      shades.open(fine, fine);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.4, 3);
      worldShade.use();
      worldShade.set({ view: shadeView, mirror: 1, time, cheer });
      for (const each of [...place.things, place.rail]) card.draw(each);
      carShade.use();
      carShade.set({ view: shadeView, mirror: 1, ground: 0 });
      for (const each of cars) if (each.clear === 1) put(carShade, each, grown);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    const { skyHigh, skyMid, skyLow } = tones;
    const common = { view: sight.view, eye: sight.eye, sun, haze: skyLow.map((each, index) => each * 0.82 + skyMid[index] * 0.18), ridge: tones.ridge, night: Number(night), fog: (night ? 0.0046 : 0.0034) * haze, air, shaded: Number(!night), texel: (2 * reach) / fine, shadeView, shades: 0, lampAt, lampTo, mirror: 1, time, cheer, lens: [eye.focal / aspect, eye.focal] };
    for (const each of lit) {
      each.use();
      each.set(common);
    }
    world.use();
    world.set({ lit: tones.lit, shade: tones.shade, beam: tones.beam });
    const cast = (mirror: number) => {
      car.use();
      car.set({ mirror, ...skin(tones!) });
      for (const each of cars) {
        if (mirror < 0 && each.clear < 1) continue;
        car.set({ coat: each.coat, helmet: each.helmet, braking: each.braking, pushing: each.pushing, clear: each.clear, low: each.ride.low, ground: each.y });
        put(car, each, grown);
      }
    };
    card.lay(shades.texture, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const gloss = (night ? 0.95 : 0.16) * air;
    if (gloss > 0.01) {
      // What stands over the road, upside down, in a picture half as fine: the road makes a blur of it anyway.
      mirrored.open(...most, max(1, min(most[0], width >> 1)), max(1, min(most[1], height >> 1)));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      world.use();
      world.set({ mirror: -1 });
      for (const each of place.things) card.draw(each);
      world.set({ mirror: 1 });
      cast(-1);
      glow.use();
      glow.set({ ...common, mirror: -1 });
      gl.depthMask(false);
      card.draw(airs);
      gl.depthMask(true);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(...corner, width, height);
    // Only its own piece is wiped, and nothing of it reaches into another.
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(...corner, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    ground.use();
    ground.set({ field: tones.field, fieldDark: tones.fieldDark, furrow: tones.furrow, meadow: tones.meadow, stone: tones.lit.subarray(stuff("stone") * 3, stuff("stone") * 3 + 3), gravel: tones.gravel, sea: Number(place.sea) });
    card.draw(place.land);
    card.lay(mirrored.texture, 1);
    tar.use();
    tar.set({ road: tones.road, roadFar: tones.roadFar, roadLit: tones.roadLit, seam: tones.seam, paint: tones.paint, kerb: tones.kerb, gravel: tones.gravel, field: tones.field, meadow: tones.meadow, skyLow, skyMid, half_: place.half, gloss, mirrored: 1, size: [width, height], corner, filled: [min(1, (width >> 1) / most[0]), min(1, (height >> 1) / most[1])] });
    card.draw(place.tar);
    if (place.water) {
      water.use();
      water.set({ water: tones.water, waterNear: tones.waterNear, glitter: tones.glitter });
      card.draw(place.water);
    }
    if (air > 0.002) {
      // Last of what's solid, and only where nothing else is.
      gl.depthFunc(gl.LEQUAL);
      sky.use();
      sky.set({ ...common, forward: sight.forward, right: sight.right, up: sight.up, skyHigh, skyMid, skyLow, sunTone: tones.sun, cloud: tones.cloud, cloudShade: tones.cloudShade, hillFar: tones.hillFar, hillMid: tones.hillMid, hillNear: tones.hillNear, field: tones.field, fieldDark: tones.fieldDark, water: tones.water, sea: Number(place.sea), rough: place.road.id === "pass" ? 2.1 : 1 });
      card.draw(whole);
    }
    // What only lies on the road goes under whatever stands on it.
    gl.depthMask(false);
    glow.use();
    glow.set(common);
    card.draw(floors);
    if (shown && shown.shown > 0.01) {
      figures ??= card.print(printed());
      card.lay(figures, 2);
      const { x, y, z, heading, pitch, roll } = first;
      const says = String(max(0, min(999, shown.says)));
      const each = [...says].map(Number);
      dial.use();
      // It lies on the road however that bends under it.
      gl.disable(gl.DEPTH_TEST);
      dial.set({ view: sight.view, part: times(times(move(x, y + 0.03, z), turn("y", -heading)), times(turn("z", pitch), times(turn("x", roll), times(move(0.2, 0, 0), size(first.ride.dial, 1, first.ride.dial))))), dial: tones.dial, dialEdge: tones.dialEdge, figure: tones.figure, charge: tones.charge, speed: min(1, shown.speed), shown: shown.shown, night: Number(night), print: 2, digits: [each[0], each[1] ?? -1, each[2] ?? -1, (3 - each.length) / 2] });
      card.draw(plane);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true);
    world.use();
    for (const each of place.things) card.draw(each);
    card.draw(place.rail);
    if (air < 0.98) card.draw(place.skirt);
    cast(1);
    gl.depthMask(false);
    glow.use();
    card.draw(airs);
    gl.depthMask(true);
    gl.disable(gl.SCISSOR_TEST);
    return sight.view;
  };
  return {
    lay,
    portrait,
    resize(width: number, height: number, density: number) {
      dense = density;
      canvas.width = max(1, round(width * density));
      canvas.height = max(1, round(height * density));
    },
    get dense() {
      return dense;
    },
    paint(next: Tones) {
      tones = next;
      warm();
    },
    /** All the pieces there are. What it gives back is where each place has ended up in each. */
    draw(pictures: readonly Picture[]): Matrix[] {
      if (!tones || !place || gl.isContextLost()) return pictures.map(() => none);
      const most = [max(...pictures.map(({ pane }) => pane.width)), max(...pictures.map(({ pane }) => pane.height))].map((each) => max(1, round(each * dense) >> 1)) as [number, number];
      return pictures.map((each) => draw(each, most));
    },
    /** Whether the card has worked out how to paint, which takes it a moment the first time. */
    ready: card.ready,
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
