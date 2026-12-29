import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { needs } from "../scripts/needs.js";
import { nearestOn, wayRound } from "../src/components/beam.js";
import { cornersOf } from "../src/lib/corners.js";
import type { LampLight } from "../src/lib/lamp.js";
import { defaultTheme, themeStyle } from "../src/lib/theme.js";

/** A page with nothing in it but boxes: enough of a browser to ask what the lamp does and how often. */
class Thing extends EventTarget {
  measured = 0;
  constructor(public left: number, public top: number, public width = 100, public height = 100) {
    super();
  }
  getBoundingClientRect() {
    this.measured += 1;
    const { left, top, width, height } = this;
    return { left, top, width, height, x: left, y: top, right: left + width, bottom: top + height };
  }
}
let seers: { see: (entries: object[]) => void; watched: Set<Thing> }[] = [];
let waiting: FrameRequestCallback[] = [];
let now = 0;
let asked = 0;
let page: Thing;

const draw = (frames = 1, took = 1000 / 60) => {
  for (let index = 0; index < frames; index++) {
    now += took;
    const due = waiting;
    waiting = [];
    due.forEach((each) => each(now));
  }
};
/** Until nobody asks for another. */
const settle = () => {
  for (let index = 0; index < 400 && waiting.length; index++) draw();
};
const appear = (thing: Thing, isIntersecting = true) => seers.forEach(({ see, watched }) => watched.has(thing) && see([{ target: thing, isIntersecting, boundingClientRect: thing.getBoundingClientRect() }]));
const pointer = (type: string, x = 0, y = 0, pointerType = "mouse") => globalThis.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y, isPrimary: true, pointerType }));

let lamp: typeof import("../src/lib/lamp.js");
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  seers = [];
  waiting = [];
  now = 1000;
  asked = 0;
  page = new Thing(0, 0, 1280, 800);
  const target = new EventTarget();
  for (const name of ["addEventListener", "removeEventListener", "dispatchEvent"] as const) vi.stubGlobal(name, target[name].bind(target));
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("Element", Thing);
  vi.stubGlobal("document", Object.assign(new EventTarget(), { documentElement: page, hidden: false }));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => (asked += 1) && waiting.push(each));
  vi.stubGlobal("cancelAnimationFrame", () => (waiting = []));
  vi.stubGlobal("IntersectionObserver", class {
    watched = new Set<Thing>();
    constructor(public see: (entries: object[]) => void) {
      seers.push(this);
    }
    observe = (thing: Thing) => void this.watched.add(thing);
    unobserve = (thing: Thing) => void this.watched.delete(thing);
  });
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.resetModules();
  lamp = await import("../src/lib/lamp.js");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const lit = (thing: Thing, options?: import("../src/lib/lamp.js").LampOptions) => {
  const told: LampLight[] = [];
  const stop = lamp.underLamp(thing as unknown as HTMLElement, (light) => told.push(light), options);
  appear(thing);
  return { told, stop };
};

describe("the lamp", () => {
  it("does nothing until the hand moves, and nothing once it's still", () => {
    const { told } = lit(new Thing(0, 0));
    expect(waiting).toHaveLength(0);
    pointer("pointermove", 50, 50);
    settle();
    expect(told.at(-1)).toMatchObject({ x: 50, y: 50, near: 1, width: 100 });
    const before = asked;
    draw(20);
    expect(asked).toBe(before);
    pointer("pointermove", 60, 50);
    expect(waiting).toHaveLength(1);
    pointer("pointermove", 61, 50);
    expect(waiting).toHaveLength(1);
  });

  it("follows a little behind the hand, and arrives without going past it", () => {
    const { told } = lit(new Thing(0, 0, 1000, 100));
    pointer("pointermove", 100, 50);
    settle();
    pointer("pointermove", 500, 50);
    draw(2);
    expect(told.at(-1)!.x).toBeGreaterThan(110);
    expect(told.at(-1)!.x).toBeLessThan(400);
    settle();
    expect(told.at(-1)!.x).toBe(500);
    expect(Math.max(...told.map(({ x }) => x))).toBeLessThanOrEqual(500);
  });

  it("goes as far in a second on a slow screen as on a fast one", () => {
    const { told } = lit(new Thing(0, 0, 1000, 100));
    const after = (frames: number, took: number) => {
      pointer("pointermove", 0, 50);
      settle();
      pointer("pointermove", 800, 50);
      draw(frames, took);
      return told.at(-1)!.x;
    };
    expect(Math.abs(after(24, 1000 / 120) - after(6, 1000 / 30))).toBeLessThan(25);
  });

  it("tells only what it reaches, and once more when it goes", () => {
    const near = lit(new Thing(0, 0), { reach: 100 });
    const edge = lit(new Thing(200, 0), { reach: 100 });
    const far = lit(new Thing(600, 0), { reach: 100 });
    pointer("pointermove", 150, 50);
    settle();
    expect(near.told.at(-1)!.near).toBeCloseTo(0.5);
    expect(edge.told.at(-1)).toMatchObject({ x: -50, near: 0.5 });
    expect(far.told).toHaveLength(0);
    pointer("pointermove", 650, 50);
    settle();
    expect(near.told.at(-1)!.near).toBe(0);
    expect(near.told.filter((light) => light.near === 0)).toHaveLength(1);
    expect(far.told.at(-1)!.near).toBe(1);
  });

  it("looks where things are once and again after a scroll, not on every move", () => {
    const thing = new Thing(0, 0);
    const { told } = lit(thing);
    pointer("pointermove", 10, 10);
    draw();
    const before = thing.measured;
    for (let move = 0; move < 15; move++) {
      pointer("pointermove", 10 + move, 10);
      draw();
    }
    expect(thing.measured).toBe(before);
    thing.top = -40;
    pointer("scroll");
    draw();
    expect(thing.measured).toBe(before + 1);
    settle();
    expect(told.at(-1)!.y).toBe(50);
  });

  it("never asks what's out of view, and puts it out as it leaves", () => {
    const thing = new Thing(0, 0);
    const { told } = lit(thing);
    pointer("pointermove", 10, 10);
    settle();
    appear(thing, false);
    expect(told.at(-1)!.near).toBe(0);
    const before = told.length;
    pointer("pointermove", 20, 10);
    settle();
    expect(told).toHaveLength(before);
  });

  it("scrolls with what it hangs from: nobody it lights there hears of it, and what stays behind does", () => {
    const [post, card, fixed] = [new Thing(400, 300, 20, 20), new Thing(300, 300), new Thing(300, 100)];
    const [lamplit, still] = [lit(card, { reach: 500 }), lit(fixed, { reach: 500 })];
    lamp.moveLamp(post as unknown as Element);
    settle();
    expect(lamplit.told.at(-1)).toMatchObject({ x: 110, y: 10 });
    const [before, was] = [lamplit.told.length, still.told.at(-1)!.y];
    for (let step = 0; step < 6; step++) {
      post.top -= 30;
      card.top -= 30;
      pointer("scroll");
      draw();
    }
    settle();
    expect(lamplit.told).toHaveLength(before);
    expect(still.told.at(-1)!.y).toBe(was - 180);
    // Moved by hand it has its weight again.
    post.left += 200;
    lamp.moveLamp(post as unknown as Element);
    draw(2);
    expect(lamplit.told.at(-1)!.x).toBeGreaterThan(110);
    expect(lamplit.told.at(-1)!.x).toBeLessThan(300);
    settle();
    expect(lamplit.told.at(-1)!.x).toBe(310);
  });

  it("says nothing when a scroll has changed nothing", () => {
    const { told } = lit(new Thing(0, 0));
    pointer("pointermove", 10, 10);
    settle();
    const before = told.length;
    pointer("scroll");
    settle();
    expect(told).toHaveLength(before);
  });

  describe("under a finger", () => {
    const touch = (type: string, x: number, y: number) => pointer(type, x, y, "touch");
    it("is there once the finger has rested, goes as it's lifted, and doesn't fly to where it comes down next", () => {
      const { told } = lit(new Thing(0, 0, 1000, 100));
      touch("pointerdown", 100, 50);
      settle();
      expect(told).toHaveLength(0);
      vi.advanceTimersByTime(100);
      settle();
      expect(told.at(-1)).toMatchObject({ x: 100, near: 1 });
      touch("pointerup", 100, 50);
      settle();
      expect(told.at(-1)!.near).toBe(0);
      const before = told.length;
      touch("pointerdown", 900, 50);
      vi.advanceTimersByTime(100);
      settle();
      expect(told.length).toBeGreaterThan(before);
      expect(told.slice(before).every(({ x }) => x === 900)).toBe(true);
    });

    it("isn't there for one that scrolls past, however long that takes, or for a tap", () => {
      const [card, leaning] = [lit(new Thing(0, 0, 400, 400)), lit(new Thing(0, 0, 400, 400), { hand: true })];
      const past = (each: number) => {
        touch("pointerdown", 200, 300);
        for (let y = 300; y > 200; y -= 8) {
          vi.advanceTimersByTime(each);
          touch("pointermove", 201, y);
        }
        // The page has understood that it's being scrolled, and takes the finger.
        touch("pointercancel", 0, 0);
        vi.advanceTimersByTime(500);
        settle();
      };
      past(8);
      past(60);
      touch("pointerdown", 200, 200);
      vi.advanceTimersByTime(40);
      touch("pointerup", 200, 200);
      vi.advanceTimersByTime(500);
      settle();
      expect(card.told).toHaveLength(0);
      expect(leaning.told).toHaveLength(0);
    });

    it("is there at once for one that goes across", () => {
      const { told } = lit(new Thing(0, 0, 400, 400), { hand: true });
      touch("pointerdown", 200, 200);
      touch("pointermove", 203, 200);
      expect(waiting).toHaveLength(0);
      touch("pointermove", 209, 202);
      settle();
      expect(told.at(-1)).toMatchObject({ x: 209, y: 202, near: 1 });
      // From then on it's the card's, up and down as well.
      touch("pointermove", 209, 320);
      settle();
      expect(told.at(-1)).toMatchObject({ x: 209, y: 320, near: 1 });
    });
  });

  it("can be put somewhere, and hangs over it until it's given back", () => {
    const { told } = lit(new Thing(0, 0, 1000, 100));
    const hook = new Thing(290, 40, 20, 20);
    lamp.moveLamp(hook as unknown as Element);
    settle();
    expect(told.at(-1)).toMatchObject({ x: 300, y: 50, near: 1 });
    pointer("pointermove", 700, 50);
    settle();
    expect(told.at(-1)!.x).toBe(300);
    lamp.moveLamp(null);
    settle();
    expect(told.at(-1)!.x).toBe(700);
  });

  it("can be put out where it hangs, and then even the hand brings none", () => {
    const { told } = lit(new Thing(0, 0, 1000, 100));
    lamp.moveLamp({ x: 300, y: 50 }, 0.5);
    settle();
    expect(told.at(-1)).toMatchObject({ x: 300, near: 0.5 });
    lamp.moveLamp({ x: 300, y: 50 }, 0);
    settle();
    expect(told.at(-1)!.near).toBe(0);
    const before = told.length;
    pointer("pointermove", 310, 50);
    settle();
    expect(told).toHaveLength(before);
    lamp.moveLamp(null);
    settle();
    expect(told.at(-1)).toMatchObject({ x: 310, near: 1 });
  });

  it("gives the bare hand to whoever has a spring of its own", () => {
    const { told } = lit(new Thing(0, 0, 1000, 100), { hand: true, reach: 0 });
    pointer("pointermove", 100, 50);
    draw();
    expect(told.at(-1)).toMatchObject({ x: 100, near: 1 });
    pointer("pointermove", 900, 50);
    draw();
    expect(told.at(-1)).toMatchObject({ x: 900, near: 1 });
    pointer("pointermove", 900, 101);
    draw();
    expect(told.at(-1)!.near).toBe(0);
  });

  it("stops listening when nobody is left", () => {
    const { stop, told } = lit(new Thing(0, 0));
    stop();
    pointer("pointermove", 50, 50);
    expect(waiting).toHaveLength(0);
    expect(told).toHaveLength(0);
  });

  it("goes on for the others when one of them fails", () => {
    const reportError = vi.fn();
    vi.stubGlobal("reportError", reportError);
    const bad = new Thing(0, 0);
    lamp.underLamp(bad as unknown as HTMLElement, () => {
      throw new Error("no");
    });
    appear(bad);
    const { told } = lit(new Thing(0, 0));
    pointer("pointermove", 50, 50);
    settle();
    expect(reportError).toHaveBeenCalled();
    expect(told.at(-1)!.near).toBe(1);
  });

  it("asks three hundred in a fraction of a frame", () => {
    const all = Array.from({ length: 300 }, (_, index) => lit(new Thing((index % 20) * 60, Math.floor(index / 20) * 50, 50, 40), { reach: 2000 }));
    pointer("pointermove", 0, 0);
    draw(30);
    const began = performance.now();
    for (let frame = 0; frame < 300; frame++) {
      pointer("pointermove", frame * 4, frame * 2);
      draw();
    }
    expect(all.every(({ told }) => told.length > 300)).toBe(true);
    expect((performance.now() - began) / 300).toBeLessThan(1);
  });
});

describe("a surface", () => {
  const styles = readFileSync(new URL("../src/styles/components/light.css", import.meta.url), "utf8");
  const said = (which: string) => {
    const [, inside] = styles.match(new RegExp(`\\.bisel-surface\\[${which}\\] \\{([^}]*)\\}`))!;
    return Object.fromEntries([...inside.matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
  };
  // One surface is told what a whole theme is told, and the two are written in different places.
  it.each(["solid", "frosted", "glass", "liquid"] as const)("made of %s is what a theme made of it is", (material) => {
    expect(themeStyle({ ...defaultTheme, material })).toMatchObject(said(`data-material="${material}"`));
  });
  it.each(["soft", "crisp", "long", "deep", "tinted", "hard", "neon"] as const)("has the same %s shadow as a theme", (cast) => {
    const own = said(`data-cast="${cast}"`);
    expect(Object.keys(own)).toHaveLength(9);
    expect(themeStyle({ ...defaultTheme, cast })).toMatchObject(own);
  });
});

describe("the corners of something", () => {
  const of = (width: number, height: number, ...round: string[]) => cornersOf({ borderTopLeftRadius: round[0], borderTopRightRadius: round[1] ?? round[0], borderBottomRightRadius: round[2] ?? round[0], borderBottomLeftRadius: round[3] ?? round[0] } as CSSStyleDeclaration, width, height);
  it("are as they're drawn: no rounder than half its short side", () => {
    expect(of(300, 200, "14px")).toEqual([14, 14, 14, 14]);
    expect(of(300, 40, "999px")).toEqual([20, 20, 20, 20]);
    expect(of(300, 200, "0px", "8px", "30px", "2px")).toEqual([0, 8, 30, 2]);
  });
});

describe("the guide", () => {
  const read = (file: string) => readFileSync(new URL(`../site/${file}`, import.meta.url), "utf8");
  it("says which stylesheet these need, as the sources do", () => {
    const wanted = new Set(["surface", "lit", "beam"].flatMap((name) => [...needs().get(`components/${name}.tsx`)!]));
    expect([...wanted]).toEqual(["loud"]);
    for (const family of wanted) expect(read("snippets/surface.tsx")).toContain(`import "@bisel/react/${family}.css";`);
    expect(read("pages/light.tsx")).toContain("@bisel/react/loud.css");
  });
});

describe("the way round an edge", () => {
  const long = (way: ReturnType<typeof wayRound>) => way.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - way[index].x, point.y - way[index].y), 0);
  it("is the whole edge, and ends where it began", () => {
    const way = wayRound(300, 200, [14, 14, 14, 14]);
    expect(way[0].at).toBe(0);
    expect(way.at(-1)!.at).toBe(1);
    expect(way.at(-1)!.x).toBeCloseTo(way[0].x);
    expect(way.at(-1)!.y).toBeCloseTo(way[0].y);
    // Straight sides, and four quarters of a circle.
    expect(long(way)).toBeCloseTo(2 * (272 + 172) + 2 * Math.PI * 14, 0);
  });
  it("goes through corners of any size, and none past the middle", () => {
    expect(wayRound(300, 200, [0, 0, 0, 0]).map(({ x, y }) => [x, y])).toEqual([[0, 0], [300, 0], [300, 200], [0, 200], [0, 0]]);
    const pill = wayRound(300, 40, [999, 999, 999, 999]);
    expect(Math.max(...pill.map((point) => point.x))).toBeCloseTo(300);
    expect(long(pill)).toBeCloseTo(2 * 260 + 2 * Math.PI * 20, 0);
  });
  it("starts from the point nearest to what set it off", () => {
    const way = wayRound(300, 200, [0, 0, 0, 0]);
    expect(nearestOn(way, { x: 150, y: 10 })).toBeCloseTo(0.15);
    expect(nearestOn(way, { x: 290, y: 100 })).toBeCloseTo(0.4);
    expect(nearestOn(way, { x: 400, y: 260 })).toBeCloseTo(0.5);
  });
});
