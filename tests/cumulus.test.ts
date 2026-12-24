/* What Cumulus knows without a page: a weather that hangs together, a sky that's where it ought to be, and sentences that say what's true. */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { AHEAD, bestHours, errands, liveliest, nextChange, warningsFor, wear } from "../site/samples/cumulus/model/ahead.js";
import { DAY, daylight, midnight, moonAt, phaseName, readTime, sunAt, tideAt, turnsOfTide } from "../site/samples/cumulus/model/heavens.js";
import { ground, townOf, towns, type Town } from "../site/samples/cumulus/model/island.js";
import { clock, degrees, roughly, skyName, speed, whenSaid, type Units } from "../site/samples/cumulus/model/say.js";
import { airAt, burns, burnsIn, damp, dayOf, fallenBetween, forceOf, pointOf, seesFar, snowAt, windFrom, type Air } from "../site/samples/cumulus/model/weather.js";
import { isAddress, readAddress, writeAddress } from "../site/samples/cumulus/show/address.js";
import { understood } from "../site/samples/cumulus/show/memory.js";
import { insideOf, lightOf } from "../site/samples/cumulus/sky/light.js";

const units: Units = { temp: "c", wind: "kmh" };
const at = (text: string) => readTime(text)!;
const YEAR = at("2027-01-01T00:00");
const town = (id: string) => townOf(id)!;
const mean = (all: number[]) => all.reduce((sum, each) => sum + each, 0) / all.length;
const every = (hours: number, from = YEAR, long = 365 * DAY) => Array.from({ length: Math.floor(long / hours) }, (_, index) => from + index * hours);

/** The hours at which a cold front goes through a town in the first two hundred days of a year. */
function fronts(of: Town): number[] {
  const line = every(0.5, YEAR, 200 * DAY).map((hour) => ({ hour, front: airAt(of, hour).front }));
  return line.filter(({ front }, index) => front > 0.55 && front >= (line[index - 1]?.front ?? 1) && front > (line[index + 1]?.front ?? 1)).map(({ hour }) => hour);
}

// Years of weather are worked out here, on machines with other things to do.
describe("the weather", { timeout: 60000 }, () => {
  const some = [town("lisk"), town("dunmarrow"), town("hettle")];
  const passing = some.flatMap((of) => fronts(of).map((hour) => ({ of, hour })));

  it("has a front come through every town now and then, and not all day long", () => {
    for (const of of some) {
      const { length } = passing.filter((each) => each.of === of);
      expect(length, of.name).toBeGreaterThan(20);
      expect(length, of.name).toBeLessThan(100);
    }
  });

  it("has the pressure fall before a front, and rise when it has gone", () => {
    const falls = passing.filter(({ of, hour }) => airAt(of, hour).pressure < airAt(of, hour - 9).pressure - 1);
    const rises = passing.filter(({ of, hour }) => airAt(of, hour + 9).pressure > airAt(of, hour).pressure + 1);
    // Not always: now and then the next one is close behind.
    expect(falls.length / passing.length).toBeGreaterThan(0.82);
    expect(rises.length / passing.length).toBeGreaterThan(0.82);
  });

  it("has the wind turn with the clock as the front passes", () => {
    const turned = passing.map(({ of, hour }) => ((windFrom(airAt(of, hour + 4)) - windFrom(airAt(of, hour - 4)) + 540) % 360) - 180);
    expect(turned.filter((by) => by > 0).length / turned.length).toBeGreaterThan(0.8);
    expect(mean(turned)).toBeGreaterThan(20);
  });

  it("is colder behind the front than before it", () => {
    // A day apart, so that it's the same time of day.
    const drops = passing.map(({ of, hour }) => airAt(of, hour + 14).temp - airAt(of, hour - 10).temp);
    expect(mean(drops)).toBeLessThan(-2);
  });

  it("only rains out of a sky with cloud in it", () => {
    for (const of of some) for (const hour of every(3)) {
      const { rain, cover } = airAt(of, hour);
      if (rain > 0.3) expect(cover, `${of.name} at ${hour}`).toBeGreaterThan(0.2);
    }
  });

  it("lets cloud take from both ends of the day", () => {
    const swing = (days: number[], of: Town) => mean(days.map((start) => dayOf(of, start)).map(({ most, least }) => most - least));
    for (const of of [town("hettle"), town("dunmarrow")]) {
      const days = every(DAY, at("2027-05-01T00:00"), 120 * DAY);
      const cover = (start: number) => mean(every(2, start, DAY).map((hour) => airAt(of, hour).cover));
      const [grey, fair] = [days.filter((start) => cover(start) > 0.7), days.filter((start) => cover(start) < 0.35)];
      expect(grey.length, "grey days").toBeGreaterThan(3);
      expect(fair.length, "fair days").toBeGreaterThan(3);
      expect(swing(fair, of)).toBeGreaterThan(swing(grey, of) + 2);
    }
  });

  it("is warm in July and cold in January, and more so the further it is from the sea", () => {
    const month = (of: Town, from: string) => mean(every(6, at(from), 30 * DAY).map((hour) => airAt(of, hour).temp));
    for (const of of towns) expect(month(of, "2027-07-05T00:00"), of.name).toBeGreaterThan(month(of, "2027-01-05T00:00") + 8);
    const range = (id: string) => month(town(id), "2027-07-05T00:00") - month(town(id), "2027-01-05T00:00");
    expect(range("hettle")).toBeGreaterThan(range("lisk") + 3);
    expect(month(town("tamsel"), "2027-07-05T00:00")).toBeLessThan(month(town("hettle"), "2027-07-05T00:00") - 4);
  });

  it("comes true: tomorrow is what it was said to be, whoever asks and whenever", async () => {
    const [of, then] = [town("vellmouth"), at("2027-05-10T16:20")];
    const said = airAt(of, then);
    // Enough other days for the book to have thrown that one away.
    for (const start of every(DAY, at("2027-08-01T00:00"), 60 * DAY)) dayOf(of, start);
    const later = airAt(of, then);
    for (const name of Object.keys(said) as (keyof Air)[]) expect(later[name], name).toBeCloseTo(said[name], 5);
  });

  it("goes from one minute to the next without a jump", () => {
    for (const of of towns) for (const hour of every(0.25, at("2027-05-01T00:00"), 6 * DAY)) {
      const [one, other] = [airAt(of, hour - 0.001), airAt(of, hour + 0.001)];
      expect(Math.abs(one.temp - other.temp)).toBeLessThan(0.1);
      expect(Math.abs(one.pressure - other.pressure)).toBeLessThan(0.1);
    }
  });

  it("keeps to figures a person could meet", () => {
    for (const of of towns) for (const hour of every(41)) {
      const air = airAt(of, hour);
      expect(air.temp, of.name).toBeGreaterThan(-32);
      expect(air.temp, of.name).toBeLessThan(42);
      expect(air.pressure).toBeGreaterThan(945);
      expect(air.pressure).toBeLessThan(1055);
      expect(air.dew).toBeLessThanOrEqual(air.temp + 1e-6);
      expect(air.gust).toBeGreaterThanOrEqual(air.wind);
      expect(damp(air)).toBeLessThanOrEqual(1);
      expect(seesFar(air)).toBeGreaterThan(0);
      for (const share of [air.cover, air.veil, air.tall, air.white, air.fog]) {
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
      }
    }
  });

  it("measures what fell, over midnight too, and lets snow lie only where it's cold", () => {
    const [of, from] = [town("tamsel"), at("2027-01-04T15:00")];
    const parts = every(1, from, 72).reduce((sum, hour) => sum + fallenBetween(of, hour, hour + 1), 0);
    expect(fallenBetween(of, from, from + 72)).toBeCloseTo(parts, 2);
    expect(fallenBetween(of, from, from)).toBe(0);
    expect(snowAt(of, at("2027-02-01T12:00"))).toBeGreaterThan(5);
    for (const each of towns) expect(snowAt(each, at("2027-07-20T12:00")), each.name).toBe(0);
  });

  it("burns the pale at noon in June, and nobody in December", () => {
    const fair = { cover: 0.1 };
    expect(burnsIn(burns(at("2027-06-21T12:20"), fair))!).toBeLessThan(35);
    expect(burnsIn(burns(at("2027-12-21T12:20"), fair))).toBeNull();
    expect(burns(at("2027-06-21T01:00"), fair)).toBe(0);
  });

  it("names winds as Beaufort did, by where they come from", () => {
    expect(forceOf(0)).toEqual([0, "Calm"]);
    expect(forceOf(40)[0]).toBe(6);
    expect(forceOf(130)).toEqual([12, "Hurricane"]);
    // Going east, so it's a west wind.
    expect(pointOf(windFrom({ u: 10, v: 0 }))).toBe("west");
    expect(pointOf(windFrom({ u: 0, v: 10 }))).toBe("north");
  });
});

describe("the island", () => {
  it("has every town on dry land, and those with a tide by the sea", () => {
    for (const { name, x, y, tides } of towns) {
      expect(ground(x, y), name).toBeGreaterThan(0);
      const sea = Array.from({ length: 48 }, (_, index) => ground(x + Math.cos(index) * (4 + (index % 6) * 5), y + Math.sin(index) * (4 + (index % 6) * 5))).some((high) => high < 0);
      if (tides) expect(sea, `${name} and the sea`).toBe(true);
    }
  });
});

describe("the sky", () => {
  it("has the sun highest and longest in June, and due south at noon", () => {
    const [june, december] = [daylight(at("2027-06-21T12:00")), daylight(at("2027-12-21T12:00"))];
    expect(june.set - june.rise).toBeGreaterThan(15);
    expect(december.set - december.rise).toBeLessThan(9.2);
    expect(june.highest).toBeGreaterThan(december.highest + 45);
    expect(Math.abs(sunAt(june.noon).way)).toBeLessThan(0.5);
    expect(sunAt(june.rise).way).toBeLessThan(0);
    expect(sunAt(june.set).way).toBeGreaterThan(0);
  });

  it("has the moon full when it was", () => {
    // The total eclipses of 2025 and 2026 were at full moon, as they have to be; the one of August 2026 at new.
    expect(phaseName(moonAt(at("2025-03-14T07:00")).phase)).toBe("Full moon");
    expect(phaseName(moonAt(at("2026-03-03T11:30")).phase)).toBe("Full moon");
    expect(phaseName(moonAt(at("2026-08-12T17:45")).phase)).toBe("New moon");
    expect(moonAt(at("2025-03-14T07:00")).lit).toBeGreaterThan(0.98);
    // For a day it's full. The evening before it only looks it.
    expect(phaseName(moonAt(at("2025-03-13T07:00")).phase)).toBe("Nearly full");
    expect(phaseName(moonAt(at("2025-03-15T09:00")).phase)).toBe("Waning gibbous");
    const full = every(1, at("2027-01-01T00:00"), 300 * DAY).filter((hour) => phaseName(moonAt(hour).phase) === "Full moon");
    expect(full.length / 300).toBeGreaterThan(0.6);
    expect(full.length / 300).toBeLessThan(1.1);
  });

  it("turns the tide about four times a day, and pulls hardest at new and full moon", () => {
    const { tides } = town("lisk");
    const turns = turnsOfTide(tides!, at("2027-05-10T00:00"), at("2027-05-20T00:00"));
    expect(turns.length).toBeGreaterThanOrEqual(37);
    expect(turns.length).toBeLessThanOrEqual(40);
    turns.slice(1).forEach((turn, index) => expect(turn.high).not.toBe(turns[index].high));
    const reach = (from: number) => Math.max(...every(0.25, from, DAY).map((hour) => tideAt(tides!, hour))) - Math.min(...every(0.25, from, DAY).map((hour) => tideAt(tides!, hour)));
    const days = every(DAY, at("2027-05-01T00:00"), 30 * DAY);
    const most = days.reduce((best, start) => (reach(start) > reach(best) ? start : best));
    const { phase } = moonAt(most + 12);
    expect(Math.min(phase % 0.5, 0.5 - (phase % 0.5))).toBeLessThan(0.1);
  });

  it("lights the room from the side the sun's on, long and warm when it's low", () => {
    const clear = { ...airAt(town("ammerby"), at("2027-06-20T12:00")), cover: 0.05, veil: 0, fog: 0, rain: 0 };
    const room = (time: string) => insideOf(lightOf(at(time), clear));
    const [dawn, noon, dusk, night] = [room("2027-06-20T05:20"), room("2027-06-20T12:20"), room("2027-06-20T19:10"), room("2027-06-20T00:30")];
    expect(dawn.throws).toBeGreaterThan(noon.throws * 2);
    expect(dusk.throws).toBeGreaterThan(noon.throws * 2);
    expect(Math.sign(dawn.from)).toBe(-Math.sign(dusk.from));
    expect(dawn.gold).toBeGreaterThan(noon.gold);
    expect(night.sun).toBeLessThan(0.05);
    expect(night.dark).toBeGreaterThan(0.8);
    expect(noon.dark).toBeLessThan(0.05);
  });
});

/** Lightness and chroma of a colour, as OKLCH has them. */
function seen(red: number, green: number, blue: number): { light: number; chroma: number } {
  const [r, g, b] = [red, green, blue].map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return { light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, chroma: Math.hypot(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s) };
}
describe("the light on the desk", () => {
  const css = readFileSync(new URL("../site/samples/cumulus/cumulus.css", import.meta.url), "utf8");
  /** The first colours of a layer as it is in the light, one for each light-dark(). */
  const colours = (layer: string) => {
    const line = css.split("\n").find((each) => each.includes(`[data-light="${layer}"] {`) && each.includes("light-dark("))!;
    return [...line.matchAll(/light-dark\((?:rgb\((\d+) (\d+) (\d+)|(#fff))/g)].map(([, red, green, blue, white]) => (white ? seen(255, 255, 255) : seen(Number(red), Number(green), Number(blue))));
  };

  it("leaves paper white by day and by night: what lies over the whole page has next to no colour of its own", () => {
    for (const layer of ["noon", "early", "night"]) {
      const found = colours(layer);
      expect(found.length, layer).toBeGreaterThan(0);
      for (const { light, chroma } of found) {
        expect(light, layer).toBeGreaterThan(0.86);
        expect(chroma, layer).toBeLessThan(0.02);
      }
    }
  });
  it("keeps the warmth to where the sun and the lamp are, and that's lighter than what's round it", () => {
    for (const [layer, round] of [["gold", "early"], ["lamp", "night"]]) for (const { light, chroma } of colours(layer)) {
      expect(chroma, layer).toBeLessThan(0.035);
      expect(light, layer).toBeGreaterThan(colours(round)[0].light + 0.04);
    }
  });
});

describe("what it says", { timeout: 60000 }, () => {
  const times = every(53, YEAR, 340 * DAY);

  it("has one sentence about what to wear, and it knows about the rain", () => {
    for (const of of towns) for (const now of times) {
      const said = wear(of, now);
      expect(said).toMatch(/^[A-Z].*\.$/);
      expect(said.length, said).toBeLessThan(130);
      expect(said).not.toMatch(/undefined|NaN|null/);
      const wet = every(0.5, now, 9).filter((hour) => airAt(of, hour).rain > 0.4 && airAt(of, hour).white < 0.5).length;
      if (wet > 6 && snowAt(of, now) < 1 && snowAt(of, now + 9) < 1) expect(said, `${of.name} at ${now}`).toMatch(/umbrella|hood/);
      if (/linen/i.test(said)) expect(airAt(of, now).temp + 14).toBeGreaterThan(24);
    }
  });

  it("says when the rain begins, and it does", () => {
    let checked = 0;
    for (const of of towns) for (const now of times) {
      const [, hours, minutes] = /^Dry until (\d\d):(\d\d), then (?:rain|snow)\.$/.exec(nextChange(of, now, now)) ?? [];
      if (!hours) continue;
      checked++;
      const begins = midnight(now) + Number(hours) + Number(minutes) / 60;
      expect(fallenBetween(of, now, begins - 0.5), `${of.name} at ${now}`).toBeLessThan(0.6);
      expect(fallenBetween(of, begins - 0.25, begins + 1.25), `${of.name} at ${now}`).toBeGreaterThan(0.02);
    }
    expect(checked).toBeGreaterThan(200);
  });

  it("warns of a gale that blows, and keeps a warning's name while time goes on", () => {
    let gales = 0;
    for (const now of times) for (const warning of warningsFor(town("lisk"), now, units)) {
      expect(warning.to).toBeGreaterThan(warning.from);
      expect(warning.from).toBeLessThanOrEqual(now + AHEAD);
      if (warning.kind !== "gale") continue;
      gales++;
      expect(Math.max(...every(0.25, warning.from, warning.to - warning.from + 0.25).map((hour) => airAt(town("lisk"), hour).gust))).toBeGreaterThanOrEqual(86);
      const later = warningsFor(town("lisk"), now + 0.2, units);
      if (warning.from > now + 1) expect(later.map(({ id }) => id)).toContain(warning.id);
    }
    expect(gales).toBeGreaterThan(0);
  });

  it("warns seldom enough to be read: one morning in seven or so, and red about once a month", () => {
    const mornings = every(DAY, at("2027-01-01T07:00"), 365 * DAY);
    const shares = towns.map((of) => {
      const all = mornings.map((now) => warningsFor(of, now, units));
      return { any: all.filter(({ length }) => length > 0).length / all.length, red: all.filter((each) => each.some(({ level }) => level === "bad")).length / 12 };
    });
    expect(mean(shares.map(({ any }) => any))).toBeGreaterThan(0.09);
    expect(mean(shares.map(({ any }) => any))).toBeLessThan(0.17);
    expect(mean(shares.map(({ red }) => red))).toBeLessThan(1.5);
    // And no town's always in for it: a frost in the mountains is only that.
    for (const { any } of shares) expect(any).toBeLessThan(0.24);
  });

  it("says that it thunders in the snow, when it does", () => {
    const air = { ...airAt(town("lisk"), at("2027-06-21T13:00")), strikes: 2, rain: 1 };
    expect(skyName({ ...air, white: 0.9 })).toBe("Thunder and snow");
    expect(skyName({ ...air, white: 0 })).toBe("Thunder and rain");
    expect(skyName({ ...air, rain: 0 })).toBe("Thunder about");
  });

  it("finds dry hours for the washing, by day, or says there are none", () => {
    const washing = errands.find(({ id }) => id === "washing")!;
    let found = 0;
    for (const now of times) {
      const best = bestHours(town("hettle"), washing, now);
      if (!best) continue;
      found++;
      expect(best.from).toBeGreaterThanOrEqual(now);
      expect(best.to - best.from).toBeGreaterThanOrEqual(washing.hours);
      expect(fallenBetween(town("hettle"), best.from, best.to)).toBeLessThan(0.4);
      expect(sunAt(best.from).high).toBeGreaterThan(-1);
    }
    expect(found).toBeGreaterThan(times.length * 0.3);
    expect(found).toBeLessThan(times.length);
  });

  it("writes figures as people do", () => {
    expect(clock(at("2027-05-14T06:09"))).toBe("06:09");
    expect(degrees(-0.4, units)).toBe("0°");
    expect(degrees(-3.2, units)).toBe("−3°");
    expect(degrees(100, { ...units, temp: "f" })).toBe("212°");
    expect(speed(36, { ...units, wind: "ms" })).toBe("10");
    expect(roughly(at("2027-05-14T15:58"))).toMatch(/four/);
    expect(whenSaid(at("2027-05-13T08:00"), at("2027-05-14T10:00"))).toMatch(/yesterday/i);
  });

  it("opens somebody's first window on a town that's there", () => {
    for (const now of times) expect(towns).toContain(liveliest(now));
  });
});

describe("what it keeps", () => {
  it("makes sense of whatever's in the drawer", () => {
    const blank = understood(null);
    expect(blank).toMatchObject({ town: "ammerby", other: null, temp: "c", wind: "kmh", met: false });
    for (const rubbish of [undefined, 3, "x", [], [1, 2], { version: 2, town: "lisk" }, { town: "lisk" }]) expect(understood(rubbish)).toEqual(blank);
    expect(understood({ version: 1, town: "atlantis", other: 7, temp: "k", wind: ["x"], emptied: { lisk: "now", dow: 5 }, hands: { lisk: { at: 1 }, dow: { at: 2, pressure: 1000 }, x: null }, read: [1, "a"], errand: "murder", shutters: "yes", lamp: true, met: true })).toEqual({ ...blank, emptied: { dow: 5 }, hands: { dow: { at: 2, pressure: 1000 } }, read: ["a"], met: true });
  });

  it("keeps what's whole, and never compares a town with itself", () => {
    const kept = understood({ version: 1, town: "lisk", other: "lisk", temp: "f", wind: "knots", errand: "kite", shutters: true, lamp: "out" });
    expect(kept).toMatchObject({ town: "lisk", other: null, temp: "f", wind: "knots", errand: "kite", shutters: true, lamp: "out" });
  });
});

describe("an address", () => {
  it("is read back as it was written", () => {
    for (const hash of ["#window/lisk", "#map/dow", "#towns", "#window/lisk+dow@2027-05-14T06:10"]) expect(writeAddress(readAddress(hash))).toBe(hash);
  });
  it("makes the best of a broken one", () => {
    expect(readAddress("")).toEqual({ room: "window", town: null, other: null, at: null });
    expect(readAddress("#window/atlantis+lisk@never")).toMatchObject({ room: "window", town: null, at: null });
    expect(readAddress("#nonsense!!")).toMatchObject({ room: "window", town: null });
    expect(readAddress("#constructor")).toMatchObject({ room: "window", town: null });
    expect(readAddress("#map/lisk+lisk")).toMatchObject({ room: "map", other: null });
  });
  it("knows what isn't one of its own", () => {
    for (const hash of ["", "#", "#window", "#map/lisk", "#towns", "#dawn", "#night", "#window/lisk+dow@2027-05-14T06:10"]) expect(isAddress(hash), hash).toBe(true);
    for (const hash of ["#bisel-main", "#constructor", "#windowsill", "#map-legend", "#x"]) expect(isAddress(hash), hash).toBe(false);
  });
  it("knows the hours that have a name", () => {
    for (const name of ["dawn", "dusk"]) {
      const { town: of, at: then } = readAddress(`#${name}`);
      // They're pictures of a low sun, so there has to be one, and nothing much in front of it.
      expect(sunAt(then!).high, name).toBeGreaterThan(1);
      expect(sunAt(then!).high, name).toBeLessThan(10);
      expect(airAt(of!, then!).cover, name).toBeLessThan(0.6);
      expect(warningsFor(of!, then!, units), name).toEqual([]);
    }
    // And one's a still night, with a moon to lie in the harbour.
    const { town: of, at: then } = readAddress("#night");
    expect(sunAt(then!).high).toBeLessThan(-14);
    expect(moonAt(then!).high).toBeGreaterThan(5);
    expect(airAt(of!, then!).wind).toBeLessThan(8);
    expect(airAt(of!, then!).cover).toBeLessThan(0.4);
    expect(warningsFor(of!, then!, units)).toEqual([]);
  });
});
