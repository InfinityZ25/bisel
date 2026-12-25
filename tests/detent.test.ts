/* Whether the three machines could be built: what's drawn and said of them, tried on the machines themselves. */
import { describe, expect, it } from "vitest";

import { about, names } from "../site/samples/detent/about.js";
import { APART } from "../site/samples/detent/gear/build.js";
import { GEAR, RATIO, cupTeeth, meshing, ringTeeth } from "../site/samples/detent/gear/teeth.js";
import { makeGear } from "../site/samples/detent/gear/machine.js";
import { makeBall } from "../site/samples/detent/ball/machine.js";
import { EDGE, REACH, atRest, legs, stand, step as roll } from "../site/samples/detent/ball/plate.js";
import { circle, placed, solid, type Mesh, type Ring } from "../site/samples/detent/gl/shape.js";
import { rad } from "../site/samples/detent/gl/matrix.js";
import { makePace } from "../site/samples/detent/pace.js";
import { AT, GEARED, MESH, buildWatch, driveRing, pinionRing } from "../site/samples/detent/watch/build.js";
import { BEATS, SLOWED, start, step } from "../site/samples/detent/watch/run.js";
import { table } from "../site/samples/detent/watch/table.js";
import { blocked, solve } from "../site/samples/detent/watch/works.js";

const TURN = Math.PI * 2;
/** How deep a point is inside an outline. It's less than nothing outside. */
function deep([x, y]: readonly [number, number], ring: Ring) {
  let [inside, near] = [false, Infinity];
  ring.forEach(([bx, by], i) => {
    const [ax, ay] = ring[(i + ring.length - 1) % ring.length];
    if (by > y !== ay > y && x < ((ax - bx) * (y - by)) / (ay - by) + bx) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    near = Math.min(near, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  });
  return inside ? near : -near;
}
const areaOf = (ring: Ring) => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)) / 2;
const sheetArea = ({ points, faces }: Mesh) => {
  let sum = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => faces[i + corner] * 6);
    sum += Math.abs((points[b] - points[a]) * (points[c + 1] - points[a + 1]) - (points[b + 1] - points[a + 1]) * (points[c] - points[a])) / 2;
  }
  return sum;
};

describe("the watch", () => {
  it("has the table its stones come to", () => {
    const worked = solve();
    table.forEach((stone, i) => stone.forEach((place, at) => {
      const other = worked[i][at];
      expect(place === null).toBe(other === null);
      if (place && other) for (const end of [0, 1] as const) expect(place[end]).toBeCloseTo(other[end], 2);
    }));
  });
  it("keeps itself going, six ticks a second, and no tooth goes into a stone", () => {
    const state = start();
    let into = 0;
    const look = () => [0, 1].forEach((stone) => blocked(stone, state.beta, state.wheel - 0.12) && into++);
    for (let i = 0; i < 480 * 120; i++) {
      step(state, 1 / 480);
      if (i % 24 === 0) look();
    }
    expect(state.top).toBeGreaterThan(140);
    expect(state.top).toBeLessThan(160);
    expect(Math.abs(state.ticks - 1 - (120 * BEATS) / SLOWED)).toBeLessThanOrEqual(1);
    // Pulled about by a hand that doesn't care.
    for (let i = 0; i < 480 * 30; i++) {
      const goal = Math.sin(i / 700) * 80 + Math.sin(i / 130) * 40;
      step(state, 1 / 480, state.phi + Math.max(-2.4, Math.min(2.4, (goal - state.phi) * 0.2)));
      if (i % 8 === 0) look();
    }
    expect(into).toBe(0);
  });
  it("starts by itself when it's wound, and stops when it isn't", () => {
    const state = start();
    Object.assign(state, { phi: 5, top: 0, far: 0 });
    for (let i = 0; i < 480 * 120; i++) step(state, 1 / 480);
    expect(state.top).toBeGreaterThan(140);
    state.wound = 0;
    for (let i = 0; i < 480 * 240; i++) step(state, 1 / 480);
    expect(state.top).toBeLessThan(40);
  });
  it("turns its seconds hand by wheels that pass each other", () => {
    let close = Infinity;
    for (let i = 0; i < 90; i++) {
      const wheel = i;
      const pinion = placed(pinionRing(), MESH.pinion - rad(wheel), ...AT.wheel);
      const drive = placed(driveRing(), MESH.drive + rad(wheel) / GEARED, ...AT.drive);
      for (const point of pinion) close = Math.min(close, -deep(point, drive));
      for (const point of drive) if (Math.hypot(point[0] - AT.wheel[0], point[1] - AT.wheel[1]) < 8) close = Math.min(close, -deep(point, pinion));
    }
    expect(close).toBeGreaterThan(-0.05);
    // 15 teeth, two ticks to a tooth, geared down by twelve: a minute of ticks.
    expect(15 * 2 * GEARED).toBe(60 * BEATS);
  });
});

describe("the gear", () => {
  it("has teeth that pass each other at every place of the crank", () => {
    const ring = ringTeeth();
    let worst = -Infinity;
    for (let i = 0; i <= 60; i++) {
      const cup = cupTeeth((i / 60) * 2.3 * TURN, GEAR.push);
      for (const point of cup) worst = Math.max(worst, -deep(point, ring));
      for (const point of ring) worst = Math.max(worst, deep(point, cup));
    }
    expect(worst).toBeLessThan(0);
    expect(meshing(GEAR.push)).toBeGreaterThan(12);
    expect(meshing(0)).toBe(0);
  });
  it("turns what comes out once for thirty of the crank, the other way", () => {
    const [before, after] = [cupTeeth(0, GEAR.push)[0], cupTeeth(TURN * RATIO, GEAR.push)[0]];
    expect(Math.hypot(before[0] - after[0], before[1] - after[1])).toBeLessThan(1e-6);
    expect(cupTeeth(0.3, GEAR.push).length).toBe(GEAR.cup * 4);
  });
  it("comes apart from the top down, and goes back the other way round", () => {
    const gear = makeGear({ onNotch() {}, onHand() {} });
    const lifts = () => ["cam", "bearing", "cup"].map((part) => gear.things.find((thing) => thing.part === part && thing.place && thing.place[14] !== 0)?.place?.[14] ?? 0);
    gear.set({ apart: 1 });
    for (let i = 0; i < 400; i++) {
      gear.tick(1 / 120, false);
      const [cam, , cup] = lifts();
      expect(cam).toBeGreaterThanOrEqual(cup);
    }
    expect(gear.reach.high).toBeCloseTo(91 + APART.cam, 1);
    expect(gear.read().mesh).toBe("0 of 60");
    gear.set({ apart: 0 });
    for (let i = 0; i < 400; i++) gear.tick(1 / 120, false);
    expect(gear.tick(1 / 120, false)).toBe(false);
    expect(gear.reach.high).toBe(91);
  });
});

describe("the ball", () => {
  it("stays on the plate, and no leg is asked for more than it has", () => {
    const state = atRest();
    let [least, most, out, seed] = [Infinity, 0, 0, 7];
    let goal: [number, number] = [0, 0];
    const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 480 * 60; i++) {
      if (i % 700 === 0) {
        const [angle, r] = [chance() * TURN, Math.sqrt(chance()) * EDGE];
        goal = [Math.cos(angle) * r, Math.sin(angle) * r];
      }
      if (i % 2900 === 0) state.ball.du += 200;
      roll(state, goal, 1 / 480);
      out = Math.max(out, Math.hypot(state.ball.u, state.ball.v));
      if (i % 8 === 0) for (const { length } of legs(stand(state.tilt.x, state.tilt.y))) [least, most] = [Math.min(least, length), Math.max(most, length)];
    }
    expect(out).toBeLessThanOrEqual(EDGE + 1e-9);
    expect(least).toBeGreaterThan(REACH.least);
    expect(most).toBeLessThan(REACH.most);
  });
  it("goes where it's pointed at, stops there, and then there's nothing left to draw", () => {
    const ball = makeBall({ onPath() {}, onBump() {} });
    ball.set({ path: "hand" });
    expect(ball.take(() => [40, -20], false)).toBe(true);
    ball.drop();
    let frames = 0;
    while (ball.tick(1 / 120, false) && frames < 2000) frames++;
    expect(frames).toBeLessThan(1500);
    expect(ball.read().off).toBe("0 cm");
    expect(ball.read().tilt).toBe("0.0°");
  });
  it("goes the way the page does when the arrows are pressed, wherever it's seen from", () => {
    const ball = makeBall({ onPath() {}, onBump() {} });
    ball.set({ path: "hand" });
    for (const around of [0, 1, 2.5, -2]) {
      ball.key("Home", false, around);
      ball.key("ArrowRight", false, around);
      expect(ball.say(around)).toBe("The ball goes 10 centimetres right of the middle");
      ball.key("Home", false, around);
      ball.key("ArrowDown", true, around);
      expect(ball.say(around)).toBe("The ball goes 24 centimetres this side of the middle");
    }
  });
});

describe("what they're drawn with", () => {
  it("cuts an outline with holes into triangles that cover it once", () => {
    const outline = driveRing();
    const holes = [0, 1, 2, 3, 4].map((i) => circle(7, 24, Math.cos((i / 5) * TURN) * 26, Math.sin((i / 5) * TURN) * 26));
    const mesh = solid().sheet(outline, holes, 0).done();
    expect(sheetArea(mesh)).toBeCloseTo(areaOf(outline) - holes.reduce((sum, hole) => sum + areaOf(hole), 0), 2);
  });
  it("has a normal and a place for every point of the watch, and no figure that isn't one", () => {
    for (const { mesh } of buildWatch().things) {
      expect(mesh.points.every(Number.isFinite)).toBe(true);
      expect(Math.max(...[mesh.faces.reduce((most, face) => Math.max(most, face), 0)])).toBeLessThan(mesh.points.length / 6);
    }
  });
  it("gives every part it names something to look at", () => {
    const built = { watch: buildWatch().things, gear: makeGear({ onNotch() {}, onHand() {} }).things, ball: makeBall({ onPath() {}, onBump() {} }).things };
    for (const name of names) for (const { id } of about[name].parts) expect(built[name].some(({ part }) => part === id), `${name}/${id}`).toBe(true);
  });
});

describe("how finely it's drawn", () => {
  const run = (pace: ReturnType<typeof makePace>, frames: number, gap: (share: number) => number) => {
    for (let i = 0; i < frames; i++) pace.next(gap(pace.share) / 1000);
    return pace.share;
  };
  it("is as fine as can be while it keeps up, on a quick screen and a slow one", () => {
    expect(run(makePace(), 2000, () => 8.3)).toBe(1);
    expect(run(makePace(), 2000, () => 16.7)).toBe(1);
  });
  it("is coarser when that helps, and no coarser than it has to be", () => {
    const share = run(makePace(), 4000, (share) => 34 * share ** 2);
    expect(share).toBeLessThan(1);
    expect(34 * share ** 2).toBeLessThan(23);
  });
  it("goes back when fewer dots didn't help", () => {
    expect(run(makePace(), 2000, () => 40)).toBe(1);
  });
  it("doesn't take a pause for being late", () => {
    const pace = makePace();
    for (let i = 0; i < 400; i++) pace.next(i % 10 ? 0.0083 : 3);
    expect(pace.share).toBe(1);
  });
  it("says so when nothing here can draw this, and is then content with 30 a second", () => {
    const pace = makePace();
    run(pace, 7, () => 150);
    expect(pace.crawling).toBe(false);
    run(pace, 1, () => 150);
    expect(pace.crawling).toBe(true);
    expect(run(pace, 200, () => 33.3)).toBe(1);
    // A page that's busy for a moment isn't that.
    const busy = makePace();
    for (let i = 0; i < 100; i++) busy.next(i % 5 ? 0.0083 : 0.09);
    expect(busy.crawling).toBe(false);
  });
});
