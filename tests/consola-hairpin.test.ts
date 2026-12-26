import { describe, expect, it } from "vitest";

import { still, type Feet } from "../site/samples/consola/hairpin/feet.js";
import { alone, drive, EVERY, follow, NAN, RUN } from "../site/samples/consola/hairpin/lap.js";
import { byItself, eased, kindly, LAPS, line, order, step, TICK, type Happened, type Race } from "../site/samples/consola/hairpin/race.js";
import { nextRide, rideOf, rides } from "../site/samples/consola/hairpin/rides.js";
import { highAt, KERB, lay, locate, placeAt, plans, turned, VERGE } from "../site/samples/consola/hairpin/road.js";
import { rivals } from "../site/samples/consola/hairpin/who.js";
import { begin, change, recall } from "../site/samples/consola/save.js";

const roads = plans.map((plan) => [plan.name, plan] as const);
/** So many seconds of it, and all that was said meanwhile. */
const go = (race: Race, seconds: number, feet: (race: Race, index: number) => Feet) => {
  const said: Happened[] = [];
  for (let left = Math.round(seconds / TICK); left > 0; left--) said.push(...step(race, (_, index) => feet(race, index)));
  return said;
};
const flat = (more: Partial<Feet> = {}): Feet => ({ ...still, go: 1, ...more });

describe("the roads of Hairpin", () => {
  it.each(roads)("%s comes back to where it began, without a step in it", (_, plan) => {
    const road = lay(plan);
    for (let index = 0; index < road.count; index++) {
      const next = (index + 1) % road.count;
      expect(Math.hypot(road.x[next] - road.x[index], road.z[next] - road.z[index])).toBeCloseTo(road.step, 0);
      expect(Math.abs(turned(road.heading[next] - road.heading[index]))).toBeLessThan(0.2);
      expect(Math.abs(road.y[next] - road.y[index])).toBeLessThan(road.step * 0.2);
    }
  });
  it.each(roads)("%s never runs through itself, unless it's over a bridge", (_, plan) => {
    const road = lay(plan);
    const near = (road.half + KERB) * 2;
    for (let one = 0; one < road.count; one += 3) for (let other = one; other < road.count; other += 3) {
      const between = Math.min(other - one, road.count - other + one) * road.step;
      if (between < near * 3) continue;
      const far = Math.hypot(road.x[one] - road.x[other], road.z[one] - road.z[other]);
      if (far < near) expect(Math.abs(road.y[one] - road.y[other])).toBeGreaterThan(3);
    }
  });
  it.each(roads)("%s has a best line that stays on it, and a pace somebody can keep", (_, plan) => {
    const road = lay(plan);
    for (let index = 0; index < road.count; index++) {
      expect(Math.abs(road.line[index])).toBeLessThan(road.half);
      expect(road.pace[index]).toBeGreaterThan(8);
    }
  });
  it("finds a place on it again, from wherever that is", () => {
    const road = lay(plans[1]);
    for (const [at, side] of [[12, 0], [400, 3], [road.long - 5, -4]]) {
      const { x, z } = placeAt(road, at, side);
      const spot = locate(road, x, z);
      expect(spot.at).toBeCloseTo(at, 0);
      expect(spot.side).toBeCloseTo(side, 1);
    }
  });
});

describe("a car", () => {
  const road = lay(plans[0]);
  it("goes nowhere while it's being counted, nor by itself", () => {
    const race = line(road, ["vera"], LAPS);
    race.clock = -1;
    go(race, 0.9, () => flat());
    expect(race.cars[0].speed).toBe(0);
    race.clock = 0;
    go(race, 1, () => still);
    expect(race.cars[0].at).toBeCloseTo(-14, 1);
  });
  it("gets quicker, stops when it's told to and then goes back", () => {
    const race = line(road, ["vera"], LAPS);
    go(race, 3, () => eased(race, race.cars[0], flat()));
    const fast = race.cars[0].speed;
    expect(fast).toBeGreaterThan(30);
    go(race, 1.6, () => eased(race, race.cars[0], { ...still, brake: 1 }));
    expect(race.cars[0].speed).toBeLessThan(1);
    go(race, 1.5, () => ({ ...still, brake: 1 }));
    expect(race.cars[0].speed).toBeLessThan(-2);
  });
  it("fills its battery with the brakes, and is quicker for as long as that lasts", () => {
    const race = line(road, ["vera"], LAPS);
    const [car] = race.cars;
    go(race, 2.5, () => eased(race, car, flat()));
    const before = car.charge;
    go(race, 0.5, () => eased(race, car, { ...still, brake: 1 }));
    expect(car.charge).toBeGreaterThan(before);
    const [plain, pushed] = [flat(), flat({ push: true })].map((feet) => {
      const each = line(road, ["vera"], LAPS);
      each.cars[0].charge = 1;
      go(each, 2.2, () => eased(each, each.cars[0], feet));
      return each.cars[0];
    });
    expect(pushed.at).toBeGreaterThan(plain.at + 1);
    expect(pushed.charge).toBeLessThan(0.4);
    expect(plain.charge).toBe(1);
  });
  it("is slowed by the grass, stopped by the rail, and is never beyond it", () => {
    const race = line(road, ["vera"], LAPS);
    const [car] = race.cars;
    const said = go(race, 6, () => flat({ steer: 0.35 }));
    expect(said.some(({ type }) => type === "off")).toBe(true);
    expect(said.some(({ type }) => type === "wall")).toBe(true);
    expect(Math.abs(car.side)).toBeLessThanOrEqual(road.half + VERGE);
    expect(car.slips).toBeGreaterThan(1);
  });
  it("goes along with the road for whoever doesn't steer, and leaves alone whoever does", () => {
    const race = line(road, ["vera"], LAPS);
    const [car] = race.cars;
    go(race, 2, () => eased(race, car, flat({ go: 0.6 })));
    const feet = flat({ steer: -0.6 });
    expect(eased(race, car, feet)).toBe(feet);
    car.heading += Math.PI;
    expect(eased(race, car, flat()).steer).toBe(0);
  });
  it("has done a lap once it has been all the way round, and not by going over the line twice", () => {
    const race = line(road, ["vera"], LAPS);
    const [car] = race.cars;
    const said = go(race, 4, () => ({ ...eased(race, car, flat({ go: 0.4 })) }));
    expect(car.at).toBeGreaterThan(0);
    expect(said.filter(({ type }) => type === "lap")).toHaveLength(0);
    expect(car.laps).toHaveLength(0);
  });
  it("gives way to another by as much as the other does", () => {
    const race = line(road, ["vera", "teo"], LAPS);
    const [one, other] = race.cars;
    const { x, y, z, heading } = placeAt(road, one.at - 4, one.side);
    Object.assign(other, { x, y, z, heading, at: one.at - 4, side: one.side, vx: Math.cos(heading) * 14, vz: Math.sin(heading) * 14 });
    const said = go(race, 0.4, () => still);
    expect(said.some(({ type }) => type === "bump")).toBe(true);
    expect(one.speed).toBeGreaterThan(4);
    expect(other.speed).toBeLessThan(12);
    expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(3.5);
    // That's racing. What's counted against them is the grass and the rail.
    expect([one.slips, other.slips]).toEqual([0, 0]);
  });
});

describe("what there is to drive", () => {
  const road = lay(plans[0]);
  it.each(rides.flatMap(({ name, id }) => plans.map((plan) => [name, plan.name, id, plan] as const)))("is as quick as any of the others: %s round %s", (_, __, id, plan) => {
    const { time } = drive(plan.id, NAN, id);
    const nan = begin().players.nan.laps[plan.id];
    expect(time / nan).toBeGreaterThan(0.97);
    expect(time / nan).toBeLessThan(1.05);
  });
  it.each(rides.map(({ name, id }) => [name, id] as const))("goes round by itself for whoever only holds on, and never beyond the rail: %s", (_, id) => {
    const race = line(road, ["vera"], LAPS, [id]);
    const [car] = race.cars;
    let furthest = 0;
    go(race, 170, () => {
      furthest = Math.max(furthest, Math.abs(car.side));
      return car.ended === null ? eased(race, car, flat()) : still;
    });
    expect(car.ended).not.toBeNull();
    expect(furthest).toBeLessThanOrEqual(road.half + VERGE);
  });
  /** The same few seconds in each of two. */
  const both = (ids: [string, string], seconds: number, feet: Feet, ready: (car: Race["cars"][number]) => void = () => {}) => ids.map((id) => {
    const race = line(road, ["vera"], LAPS, [rideOf(id).id]);
    ready(race.cars[0]);
    go(race, seconds, () => eased(race, race.cars[0], feet));
    return race.cars[0];
  });
  it("is each better at one thing: the motorbike is away first, the coupé pushes the longest, the kart turns the tightest and the truck doesn't mind the grass", () => {
    const [bike, racer] = both(["bike", "racer"], 2, flat());
    expect(bike.at).toBeGreaterThan(racer.at + 3);
    const [coupe, other] = both(["coupe", "racer"], 2, flat({ push: true }), (car) => void (car.charge = 1));
    expect(coupe.charge).toBeGreaterThan(other.charge + 0.2);
    expect(rides.every(({ turns }) => turns <= rideOf("kart").turns)).toBe(true);
    // Both beside the road, and both flat out.
    const aside = (car: Race["cars"][number]) => {
      const side = road.half + KERB + 3;
      Object.assign(car, placeAt(road, 5, side), { at: 5, side });
    };
    const [truck, bogged] = [rideOf("truck"), rideOf("racer")].map(({ id }) => {
      const race = line(road, ["vera"], LAPS, [id]);
      aside(race.cars[0]);
      go(race, 2.5, () => flat());
      return race.cars[0];
    });
    expect(truck.speed).toBeGreaterThan(bogged.speed * 1.3);
  });
  it("gives less the heavier it is", () => {
    const pushed = (id: "truck" | "bike") => {
      const race = line(road, ["vera", "teo"], LAPS, [id, "racer"]);
      const [one, other] = race.cars;
      const { x, y, z, heading } = placeAt(road, one.at - 3.5, one.side);
      Object.assign(other, { x, y, z, heading, at: one.at - 3.5, side: one.side, vx: Math.cos(heading) * 14, vz: Math.sin(heading) * 14 });
      const from = one.at;
      go(race, 0.4, () => still);
      return one.at - from;
    };
    expect(pushed("bike")).toBeGreaterThan(pushed("truck") * 1.5);
  });
  it("comes round to the first again, and what isn't known is the single-seater", () => {
    const seen = rides.reduce<string[]>((all) => [...all, nextRide(all.at(-1)!)], ["racer"]);
    expect(new Set(seen).size).toBe(rides.length);
    expect(seen.at(-1)).toBe("racer");
    expect(rideOf("horse").id).toBe("racer");
  });
});

describe("a race", () => {
  it.each(roads)("round %s is driven to its end by everybody, and none of them meets a rail", (_, plan) => {
    const road = lay(plan);
    // Nan, Olu, Ines and Bea, each in what they like best.
    const all = rivals([]);
    expect(new Set(all.map(({ ride }) => ride)).size).toBe(4);
    const race = line(road, all.map(({ id }) => id), LAPS, all.map(({ ride }) => ride));
    const said = go(race, plan.hard * 25 + 110, (now, index) => byItself(now, now.cars[index], all[index].hand!));
    for (const { ended, laps, y, at, side } of race.cars) {
      expect(ended).not.toBeNull();
      expect(laps).toHaveLength(LAPS);
      expect(y).toBeCloseTo(highAt(road, at, side), 5);
    }
    expect(said.filter(({ type }) => type === "wall")).toHaveLength(0);
    expect(order(race.cars)[0].who).toBe("nan");
  });
  it("is the same every time, however it's watched", () => {
    const [one, other] = [0, 1].map(() => {
      const race = line(lay(plans[2]), ["nan", "olu"], LAPS);
      go(race, 30, (now, index) => byItself(now, now.cars[index], NAN));
      return race.cars.map(({ x, z, at }) => [x, z, at]);
    });
    expect(one).toEqual(other);
  });
  it("waits a little for whoever is behind, and never lets anybody get far away", () => {
    const race = line(lay(plans[2]), ["nan"], LAPS);
    const skill = (ahead: number) => kindly(race, NAN, ahead).skill;
    expect(skill(200)).toBeLessThan(skill(0));
    expect(skill(-200)).toBeGreaterThan(skill(0));
    expect(skill(5000)).toBe(skill(200));
  });
  it("waits the longest on the easy road, so that whoever has never driven isn't left on their own", () => {
    const [easy, , hard] = plans.map((plan) => {
      const race = line(lay(plan), ["olu", "vera"], LAPS);
      // Vera keeps off everything and lets it roll.
      go(race, 60, (now, index) => index ? eased(now, now.cars[1], { ...still, go: 0.25 }) : byItself(now, now.cars[0], kindly(now, NAN, now.cars[0].at - now.cars[1].at)));
      return race.cars[0].at - race.cars[1].at;
    });
    expect(easy).toBeLessThan(hard * 0.7);
  });
});

describe("a lap on its own", () => {
  it.each(roads)("of %s is as quick as it says of Nan", (_, { id }) => {
    const { time, path } = drive(id);
    expect(begin().players.nan.laps[id]).toBeCloseTo(time, 2);
    // One place every fifth of a second, and all of them in order.
    expect(path.length / 2).toBeCloseTo(time / EVERY, -1);
    for (let index = 2; index < path.length; index += 2) expect(path[index]).toBeGreaterThan(path[index - 2]);
  });
  it("can be seen again from what was kept of it", () => {
    const road = lay(plans[0]);
    const { time, path } = drive("lantern");
    const [first, half] = [follow(road, path, 0)!, follow(road, path, time / 2)!];
    expect(first.at).toBeLessThan(2);
    expect(half.at).toBeGreaterThan(road.long * 0.35);
    expect(half.at).toBeLessThan(road.long * 0.65);
    expect(Math.abs(locate(road, half.x, half.z).side)).toBeLessThan(road.half + KERB);
    expect(follow(road, path, time + 1)).toBeNull();
  });
  it("starts with a run at the line", () => {
    const race = alone(lay(plans[0]), "vera");
    expect(race.cars[0].at).toBe(-RUN);
    expect(race.laps).toBeNull();
  });
  it("is kept when it's quicker than before, and only then", () => {
    const save = { ...begin(), who: "vera" as const };
    const once = change(save, { type: "lap", road: "lantern", time: 31.2, path: [0, 0, 60, 1] });
    expect(once.players.vera.laps.lantern).toBe(31.2);
    expect(once.players.nan).toBe(save.players.nan);
    expect(change(once, { type: "lap", road: "lantern", time: 32, path: [] }).players.vera).toEqual(once.players.vera);
    const twice = change(once, { type: "lap", road: "lantern", time: 30.9, path: [0, 0, 61, 1] });
    expect(twice.players.vera.laps.lantern).toBe(30.9);
    expect(twice.players.vera.paths.lantern).toEqual([0, 0, 61, 1]);
    expect(recall(JSON.stringify(twice)).players.vera.paths).toEqual(twice.players.vera.paths);
  });
  it("is remembered with what it was driven in, and so is what they like to drive", () => {
    const save = { ...begin(), who: "vera" as const };
    const chosen = change(change(save, { type: "ride", ride: "truck" }), { type: "ride", ride: "bike", who: "teo" });
    expect([chosen.players.vera.ride, chosen.players.teo.ride, chosen.players.nan.ride]).toEqual(["truck", "bike", "racer"]);
    const once = change(chosen, { type: "lap", road: "lantern", time: 31.2, path: [0, 0], ride: "truck" });
    // A slower one in something else changes nothing.
    const twice = change(once, { type: "lap", road: "lantern", time: 33, path: [0, 0], ride: "kart" });
    expect(recall(JSON.stringify(twice)).players.vera).toMatchObject({ ride: "truck", rode: { lantern: "truck" } });
    expect(recall(JSON.stringify({ version: 1, players: { vera: { ride: 7, rode: { lantern: null, pass: "kart" } } } })).players.vera).toMatchObject({ ride: "racer", rode: { pass: "kart" } });
  });
  it("is forgotten when it can't have been one", () => {
    const { vera, nan } = recall(JSON.stringify({ version: 1, players: { vera: { laps: { lantern: "fast", pass: 0, harbour: 40 }, paths: { lantern: "round", harbour: [1, null] } }, nan: {} } })).players;
    expect(vera.laps).toEqual({ harbour: 40 });
    expect(vera.paths).toEqual({});
    expect(nan.laps).toEqual(begin().players.nan.laps);
  });
});
