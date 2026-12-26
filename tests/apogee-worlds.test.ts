import { describe, expect, it } from "vitest";

import { GATE, LONG, ROOM, setOff } from "../site/samples/apogee/aboard/between.js";
import { bestOf, choose, chipsOf, deedOn, enginePrice, optionsOf } from "../site/samples/apogee/aboard/choose.js";
import { FAR, LEVEL } from "../site/samples/apogee/aboard/land.js";
import { goal, pilot } from "../site/samples/apogee/aboard/pilot.js";
import { nothing, readBook, resume, stateOf } from "../site/samples/apogee/aboard/saved.js";
import { STAND } from "../site/samples/apogee/aboard/shape.js";
import { bare, begin, ladder, type Chapter, type Happened, type Input, type Trip } from "../site/samples/apogee/aboard/state.js";
import { deed, go } from "../site/samples/apogee/aboard/trip.js";
import { blows } from "../site/samples/apogee/aboard/walk.js";
import { deeds, dials, placeName, said } from "../site/samples/apogee/aboard/words.js";
import { MOON, OURS, worldBy, worldOf } from "../site/samples/apogee/aboard/worlds.js";

const FRAME = 1 / 60;
const idle: Input = { x: 0, y: 0, press: false };
const some = Array.from({ length: 24 }, (_, index) => worldOf(index));
const mars = worldBy("mars")!;

/** Lets it go on until it's done, and gives back what happened. */
function until(trip: Trip, done: () => boolean, hand: (trip: Trip) => Input = (now) => pilot(now), most = 300) {
  const heard: Happened[] = [];
  for (let spent = 0; !done(); spent += FRAME) {
    if (spent > most) throw new Error(`Still ${trip.world.id} ${trip.chapter}, at ${trip.you.x.toFixed(1)}, ${trip.you.y.toFixed(1)}: ${said(trip).say}`);
    go(trip, hand(trip), FRAME);
    heard.push(...trip.news.splice(0).map(({ what }) => what));
  }
  return heard;
}
/** The button, pressed and let go of. */
const press = (trip: Trip) => [true, false].flatMap((down) => {
  go(trip, { ...idle, press: down }, FRAME);
  return trip.news.splice(0).map(({ what }) => what);
});

describe("the worlds", () => {
  it("are the same for everybody, and no two are alike", () => {
    expect(some.slice(0, OURS).map(({ name }) => name)).toEqual(["The Moon", "Mars", "Europa", "Titan"]);
    expect(new Set(some.map(({ id }) => id)).size).toBe(some.length);
    expect(new Set(some.slice(0, 20).map(({ name }) => name)).size).toBe(20);
    expect(new Set(some.slice(OURS).map(({ look }) => look.soil.join())).size).toBe(some.length - OURS);
    for (const { id, index } of some) expect(worldBy(id)?.index, id).toBe(index);
    expect(worldBy("star-0")).toBe(null);
    expect(worldBy("cheese")).toBe(null);
  });

  it("are level where she lands, and all of what's there can be got to", () => {
    for (const world of some) {
      const { ground, id, finds, probe, rise, rover, friend, crystals } = world;
      for (let x = -LEVEL; x < LEVEL; x += 0.5) expect(Math.abs(ground(x) - ground(x + 0.5)), `${id} at ${x}`).toBeLessThan(0.3);
      for (const x of [probe, rise, ...finds.map((find) => find.x), ...(rover === null ? [] : [rover]), ...(friend ? [friend.x] : [])]) expect(Math.abs(x), id).toBeLessThan(FAR);
      expect(crystals.length, id).toBeGreaterThan(15);
      for (const { x, y } of crystals) expect(y, `${id} at ${x}`).toBeGreaterThan(ground(x));
      // Enough of them lie where anyone would walk for the way on to be paid for.
      const low = crystals.filter(({ x, y }) => y - ground(x) < 3.3).length;
      expect(low, id).toBeGreaterThan(12);
    }
  });

  it("have a word for all of it", () => {
    for (const world of some) {
      for (const text of [world.name, world.about, world.first, world.weighs, world.slept]) expect(text, world.id).toMatch(/\S/);
      for (const { name, says } of world.finds) expect(`${name} ${says}`, world.id).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("going on from one to the next", () => {
  it("goes on and on, with nothing but the stick and the button", () => {
    const trip = begin("down");
    const buttons = new Set<string>();
    until(trip, () => trip.chapter === "walk" && trip.world.index === 6, (now) => {
      const { say, why } = said(now);
      const where = `${now.world.id} ${now.chapter}`;
      expect(say, where).toMatch(/\S/);
      expect(`${say} ${why} ${placeName(now)}`, where).not.toMatch(/undefined|NaN/);
      const what = deed(now);
      if (what) buttons.add(deeds[what].word);
      for (const { read, format } of dials(now)) expect(format(read(now)), where).not.toMatch(/undefined|NaN/);
      return pilot(now);
    }, 1500);
    expect(trip.known).toBe(7);
    expect(trip.made.engine).toBeGreaterThanOrEqual(6);
    expect([...buttons]).toEqual(expect.arrayContaining(["Engine", "Boost", "Jump"]));
  }, 30_000);

  it("learns the way to the next from what's asleep on each", () => {
    const trip = begin("walk", 3, mars);
    expect(trip.known).toBe(2);
    trip.you.x = mars.probe;
    trip.you.y = mars.ground(mars.probe) + STAND;
    trip.flag = 4;
    until(trip, () => trip.you.grounded, () => idle);
    expect(deed(trip)).toBe("wake");
    press(trip);
    expect(trip.known).toBe(3);
  });

  it("has a chart with home on it, all they know, and something nobody does", () => {
    const trip = Object.assign(begin("landed", 3, mars), { known: 3 });
    until(trip, () => trip.choice?.of === "chart");
    trip.crystals = 0;
    expect(chipsOf(trip).map(({ name, state }) => [name, state])).toEqual([["Home", "open"], ["The Moon", "open"], ["Mars", "here"], ["Europa", "far"], ["?", "unknown"]]);
    // Without the crystals it's too far, and with them it isn't.
    choose(trip, 3);
    expect(deedOn(trip)).toBe(null);
    trip.crystals = enginePrice(1) + 2;
    expect(deedOn(trip)).toBe("make");
    press(trip);
    expect([trip.made.engine, trip.crystals, optionsOf(trip)[3].state]).toEqual([2, 2, "open"]);
    choose(trip, 99);
    expect(deedOn(trip)).toBe(null);
    choose(trip, 2);
    expect(deedOn(trip)).toBe("stay");
    choose(trip, 1);
    expect(press(trip)).toContain("go");
    expect([trip.chapter, trip.to?.id]).toEqual(["up", "moon"]);
  });

  it("goes along the chart with the stick, one at a time, and down is out", () => {
    const trip = Object.assign(begin("landed", 3, mars), { known: 6, made: { ...bare, engine: 6 } });
    until(trip, () => trip.choice?.of === "chart");
    choose(trip, 0);
    go(trip, idle, FRAME);
    const lean = (x: number, y: number, seconds: number) => {
      for (let spent = 0; spent < seconds; spent += FRAME) go(trip, { x, y, press: false }, FRAME);
    };
    lean(1, 0, 0.2);
    expect(trip.choice?.at).toBe(1);
    lean(0, 0, 0.1);
    lean(1, 0, 0.2);
    expect(trip.choice?.at).toBe(2);
    lean(0, 0, 0.1);
    lean(-1, 0, 2);
    expect(trip.choice?.at).toBe(0);
    lean(0, -1, 0.1);
    expect(trip.choice).toBe(null);
  });

  it("makes things in the drawers, and says when there's no better one", () => {
    const trip = Object.assign(begin("landed", 3, mars), { crystals: 500 });
    trip.you.x = 0.15;
    until(trip, () => trip.you.grounded, () => idle);
    expect(deed(trip)).toBe("drawers");
    press(trip);
    for (let each = 0; each < bestOf("jets"); each += 1) press(trip);
    expect(trip.made.jets).toBe(bestOf("jets"));
    expect(optionsOf(trip)[0].state).toBe("full");
    expect(deedOn(trip)).toBe("shut");
  });
});

describe("the way there", () => {
  /** A flight, by the computer or not, and how it went. */
  const flight = (world: number, hand: (trip: Trip) => Input) => {
    const trip = Object.assign(begin("above", 3, worldOf(world)), { to: worldOf(world + 1) });
    setOff(trip);
    return { trip, heard: until(trip, () => trip.chapter !== "between", hand) };
  };

  it("can be flown without a scratch, wherever it goes", () => {
    for (let world = 0; world < 12; world += 1) {
      const { trip, heard } = flight(world, (now) => pilot(now));
      expect(heard.filter((what) => what === "knock"), worldOf(world).id).toHaveLength(0);
      expect(trip.crystals, worldOf(world).id).toBeGreaterThan(8);
      expect([trip.chapter, trip.world.index]).toEqual(["above", world + 1]);
    }
  });

  it("gets there whatever they do, or if they do nothing", () => {
    const still = flight(1, () => idle);
    const wild = flight(1, ({ time }) => ({ x: Math.sin(time * 3) > 0 ? 1 : -1, y: Math.cos(time * 2) > 0 ? 1 : -1, press: true }));
    for (const { trip } of [still, wild]) expect(trip.chapter).toBe("above");
    expect(wild.trip.time).toBeLessThan(still.trip.time);
  });

  it("only puts what she wants where she can get to it", () => {
    for (let world = 0; world < 12; world += 1) {
      const trip = Object.assign(begin("above", 3, worldOf(world)), { to: worldOf(world + 1) });
      setOff(trip);
      const { things } = trip.hop!;
      for (const { kind, x, y, at } of things) {
        expect(at).toBeLessThan(LONG);
        // What glitters comes to her from a few metres off.
        const reach = kind === "crystal" ? 3 : 0;
        if (kind !== "rock") expect(Math.abs(x) <= ROOM.x + reach && Math.abs(y) <= ROOM.y + reach, `${kind} at ${at}`).toBe(true);
      }
      for (const gate of things.filter(({ kind }) => kind === "gate")) expect(things.some(({ kind, x, y, at }) => kind === "rock" && Math.abs(at - gate.at) < 12 && Math.hypot(x - gate.x, y - gate.y) < GATE * 0.6)).toBe(false);
    }
  });
});

describe("what's only on some of them", () => {
  /** On foot there, at a place, with the flag planted and nothing else to do. */
  const standing = (world: ReturnType<typeof worldOf>, x: number) => {
    const trip = begin("walk", 3, world);
    Object.assign(trip.you, { x, y: world.ground(x) + STAND });
    Object.assign(trip, { flag: 5, probe: true, rocks: world.finds.map(({ id }) => id) });
    until(trip, () => trip.you.grounded, () => idle);
    return trip;
  };
  const highest = (trip: Trip, seconds: number, hand: (trip: Trip) => Input) => {
    let most = 0;
    for (let spent = 0; spent < seconds; spent += FRAME) {
      go(trip, hand(trip), FRAME);
      most = Math.max(most, trip.you.y - STAND - trip.world.ground(trip.you.x));
    }
    return most;
  };

  it("throws you up where the ground blows, and nobody's hurt", () => {
    const world = some.find(({ vents }) => vents.length)!;
    const trip = standing(world, world.vents[0]);
    // It says so first, by a little of it.
    expect(Array.from({ length: 120 }, (_, tick) => blows(tick * 0.06, 20)).some((much) => much > 0.05 && much < 0.3)).toBe(true);
    expect(highest(trip, 9, () => idle)).toBeGreaterThan(4);
    until(trip, () => trip.you.grounded, () => ({ ...idle, x: 0.4 }));
  });

  it("carries you on wings where there's air", () => {
    const world = some.find(({ wings }) => wings)!;
    const trip = standing(world, 24);
    let tick = 0;
    expect(highest(trip, 10, () => ({ x: 0.6, y: 0, press: (tick += 1) % 30 < 12 }))).toBeGreaterThan(5);
    const none = standing(MOON, 24);
    tick = 0;
    expect(highest(none, 10, () => ({ x: 0.6, y: 0, press: (tick += 1) % 30 < 12 }))).toBeLessThan(highest(standing(world, 24), 10, () => ({ x: 0.6, y: 0, press: (tick += 1) % 30 < 12 })));
  });

  it("holds you on a stone that hangs in the air", () => {
    const world = some.find(({ stones }) => stones.length)!;
    const [stone] = world.stones;
    const trip = begin("walk", 3, world);
    Object.assign(trip.you, { x: stone.x, y: stone.y + STAND + 1, vy: 0 });
    until(trip, () => trip.you.grounded, () => idle);
    expect(trip.you.y - STAND).toBeCloseTo(stone.y, 1);
  });

  it("has four wheels to get on, and lets you off where there's something to do", () => {
    const world = some.find(({ rover }) => rover !== null)!;
    const trip = standing(world, world.rover!);
    trip.friend = null;
    expect(deed(trip)).toBe("ride");
    press(trip);
    expect(trip.rover?.on).toBe(true);
    const [from, start] = [trip.you.x, trip.time];
    until(trip, () => Math.abs(trip.you.x - ladder(trip)) < 1, ({ you }) => ({ ...idle, x: Math.sign(ladder(trip) - you.x) }), 30);
    expect(Math.abs(from - trip.you.x) / (trip.time - start)).toBeGreaterThan(4);
    expect(deed(trip)).toBe("climb");
    press(trip);
    expect(trip.rover?.on).toBe(false);
  });

  it("has somebody small who comes along, and is still there the next time", () => {
    const world = some.find(({ friend }) => friend)!;
    const trip = standing(world, world.friend!.x + 1);
    expect(deed(trip)).toBe("wave");
    expect(press(trip)).toContain("wave");
    const heard = until(trip, () => trip.friends.length > 0);
    expect(heard).toContain("friend");
    const back = resume(readBook(JSON.stringify({ version: 1, ...nothing, ...stateOf(trip, nothing) })));
    expect(back.friends).toEqual([world.index]);
    expect(back.friend?.with ?? false).toBe(false);
  });
});

describe("what's kept of the way", () => {
  it("goes on from any part of it, with the crystals and all that's been made", () => {
    const trip = Object.assign(begin("landed", 3, mars), { known: 4, crystals: 21, made: { ...bare, engine: 3, pack: 2, boots: 1 } });
    until(trip, () => trip.choice?.of === "chart");
    choose(trip, 4);
    press(trip);
    const been: Chapter[] = [];
    until(trip, () => trip.chapter === "landed" && trip.world.id === "titan", (now) => {
      if (been.at(-1) !== now.chapter) {
        been.push(now.chapter);
        const back = resume(readBook(JSON.stringify({ version: 1, ...nothing, ...stateOf(now, nothing) })));
        expect([back.world.id, back.to?.id, back.known, back.crystals, back.made], now.chapter).toEqual([now.world.id, now.to?.id, now.known, now.crystals, now.made]);
        expect(goal(back) === null, now.chapter).toBe(goal(now) === null);
      }
      return pilot(now);
    });
    expect(been).toEqual(["up", "between", "above", "down", "landed"].slice(0, been.length));
    expect(been.length).toBeGreaterThan(3);
  });
});
