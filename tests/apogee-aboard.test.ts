import { describe, expect, it } from "vitest";

import { chance } from "../site/samples/apogee/chance.js";
import { setOff } from "../site/samples/apogee/aboard/between.js";
import { FAR, LEVEL } from "../site/samples/apogee/aboard/land.js";
import { goal, pilot } from "../site/samples/apogee/aboard/pilot.js";
import { nothing, readBook, resume, stateOf } from "../site/samples/apogee/aboard/saved.js";
import { HATCH } from "../site/samples/apogee/aboard/shape.js";
import { shapeOf, shapes } from "../site/samples/apogee/aboard/shapes.js";
import { bare, DOWN, LINE, begin, chapters, isReady, type Chapter, type Happened, type Input, type Trip } from "../site/samples/apogee/aboard/state.js";
import { deed, go } from "../site/samples/apogee/aboard/trip.js";
import { createView } from "../site/samples/apogee/aboard/view.js";
import { deeds, dials, lamps, placeName, said, told } from "../site/samples/apogee/aboard/words.js";
import { MOON } from "../site/samples/apogee/aboard/worlds.js";

const { ground } = MOON;
/** The computer, on its way home as soon as there's a choice. */
const homeward = (trip: Trip) => pilot(trip, true);
/** The start of a part of it. On the way to anywhere but the Moon there's somewhere she's bound for. */
const from = (chapter: Chapter) => {
  const trip = begin(chapter);
  if (chapter === "between") setOff(trip);
  return trip;
};
const FRAME = 1 / 60;
const idle: Input = { x: 0, y: 0, press: false };
/** Lets it go on until it's done, and gives back what happened. */
function until(trip: Trip, done: () => boolean, hand: (trip: Trip) => Input = homeward, most = 400) {
  const heard: { what: Happened; hard: number }[] = [];
  for (let spent = 0; !done(); spent += FRAME) {
    if (spent > most) throw new Error(`Still ${trip.chapter}, at ${trip.you.x.toFixed(1)}, ${trip.you.y.toFixed(1)}`);
    go(trip, hand(trip), FRAME);
    heard.push(...trip.news.splice(0));
  }
  return heard;
}
/** Somebody who's three, and has got hold of it. */
const anyone = (seed: number) => {
  const luck = chance(seed);
  let [hand, left] = [idle, 0];
  return () => {
    if ((left -= FRAME) < 0) [hand, left] = [{ x: Math.round(luck.between(-1.4, 1.4)), y: Math.round(luck.between(-1.4, 1.4)), press: luck() < 0.45 }, luck.between(0.1, 1.6)];
    return hand;
  };
};
/** Every number in it, or the first that isn't one. */
const sound = (trip: Trip) => JSON.stringify(trip, (key, value: unknown) => (typeof value === "number" && !Number.isFinite(value) ? `${key} isn’t a number` : value));

describe("the way there and back", () => {
  it("is found by the computer, with the same stick and the same button as anybody's", () => {
    const trip = begin();
    const been: Chapter[] = [trip.chapter];
    const heard = until(trip, () => trip.chapter === "sea" && trip.since > 3, (now) => {
      if (been.at(-1) !== now.chapter) been.push(now.chapter);
      return homeward(now);
    });
    // Back in from outside it's aboard again, and up the ladder she's where she landed.
    expect(been).toEqual(["aboard", "outside", "aboard", "burn", "across", "above", "down", "landed", "walk", "landed", "up", "back", "near", "fall", "sea"]);
    expect(heard.map(({ what }) => what)).toEqual(expect.arrayContaining(["pull", "power", "take", "stow", "burnt", "land", "plant", "wake", "climb", "part", "chute", "splash"]));
    expect(heard.filter(({ what }) => what === "pull")).toHaveLength(3);
    expect(trip.touched).toBeLessThan(DOWN.soft);
    expect(trip.caught).toBe(false);
    expect(trip.flag).toBeGreaterThan(LEVEL);
  });

  it("can be joined at any part of it, and ends at sea", () => {
    for (const chapter of chapters) {
      const trip = from(chapter);
      until(trip, () => trip.chapter === "sea");
      expect(trip.you.sitting, chapter).toBe(true);
    }
  });

  it("goes by five times as fast for whoever's in a hurry, and only on the long way", () => {
    const [slow, fast] = [begin("across"), Object.assign(begin("across"), { hurry: true })];
    until(slow, () => slow.chapter === "above", () => idle);
    until(fast, () => fast.chapter === "above", () => idle);
    expect(slow.time / fast.time).toBeGreaterThan(4);
    expect(fast.hurry).toBe(false);
  });
});

describe("nothing up there can be lost", () => {
  it("brings her down by itself when nobody does, and softly enough", () => {
    for (const hand of [() => idle, (): Input => ({ ...idle, x: 1 }), (): Input => ({ ...idle, x: -1 })]) {
      const trip = begin("down");
      until(trip, () => trip.chapter === "landed", hand);
      expect(trip.touched).toBeLessThanOrEqual(DOWN.hard);
      expect(Math.abs(trip.ship.x)).toBeLessThan(LEVEL);
      expect(Math.abs(trip.ship.turn)).toBeLessThan(0.1);
    }
  });

  it("brings her down as well for whoever never lets go of the button", () => {
    const trip = begin("down");
    until(trip, () => trip.chapter === "landed", () => ({ x: 0.4, y: 0, press: true }), 50);
    expect(trip.touched).toBeLessThan(1.3);
  });

  it("opens the parachutes if nobody else does", () => {
    const trip = begin("fall");
    const heard = until(trip, () => trip.chapter === "sea", () => idle);
    expect(heard.some(({ what }) => what === "chute")).toBe(true);
  });

  it("survives anyone, in every part of it", () => {
    for (const chapter of chapters) for (const seed of [1, 2, 3]) {
      const trip = from(chapter);
      const hand = anyone(seed);
      until(trip, () => trip.time > 60, () => {
        const { you } = trip;
        // The line gives a little.
        if (trip.chapter === "outside" && !trip.way) expect(Math.hypot(you.x - HATCH.x, you.y - HATCH.y), `${chapter} ${seed}`).toBeLessThan(LINE + 3);
        if (trip.chapter === "walk" && !trip.way) {
          expect(Math.abs(you.x)).toBeLessThanOrEqual(FAR + 1);
          expect(you.y).toBeGreaterThan(ground(you.x) - 0.2);
        }
        if (you.inside && !trip.way) expect(Math.hypot(you.x, you.y), `${chapter} ${seed}`).toBeLessThan(5);
        return hand();
      });
      expect(sound(trip)).not.toContain("isn’t a number");
      // And from wherever that left them, there's a way on.
      until(trip, () => trip.chapter === "sea");
    }
  }, 20_000);
});

describe("how it's seen", () => {
  /** How far the camera strays, from one picture to the next, from where it would be if nothing shook. */
  const strays = (chapter: Chapter, look: { calm: boolean; shakes: number }) => {
    const seen = [{ calm: false, shakes: 0 }, look].map((each) => {
      const [trip, view] = [begin(chapter), createView()];
      return Array.from({ length: 480 }, () => {
        go(trip, pilot(trip), FRAME);
        const { eye } = view.picture(trip, { ...each, sparks: 1, aspect: 1.6, stripe: [0.7, 0.3, 0.1], flags: [], prints: [] }, FRAME);
        trip.news.length = 0;
        return eye;
      });
    });
    return seen[0].reduce((most, [x, y], index) => Math.max(most, Math.hypot(x - seen[1][index][0], y - seen[1][index][1])), 0);
  };

  it("shakes as much as they've said it may, and not at all if they'd rather not", () => {
    for (const chapter of ["burn", "up", "fall"] as const) {
      const [half, all] = [0.5, 1].map((shakes) => strays(chapter, { calm: false, shakes }));
      expect(all, chapter).toBeGreaterThan(0.01);
      expect(half, chapter).toBeCloseTo(all / 2);
      expect(strays(chapter, { calm: false, shakes: 0 }), chapter).toBe(0);
      expect(strays(chapter, { calm: true, shakes: 1 }), chapter).toBe(0);
    }
  });

  it("raises no dust for whoever's turned the sparks off", () => {
    const [none, all] = [0, 1].map((sparks) => {
      const [trip, view] = [begin("walk"), createView()];
      let most = 0;
      for (let frame = 0; frame < 300; frame += 1) {
        go(trip, { x: 1, y: 0, press: frame % 90 > 60 }, FRAME);
        most = Math.max(most, view.picture(trip, { calm: false, shakes: 1, sparks, aspect: 1.6, stripe: [0.7, 0.3, 0.1], flags: [], prints: [] }, FRAME).many);
        trip.news.length = 0;
      }
      return most;
    });
    // The lamp on the helmet is still lit, and crystals shine by themselves.
    expect(none).toBeLessThanOrEqual(1 + MOON.crystals.length);
    expect(all).toBeGreaterThan(none + 10);
  });
});

describe("what's said of it", () => {
  it("has something to say, and a word on the button for all it does, the whole way", () => {
    const trip = begin();
    const [words, buttons] = [new Set<string>(), new Set<string>()];
    until(trip, () => trip.chapter === "sea" && trip.since > 1, (now) => {
      const { say, why } = said(now);
      words.add(say);
      expect(say.length, `${now.chapter} ${now.since.toFixed(1)}`).toBeGreaterThan(0);
      expect(why.length, `${now.chapter} ${now.since.toFixed(1)}`).toBeGreaterThan(0);
      const what = deed(now);
      if (what) buttons.add(deeds[what].word);
      expect(placeName(now)).toBeTruthy();
      expect(dials(now)).toHaveLength(2);
      for (const { read, format } of dials(now)) expect(format(read(now))).not.toMatch(/NaN|undefined/);
      const to = goal(now);
      if (to?.does) expect(deeds[to.does]).toBeTruthy();
      return homeward(now);
    });
    expect(words.size).toBeGreaterThan(18);
    // They all go on a button the size of a coin.
    for (const { word, full } of Object.values(deeds)) {
      expect(word.length).toBeLessThanOrEqual(7);
      expect(full.length).toBeGreaterThan(word.length);
    }
    expect([...buttons]).toEqual(expect.arrayContaining(["Engine", "Jump"]));
    expect(lamps(trip).every(({ on, next }) => on && !next)).toBe(true);
  });

  it("says something true about each stone, and never the same twice", () => {
    const trip = begin("walk");
    const heard = MOON.finds.map(({ id }) => {
      trip.rocks.push(id);
      return told("rock", trip);
    });
    expect(new Set(heard).size).toBe(MOON.finds.length);
    expect(heard.every(Boolean)).toBe(true);
  });
});

describe("what's kept of it", () => {
  it("leaves out whatever can't be so", () => {
    for (const text of [null, "", "null", "7", "[]", "{", '{"version":0,"chapter":"moon"}']) expect(readBook(text)).toEqual(nothing);
    const book = readBook(JSON.stringify({ version: 1, chapter: "mars", wing: 9, parcel: "yes", flag: 1e9, rocks: ["cheese", "glass", "glass"], stands: null, trips: -4, found: "all", best: 1e9, softest: -1, probe: 1, flags: [3, "x", null, 1e5], prints: [[1, 0, 1], [1, 0], "x", [NaN, 0, 1]] }));
    expect(book).toEqual({ ...nothing, rocks: ["glass"], best: 40, flags: [3], prints: [[1, 0, 1]] });
    const more = readBook(JSON.stringify({ version: 1, known: 3, world: 7, to: -2, crystals: 1e9, taken: [0, 0, 1.5, 900, "x"], made: { engine: -1, pack: 99, boots: "two" }, friends: [2, 2, 40, 0], planted: [[1, 4], [9, 4], [1, 1e4], "x", [0, 3]] }));
    expect(more).toEqual({ ...nothing, known: 3, world: 2, to: 0, crystals: 9999, taken: [0], made: { ...bare, pack: 5 }, friends: more.friends, planted: [[1, 4]] });
    expect(more.friends.every((each) => each < 3)).toBe(true);
  });

  it("goes on from the part they'd got to, with what they'd done in it", () => {
    const trip = begin();
    until(trip, () => trip.chapter === "outside" && trip.wing === 2);
    const back = resume(readBook(JSON.stringify({ version: 1, ...nothing, ...stateOf(trip, nothing) })));
    expect([back.chapter, back.wing, isReady(back)]).toEqual(["outside", 2, false]);
    until(back, () => back.chapter === "walk" && back.flag !== null && !back.you.busy);
    const book = { ...nothing, ...stateOf(back, nothing) };
    const again = resume(readBook(JSON.stringify({ version: 1, ...book })));
    expect(again.flag).toBeCloseTo(back.flag!);
    expect(again.rocks).toEqual(back.rocks);
    expect(book.prints.length).toBeGreaterThan(10);
    until(again, () => again.chapter === "sea");
  });

  it("still reads what was written when there was only the Moon", () => {
    const old = readBook(JSON.stringify({ version: 1, chapter: "moon", wing: 3, parcel: true, flag: 23.5, rocks: ["glass"], stands: 2, trips: 2, found: ["glass"], best: 4, softest: 0.8, probe: true, flags: [22], prints: [[1, 0, 1]] }));
    // What was found before stones were worth anything is still there to be spent.
    expect(old).toEqual({ ...nothing, stones: 1, chapter: "walk", wing: 3, parcel: true, flag: 23.5, rocks: ["glass"], stands: 2, trips: 2, found: ["glass"], best: 4, softest: 0.8, known: 2, flags: [22], prints: [[1, 0, 1]] });
    const trip = resume(old);
    expect([trip.chapter, trip.world.id, trip.known, trip.probe]).toEqual(["walk", MOON.id, 2, true]);
  });

  it("keeps the latest footprints, and not all there ever were", () => {
    const trip = begin("walk");
    let book = nothing;
    for (let walk = 0; walk < 12; walk += 1) {
      trip.prints = Array.from({ length: 90 }, (_, step) => ({ x: step * 0.4, y: 0.1, face: 1 }));
      book = { ...book, ...stateOf(trip, book) };
    }
    expect(book.prints.length).toBeLessThan(600);
    expect(JSON.stringify(book).length).toBeLessThan(12_000);
  });
});

describe("what it's made of", () => {
  it("is all there, with every point where it can be drawn", () => {
    for (const name of [...Object.keys(shapes), "land 0", "land 1", "land 6", "friend 2", "find 1 0"]) {
      const { points, kinds, index } = shapeOf(name);
      expect(index.length % 3, name).toBe(0);
      expect(points.length / 6, name).toBe(kinds.length / 4);
      expect(index.reduce((most, each) => Math.max(most, each), 0), name).toBeLessThan(points.length / 6);
      expect(points.every(Number.isFinite), name).toBe(true);
    }
  });

  it("is level where she comes down", () => {
    for (let x = -LEVEL; x < LEVEL; x += 0.5) expect(Math.abs(ground(x) - ground(x + 0.5))).toBeLessThan(0.25);
  });
});
