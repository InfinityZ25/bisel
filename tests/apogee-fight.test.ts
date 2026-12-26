import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { arms } from "../site/samples/apogee/aboard/arms.js";
import { reach } from "../site/samples/apogee/aboard/between.js";
import { choose, optionsOf } from "../site/samples/apogee/aboard/choose.js";
import { isOn, theBig } from "../site/samples/apogee/aboard/fight.js";
import { raidsOf, waveOf, type Foe } from "../site/samples/apogee/aboard/foes.js";
import { hudOf } from "../site/samples/apogee/aboard/hud.js";
import { pilot } from "../site/samples/apogee/aboard/pilot.js";
import { nothing, readBook, resume, stateOf } from "../site/samples/apogee/aboard/saved.js";
import { STAND } from "../site/samples/apogee/aboard/shape.js";
import { bare, begin, heartsOf, ladder, type Happened, type Input, type Trip } from "../site/samples/apogee/aboard/state.js";
import { deed, go } from "../site/samples/apogee/aboard/trip.js";
import { createView } from "../site/samples/apogee/aboard/view.js";
import { since, whereabouts } from "../site/samples/apogee/aboard/where.js";
import { said } from "../site/samples/apogee/aboard/words.js";
import { MOON, worldOf } from "../site/samples/apogee/aboard/worlds.js";

const FRAME = 1 / 60;
const idle: Input = { x: 0, y: 0, press: false };
const [mars, europa] = [worldOf(1), worldOf(2)];

/** So many seconds of it with a hand on it, and what happened. */
function hold(trip: Trip, seconds: number, hand: Partial<Input> | ((trip: Trip) => Input) = {}) {
  const heard: Happened[] = [];
  for (let spent = 0; spent < seconds; spent += FRAME) {
    go(trip, typeof hand === "function" ? hand(trip) : { ...idle, ...hand }, FRAME);
    heard.push(...trip.news.splice(0).map(({ what }) => what));
  }
  return heard;
}
/** On foot there, with what they've made of it so far, and nobody about. */
function standing(world = mars, made: Partial<Trip["made"]> = {}, x = 14) {
  const trip = begin("walk", 3, world);
  Object.assign(trip.you, { x, y: world.ground(x) + STAND });
  Object.assign(trip, { flag: 5, probe: true, made: { ...bare, ...made } });
  Object.assign(trip, { hearts: heartsOf(trip) });
  trip.fight.raids = [];
  hold(trip, 1.2);
  return trip;
}
const over = (trip: Trip) => trip.you.y - STAND - trip.world.ground(trip.you.x);

describe("off, any way you like", () => {
  it("goes where the other stick points, at once, and not up", () => {
    const [plain, off] = [standing(MOON), standing(MOON, { jets: 1 })];
    for (const trip of [plain, off]) {
      const from = trip.you.x;
      let high = 0;
      for (let spent = 0; spent < 0.7; spent += FRAME) hold(trip, FRAME, { lean: [1, 0], press: spent < 0.1 }), (high = Math.max(high, over(trip)));
      if (trip === off) {
        expect(trip.you.x - from).toBeGreaterThan(3);
        expect(high).toBeLessThan(0.8);
      } else expect(high).toBeGreaterThan(0.8);
    }
  });

  it("can be done again before you're down, but not for ever", () => {
    const trip = standing(MOON, { jets: 1 });
    hold(trip, 0.5, { press: true });
    const heard = Array.from({ length: 6 }, () => [...hold(trip, 0.06, { lean: [0.7, 0.7], press: true }), ...hold(trip, 0.25, { lean: [0.7, 0.7] })]).flat();
    expect(heard.filter((what) => what === "dash")).toHaveLength(2);
    hold(trip, 9);
    expect(Math.floor(trip.you.jets)).toBe(2);
  });

  it("works with the keys: a second press in the air, or one of its own", () => {
    const trip = standing(MOON, { jets: 1 });
    hold(trip, 0.3, { x: 1, press: true });
    hold(trip, 0.3, { x: 1 });
    expect(deed(trip)).toBe("dash");
    expect(hold(trip, 0.1, { x: 1, press: true })).toContain("dash");
    const other = standing(MOON, { jets: 1 });
    expect(hold(other, 0.2, { dash: [-1, 0] }).filter((what) => what === "dash")).toHaveLength(1);
    expect(other.you.vx).toBeLessThan(-6);
    // Without the jets nothing's any different.
    expect(hold(standing(MOON), 0.2, { dash: [-1, 0] })).not.toContain("dash");
  });

  it("jumps only a little when it's let go of soon, and comes down when it's told to", () => {
    const high = (seconds: number, y = 0) => {
      const trip = standing(MOON);
      let [most, spent] = [0, 0];
      hold(trip, seconds, { press: true });
      for (; over(trip) > 0.05 && spent < 20; spent += FRAME) hold(trip, FRAME, { y: spent > 0.5 ? y : 0 }), (most = Math.max(most, over(trip)));
      return { most, spent };
    };
    expect(high(0.05).most).toBeLessThan(high(1).most * 0.65);
    expect(high(1, -1).spent).toBeLessThan(high(1).spent * 0.7);
  });

  it("lands hard enough to be felt, and whoever's near goes flying", () => {
    const trip = standing(mars, { jets: 1, blaster: 1 });
    trip.fight.raids = raidsOf(mars).slice(0, 1).map((raid) => ({ ...raid, x: trip.you.x }));
    hold(trip, 3);
    expect(isOn(trip)).toBe(true);
    const before = trip.fight.foes.reduce((all, { left }) => all + left, 0) + trip.fight.count;
    hold(trip, 0.5, { press: true });
    const heard = hold(trip, 0.8, { dash: [0, -1] });
    expect(heard).toContain("stomp");
    expect(trip.fight.foes.reduce((all, { left }) => all + left, 0)).toBeLessThan(before);
  });
});

describe("the duck", () => {
  const cabin = (chapter: "aboard" | "landed") => {
    const trip = begin(chapter, 3, chapter === "landed" ? mars : MOON);
    hold(trip, 0.5);
    Object.assign(trip.you, { x: -0.6, y: 0.2, vx: 0, vy: 0 });
    Object.assign(trip.duck, { x: -0.3, y: 0.4, vx: 0, vy: 0 });
    Object.assign(trip.ball, { x: 1.3, y: 1.6, vx: 0, vy: 0 });
    return trip;
  };

  it("is picked up, carried about, and thrown where you point", () => {
    for (const chapter of ["aboard", "landed"] as const) {
      const trip = cabin(chapter);
      expect(deed(trip)).toBe("duck");
      expect(hold(trip, 0.1, { press: true })).toContain("duck");
      hold(trip, 0.6, { x: 0.5 });
      expect(Math.hypot(trip.duck.x - trip.you.x, trip.duck.y - trip.you.y), chapter).toBeLessThan(0.9);
      expect(deed(trip)).toBe("throw");
      const heard = hold(trip, 0.05, { lean: [0.6, 0.8], press: true });
      expect(heard, chapter).toContain("throw");
      expect(trip.duck.vx).toBeGreaterThan(2);
      expect(trip.duck.vy).toBeGreaterThan(2);
      expect(trip.you.toy).toBe(null);
      // It comes back off the walls, and says so.
      expect(hold(trip, 4), chapter).toContain("quack");
      for (const value of [trip.duck.x, trip.duck.y]) expect(Math.abs(value)).toBeLessThan(3.5);
    }
  });

  it("can still be picked up by whoever ran into it", () => {
    const trip = cabin("landed");
    Object.assign(trip.you, { x: -0.2 });
    Object.assign(trip.duck, { x: 1.1, y: trip.duck.y });
    hold(trip, 1.4);
    for (let spent = 0; deed(trip) !== "duck"; spent += FRAME) {
      if (spent > 3) throw new Error(`It's at ${trip.duck.x.toFixed(2)}, and you're at ${trip.you.x.toFixed(2)}`);
      hold(trip, FRAME, { x: 1 });
    }
    hold(trip, 0.15, { x: 1 });
    expect(hold(trip, 0.1, { press: true })).toContain("duck");
  });

  it("stays aboard when you go out", () => {
    const trip = cabin("landed");
    hold(trip, 0.1, { press: true });
    expect(trip.you.toy).toBe("duck");
    Object.assign(trip.you, { x: 1.6, y: -1 });
    trip.you.toy = "duck";
    hold(trip, 0.1);
    trip.you.toy = null;
    expect(deed(trip)).toBe("out");
  });
});

describe("whoever else is out there", () => {
  it("isn't on the Moon, and there are more of them the further you go", () => {
    expect(raidsOf(MOON)).toEqual([]);
    const all = Array.from({ length: 8 }, (_, index) => raidsOf(worldOf(index + 1)).flatMap(({ who }) => who).length);
    expect(all[0]).toBeLessThan(9);
    expect(all[7]).toBeGreaterThan(all[0] * 2);
    expect(raidsOf(mars).some(({ big }) => big)).toBe(false);
    expect(raidsOf(europa).filter(({ big }) => big)).toHaveLength(1);
    expect(waveOf(5, 1)[0]).toBe("big");
    expect(waveOf(3, 1).length).toBeLessThan(waveOf(6, 1).length);
  });

  it("leaves you alone until you've got something to say to them with", () => {
    const trip = begin("walk", 3, mars);
    hold(trip, 0.5);
    for (const { x } of raidsOf(mars)) {
      Object.assign(trip.you, { x, y: mars.ground(x) + STAND });
      expect(hold(trip, 4)).not.toContain("raid");
    }
    expect(hudOf(trip).hearts).toBe(null);
    const x = ladder(trip) + 3.4;
    Object.assign(trip.you, { x, y: mars.ground(x) + STAND });
    hold(trip, 0.3);
    expect(deed(trip)).toBe("box");
    expect(hold(trip, 0.1, { press: true })).toContain("box");
    expect([hudOf(trip).hearts, hudOf(trip).arm]).toEqual([[3, 3], "dart"]);
  });

  it("is seen off by the computer, wherever it is, and stays away after that", () => {
    for (const index of [1, 2, 5]) {
      const trip = begin("walk", 3, worldOf(index));
      trip.known = index + 1;
      const heard = [] as Happened[];
      for (let spent = 0; trip.chapter === "walk"; spent += 1) {
        if (spent > 400) throw new Error(`Still at ${trip.you.x.toFixed(1)} on ${trip.world.id}: ${said(trip).say}`);
        heard.push(...hold(trip, 1, pilot));
      }
      expect(heard, worldOf(index).id).toContain("safe");
      expect(heard.includes("big"), worldOf(index).id).toBe(index > 1);
      expect(trip.safe).toEqual([index]);
      expect(trip.crystals).toBeGreaterThan(25);
      const back = resume(readBook(JSON.stringify({ version: 1, ...nothing, ...stateOf(trip, nothing) })));
      expect(back.safe).toEqual([index]);
      Object.assign(back, { chapter: "walk" });
      expect(back.fight.won && back.fight.raids.every(({ done }) => done)).toBe(true);
    }
  });

  it("can't do worse to you than send you back to the ladder", () => {
    const trip = begin("walk", 3, europa);
    Object.assign(trip, { flag: 5, probe: true, crystals: 20, made: { ...bare, blaster: 1 } });
    hold(trip, 1);
    const [{ x }] = trip.fight.raids;
    Object.assign(trip.you, { x, y: europa.ground(x) + STAND });
    const heard = [] as Happened[];
    for (let spent = 0; !heard.includes("fetched"); spent += 1) {
      if (spent > 120) throw new Error("They've all gone to sleep");
      heard.push(...hold(trip, 1));
    }
    hold(trip, 2);
    expect(heard.filter((what) => what === "hurt")).toHaveLength(3);
    expect(Math.abs(trip.you.x - ladder(trip))).toBeLessThan(3);
    expect([trip.hearts, trip.fight.foes.length]).toEqual([3, 0]);
    expect(trip.crystals).toBeGreaterThanOrEqual(20);
  });

  it("is shot at where you point, and nearly there will do for a thumb", () => {
    const shots = (hand: Partial<Input>, by: Trip["by"] = "pad") => {
      const trip = standing(mars, { blaster: 1 });
      trip.by = by;
      hold(trip, 0.4, hand);
      return trip.fight.shots.map(({ vx, vy }) => Math.atan2(vy, vx));
    };
    for (const angle of shots({ lean: [0, 1] })) expect(angle).toBeCloseTo(Math.PI / 2, 1);
    expect(shots({ lean: [0, 1] }).length).toBeGreaterThan(1);
    expect(shots({ aim: [-1, 0] }, "keys")).toEqual([]);
    for (const angle of shots({ aim: [-1, 0], shoot: true }, "keys")) expect(Math.abs(angle)).toBeGreaterThan(3);
    // With nobody to point at and nowhere to point it's straight ahead.
    for (const angle of shots({ shoot: true }, "touch")) expect(Math.min(Math.abs(angle), Math.PI - Math.abs(angle))).toBeLessThan(0.1);
  });

  it("comes back for whoever wants more, wave after wave", () => {
    const trip = standing(mars, { blaster: 5, shield: 3, jets: 3 }, mars.probe);
    Object.assign(trip.fight, { won: true });
    expect(deed(trip)).toBe("call");
    const heard = hold(trip, 0.1, { press: true });
    expect(heard).toContain("siege");
    for (let spent = 0; trip.fight.siege < 3 && spent < 90; spent += 1) heard.push(...hold(trip, 1, pilot));
    expect(trip.wave).toBeGreaterThanOrEqual(2);
    expect(hudOf(trip).wave![1]).toBe(trip.wave);
  });

  it("has a big one that's dizzy for a while each time it's come down", () => {
    const trip = standing(europa, { blaster: 1, shield: 3 }, ladder(begin("walk", 3, europa)) + 14);
    trip.fight.raids = [{ x: 24, who: ["big"], big: true, done: false }];
    hold(trip, 5);
    expect(theBig(trip)?.kind).toBe("big");
    expect(hudOf(trip).big).toMatchObject({ name: "Mister Wobble", left: 1 });
    const words = new Set<string>();
    for (let spent = 0; spent < 14; spent += 0.25) hold(trip, 0.25, { x: spent % 4 < 2 ? 1 : -1 }), words.add(said(trip).why);
    expect([...words]).toEqual(expect.arrayContaining(["It’s dizzy. Now!"]));
  });
});

describe("what it's all good for", () => {
  it("makes more for the blaster out of the rocks you've brought", () => {
    const trip = Object.assign(begin("landed", 3, mars), { crystals: 0, stones: 4, made: { ...bare, blaster: 1 } });
    trip.you.x = 0.15;
    hold(trip, 1.5);
    Object.assign(trip.duck, { x: -2, y: 1 });
    expect(deed(trip)).toBe("drawers");
    hold(trip, 0.05, { press: true });
    hold(trip, 0.05);
    choose(trip, optionsOf(trip).findIndex(({ arm }) => arm === "fan"));
    expect(hold(trip, 0.05, { press: true })).toContain("make");
    expect([trip.stones, trip.arm, trip.arms]).toEqual([1, "fan", ["dart", "fan"]]);
    choose(trip, optionsOf(trip).findIndex(({ arm }) => arm === "seek"));
    expect(deed(trip)).toBe("shut");
    expect(arms).toHaveLength(5);
  });
});

describe("going back to one", () => {
  it("finds nobody there who's already gone home, and doesn't have to be loaded again for it", () => {
    for (const safe of [[1], []]) {
      const trip = begin("above", 3, MOON);
      Object.assign(trip, { to: mars, known: 3, safe, made: { ...bare, blaster: 1 } });
      reach(trip);
      expect([trip.world.index, trip.fight.won]).toEqual([1, safe.length > 0]);
      expect(trip.fight.raids.length).toBeGreaterThan(0);
      expect(trip.fight.raids.every(({ done }) => done)).toBe(safe.length > 0);
    }
  });
});

describe("for whoever would rather things didn't move by themselves", () => {
  it("only moves what's going somewhere, and the big one still shows what it's about to do", () => {
    const trip = standing(mars, { blaster: 1, bot: 1 });
    const { x, y } = trip.you;
    const big: Foe = { kind: "big", x: x + 4, y: y + 3, vx: 0, vy: 0, face: -1, left: 20, most: 34, wide: 2.1, age: 4, waits: 0.5, cold: 0, hit: 0, grounded: false, own: 1, does: "dive", turns: 2 };
    trip.fight.foes = [big, { ...big, kind: "bob", x: x - 4, wide: 0.46 }, { ...big, kind: "dish", x: x - 6, wide: 0.8 }];
    trip.fight.loot = [{ kind: "crystal", x, y, vx: 0, vy: 0, age: 2 }, { kind: "heart", x, y, vx: 0, vy: 0, age: 2 }];
    const drawn = (calm: boolean) => {
      const view = createView();
      const look = { calm, shakes: 1, sparks: 1, aspect: 1.6, stripe: [0.7, 0.3, 0.1] as [number, number, number], flags: [], prints: [] };
      return [0, 1, 2].map(() => {
        trip.time += FRAME;
        const { items } = view.picture(trip, look, FRAME);
        return JSON.stringify(items.filter(({ shape }) => ["big", "bob", "dish", "gems", "heart", "bot"].includes(shape)));
      });
    };
    expect(new Set(drawn(true)).size).toBe(1);
    expect(new Set(drawn(false)).size).toBe(3);
    const poised = drawn(true)[0];
    big.does = "hover";
    expect(drawn(true)[0]).not.toBe(poised);
  });
});

describe("the three places it's kept in", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) });
    vi.resetModules();
  });
  afterEach(() => vi.unstubAllGlobals());
  const open = async () => ({ ...(await import("../site/samples/apogee/aboard/saved.js")), ...(await import("../site/samples/apogee/aboard/left.js")) });

  it("keeps each for itself, and remembers which it was", async () => {
    store.set("bisel-apogee-trip", JSON.stringify({ version: 1, chapter: "walk", known: 2, world: 1, crystals: 7 }));
    const saved = await open();
    expect([saved.getPlace(), saved.getBook().crystals, saved.isLeft()]).toEqual([1, 7, true]);
    saved.usePlace(3);
    expect([saved.getBook().crystals, saved.isLeft()]).toEqual([0, false]);
    saved.write({ chapter: "aboard", crystals: 2 });
    expect([saved.bookIn(1).crystals, saved.bookIn(2).saved, saved.bookIn(3).crystals, saved.isLeft()]).toEqual([7, 0, 2, true]);
    vi.resetModules();
    const later = await open();
    expect([later.getPlace(), later.getBook().crystals]).toEqual([3, 2]);
    later.empty(3);
    expect([later.getBook().chapter, later.isLeft(), later.bookIn(1).crystals]).toEqual([null, false, 7]);
  });

  it("goes on as if nothing had happened where nothing can be kept", async () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("No"); }, setItem: () => { throw new Error("No"); }, removeItem: () => { throw new Error("No"); } });
    const saved = await open();
    saved.write({ crystals: 5 });
    expect([saved.getPlace(), saved.getBook().crystals, saved.isLeft()]).toEqual([1, 5, false]);
    saved.usePlace(2);
    expect(saved.getBook().crystals).toBe(0);
    saved.write({ crystals: 8 });
    saved.usePlace(1);
    expect([saved.getBook().crystals, saved.bookIn(2).crystals]).toEqual([5, 8]);
    saved.empty(1);
    expect([saved.getBook().crystals, saved.bookIn(2).crystals]).toEqual([0, 8]);
  });

  it("keeps what's been done since there was no more room, and what another window did after that", async () => {
    const saved = await open();
    saved.write({ crystals: 5 });
    vi.stubGlobal("localStorage", { ...localStorage, setItem: () => { throw new Error("Full"); } });
    saved.write({ crystals: 9 });
    saved.usePlace(2);
    expect(saved.bookIn(1).crystals).toBe(9);
    store.set("bisel-apogee-trip", JSON.stringify({ version: 1, chapter: "walk", crystals: 30, saved: Date.now() + 1000 }));
    saved.usePlace(1);
    expect(saved.getBook().crystals).toBe(30);
  });

  it("says where that was, and when", () => {
    const book = { ...nothing, known: 4 };
    expect(whereabouts(book)).toBe("Home");
    expect(whereabouts({ ...book, chapter: "outside" })).toBe("Aboard Wren");
    expect(whereabouts({ ...book, chapter: "walk", world: 0 })).toBe("On the Moon");
    expect(whereabouts({ ...book, chapter: "between", world: 1, to: 2 })).toBe("On the way to Europa");
    expect(whereabouts({ ...book, chapter: "between", world: 1, to: null })).toBe("On the way home");
    const now = new Date(2031, 4, 9, 17, 30).getTime();
    expect([5, 60, 7 * 60, 26 * 3600, 90 * 3600].map((seconds) => since(now - seconds * 1000, now))).toEqual(["Just now", "A minute ago", "7 minutes ago", "Yesterday, 15:30", "5 May"]);
    expect(since(now - 3 * 3600_000, now)).toBe("Today, 14:30");
  });
});
