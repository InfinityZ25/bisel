import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultFeel, feelOf, getFeel, onFeel, setFeel } from "../src/lib/feel.js";
import { drawSound, type SoundKit, type SoundName } from "../src/lib/sound.js";
import { brightness, redness, safeRed, type Rgb } from "../src/lib/tone.js";

const kits: SoundKit[] = ["felt", "glass", "wood", "metal", "arcade"];
const names: SoundName[] = ["tap", "press", "release", "on", "off", "tick", "detent", "open", "close", "slide", "pop", "drop", "whoosh", "good", "bad", "warn", "notice", "coin", "sparkle", "level", "thud", "boom", "alarm", "count", "go"];
const RATE = 48000;

/** How loud it gets, to an ear: what's low counts for little, and so does what's over in a moment. */
function loudness(samples: Float32Array) {
  const [dull, slow] = [1 - Math.exp((-2 * Math.PI * 260) / RATE), 1 - Math.exp(-1 / (0.05 * RATE))];
  let [low, lower, heard, most] = [0, 0, 0, 0];
  for (const sample of samples) {
    low += (sample - low) * dull;
    lower += (sample - low - lower) * dull;
    heard += ((sample - low - lower) ** 2 - heard) * slow;
    most = Math.max(most, heard);
  }
  return 10 * Math.log10(most);
}
/** Where the middle of it is, in hertz: how often it changes its mind, for how much of it there is. */
function bright(samples: Float32Array) {
  let [changes, much] = [0, 0];
  for (let at = 1; at < samples.length; at++) {
    changes += (samples[at] - samples[at - 1]) ** 2;
    much += samples[at] ** 2;
  }
  return (Math.sqrt(changes / much) * RATE) / (2 * Math.PI);
}

describe("sounds", () => {
  const all = kits.map((kit) => [kit, names.map((name) => ({ name, samples: drawSound(name, kit, RATE) }))] as const);

  it.each(all)("in %s start and end in silence, and never go too far", (_, sounds) => {
    for (const { name, samples } of sounds) {
      let [peak, sum] = [0, 0];
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample));
        sum += sample;
      }
      expect(peak, name).toBeLessThanOrEqual(0.5);
      expect(peak, name).toBeGreaterThan(0.02);
      expect(Math.abs(samples[0]), name).toBeLessThan(0.002);
      expect(Math.abs(samples.at(-1)!), name).toBeLessThan(0.002);
      // What stays to one side of the middle isn't heard and only pushes the speaker out.
      expect(Math.abs(sum / samples.length), name).toBeLessThan(0.003);
      // A step from one sample to the next is a click.
      expect(Math.abs(samples[1] - samples[0]), name).toBeLessThan(0.05);
    }
  });

  it.each(all)("in %s are as long as what they stand for", (_, sounds) => {
    for (const { name, samples } of sounds) {
      const lasts = samples.length / RATE;
      expect(lasts, name).toBeLessThan(["tick", "detent"].includes(name) ? 0.25 : ["tap", "press", "release", "slide"].includes(name) ? 0.6 : 3);
    }
  });

  it.each(all)("in %s are balanced: nothing used all day is louder than what happens once", (_, sounds) => {
    const loud = Object.fromEntries(sounds.map(({ name, samples }) => [name, loudness(samples)])) as Record<SoundName, number>;
    const small = ["tick", "detent", "tap", "press", "release"] as const;
    const large = ["good", "bad", "level", "alarm", "boom"] as const;
    expect(Math.max(...small.map((name) => loud[name]))).toBeLessThan(Math.min(...large.map((name) => loud[name])));
    expect(Math.max(...Object.values(loud)) - Math.min(...Object.values(loud))).toBeLessThan(22);
  });

  it("are as loud in one kit as in another", () => {
    for (const name of names) {
      const loud = all.map(([, sounds]) => loudness(sounds.find((each) => each.name === name)!.samples));
      expect(Math.max(...loud) - Math.min(...loud), name).toBeLessThan(5);
    }
  });

  it("sound like what they're made of: glass is brighter than wood, and wood than felt", () => {
    const [felt, glass, wood] = all.map(([, sounds]) => bright(sounds.find((each) => each.name === "tap")!.samples));
    expect(glass).toBeGreaterThan(wood);
    expect(wood).toBeGreaterThan(felt);
  });

  it("are a little different every time", () => {
    const [one, other] = [drawSound("tap", "wood", RATE), drawSound("tap", "wood", RATE)];
    expect(one.some((sample, at) => Math.abs(sample - (other[at] ?? 0)) > 0.001)).toBe(true);
  });
});

describe("what someone wants of it", () => {
  beforeEach(() => setFeel(defaultFeel));

  it("starts without sound", () => expect(getFeel()).toEqual({ sound: 0, shake: 1, glow: 1, sparks: 1, touch: 1 }));
  it("keeps every figure between nothing and all of it", () => {
    setFeel({ sound: 7, shake: -1 });
    expect(getFeel()).toMatchObject({ sound: 1, shake: 0, glow: 1 });
  });
  it("tells whoever's listening", () => {
    const heard = vi.fn();
    const stop = onFeel(heard);
    setFeel({ glow: 0.5 });
    stop();
    setFeel({ glow: 0.2 });
    expect(heard).toHaveBeenCalledOnce();
  });
  it("has nothing for a server", () => {
    setFeel({ sound: 1 });
    expect(feelOf("glow")).toBe(0);
  });
});

describe("light", () => {
  const hues: Rgb[] = [[255, 0, 0], [255, 40, 30], [200, 0, 20], [255, 90, 80], [255, 120, 0], [255, 0, 120], [0, 80, 255], [40, 220, 120], [255, 255, 255], [0, 0, 0]];
  it("never fills a screen with a pure red", () => hues.forEach((rgb) => expect(redness(safeRed(rgb)), rgb.join()).toBeLessThanOrEqual(0.62)));
  it("leaves every other colour as it was", () => hues.slice(6).forEach((rgb) => expect(safeRed(rgb)).toEqual(rgb)));
  it("knows bright from dark", () => {
    expect(brightness([255, 255, 255])).toBeCloseTo(1);
    expect(brightness([24, 24, 26])).toBeLessThan(0.02);
  });
});

describe("what may light up, and how soon again", () => {
  let ledger: typeof import("../src/lib/flash.js");
  const [WIDE, HIGH] = [1200, 800];
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
  const all = box(0, 0, WIDE, HIGH);
  const card = (index: number) => box(20 + (index % 6) * 190, 20 + Math.floor(index / 6) * 190, 170, 170);
  const later = (ms: number) => vi.advanceTimersByTime(ms);
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["performance", "Date"], now: 5000 });
    vi.stubGlobal("innerWidth", WIDE);
    vi.stubGlobal("innerHeight", HIGH);
    // What it has written down is the page's, so each of these gets a page of its own.
    vi.resetModules();
    ledger = await import("../src/lib/flash.js");
    later(5000);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** Asks every so often for three seconds, and gives back when something began to light up. What does within a twentieth of a second is one light. */
  const ask = (every: number, may: () => boolean) => {
    const began: number[] = [];
    for (let time = 0; time < 3000; time += every, later(every)) if (may() && !(time - began.at(-1)! < 50)) began.push(time);
    return began;
  };
  const mostInASecond = (times: number[]) => Math.max(...times.map((from) => times.filter((time) => time >= from && time < from + 1000).length));

  it("the whole screen once a second at the most, however often it's asked", () => {
    for (const every of [16, 60, 100, 340, 700]) {
      const times = ask(every, () => ledger.mayLight(all));
      expect(mostInASecond(times), `every ${every} ms`).toBe(1);
      expect(times.length).toBeGreaterThan(1);
      later(5000);
    }
  });
  it("one small thing three times in a second", () => {
    const times = ask(20, () => ledger.mayLight(card(0)));
    expect(mostInASecond(times)).toBe(3);
  });
  it("many small things at once count as one large one", () => {
    const cards = Array.from({ length: 24 }, (_, index) => card(index));
    const times = ask(100, () => cards.map((each) => ledger.mayLight(each)).some(Boolean));
    expect(mostInASecond(times)).toBe(1);
  });
  it("and all of them together at first, or half would stay dark", () => {
    expect(Array.from({ length: 24 }, (_, index) => ledger.mayLight(card(index))).every(Boolean)).toBe(true);
  });
  it("after the whole screen nothing on it does for as long, and what's small and far away from a small one may", () => {
    expect(ledger.mayLight(all)).toBe(true);
    later(400);
    expect(ledger.mayLight(card(0))).toBe(false);
    later(800);
    expect(ledger.mayLight(card(0))).toBe(true);
    later(100);
    expect(ledger.mayLight(card(9))).toBe(true);
  });
  it("what's off the screen is nobody's business", () => {
    expect(ledger.mayLight(all)).toBe(true);
    expect(ledger.mayLight(box(0, HIGH + 100, 300, 300))).toBe(true);
  });
  it("a light that's there to stay waits its turn, and gives it back if it never came to it", () => {
    expect(ledger.mayLight(all)).toBe(true);
    later(400);
    const [delay, giveBack] = ledger.bookLight();
    expect(delay).toBeGreaterThan(700);
    expect(delay).toBeLessThan(800);
    giveBack();
    later(delay + 1);
    expect(ledger.resting()).toBe(0);
    const [none, late] = ledger.bookLight();
    expect(none).toBe(0);
    later(100);
    // It was seen, so there's nothing to give back.
    late();
    expect(ledger.resting()).toBeGreaterThan(1000);
    expect(ledger.mayLight(all)).toBe(false);
  });
});

describe("touch", () => {
  it("plays what the page about it draws", async () => {
    const vibrate = vi.fn(() => true);
    const { touch } = await import("../src/lib/touch.js");
    const { taps } = await import("../site/parts/feel/taps.js");
    vi.stubGlobal("navigator", { vibrate });
    vi.stubGlobal("document", { hidden: false });
    setFeel(defaultFeel);
    const clock = vi.spyOn(performance, "now");
    taps.forEach(([name, , pattern], index) => {
      clock.mockReturnValue(1000 * (index + 1));
      touch(name);
      expect(vibrate).toHaveBeenLastCalledWith(pattern);
    });
    clock.mockRestore();
    vi.unstubAllGlobals();
  });
});
