import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { rolldown } from "rolldown";
import { describe, expect, it } from "vitest";

import { Backdrop } from "../src/components/backdrop.js";
import * as kinds from "../src/lib/backdrops.js";
import { pacer } from "../src/lib/gl.js";

const all = Object.entries(kinds);
const source = fileURLToPath(new URL("../src/", import.meta.url));

/** What's left of it all for a page that only takes this, straight from the sources. */
async function carried(page: string) {
  const bundle = await rolldown({
    input: "page",
    external: /^react(-dom)?(\/|$)/,
    platform: "browser",
    logLevel: "silent",
    plugins: [{
      name: "page",
      resolveId(id, from) {
        if (id === "page") return id;
        if (!id.endsWith(".js") || !from || from === "page") return null;
        const bare = fileURLToPath(new URL(id, `file://${from}`)).replace(/\.js$/, "");
        return existsSync(`${bare}.ts`) ? `${bare}.ts` : `${bare}.tsx`;
      },
      load: (id) => (id === "page" ? page : null),
    }],
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  return output[0].code;
}
const weigh = (code: string) => gzipSync(code, { level: 9 }).length;

describe("how fine it's drawn", () => {
  /** What it says after each of these, thirty a second. */
  const says = (...late: number[]) => {
    const pace = pacer();
    return late.map((each, index) => pace(each, (index * 1000) / 30));
  };
  const told = (...late: number[]) => says(...late).at(-1);
  const many = (count: number, late: number) => Array.from({ length: count }, () => late);

  it("forgives a slow start, a hitch, and one in two that comes late", () => {
    expect(told(...many(9, 1), ...many(200, 0))).toBe(1);
    expect(told(...Array.from({ length: 400 }, (_, index) => index % 2))).toBe(1);
    expect(told(...Array.from({ length: 400 }, (_, index) => (index % 8 === 0 ? 3 : 0)))).toBe(1);
  });
  it("gives way a step at a time when they keep coming late", () => {
    expect(told(...many(9, 1))).toBe(1);
    expect(told(...many(10, 1))).toBe(0.75);
    expect(told(...many(16, 1))).toBe(0.75 ** 2);
    expect(told(...Array.from({ length: 40 }, (_, index) => Number(index % 3 > 0)))).toBeLessThan(1);
  });
  it("holds still when even the coarsest is too much, and soon when there's no hope", () => {
    expect(told(...many(40, 1))).toBe(0);
    expect(told(...many(12, 3))).toBe(0);
  });
  it("takes it back once things have gone well for five seconds", () => {
    const late = [...many(10, 1), ...many(148, 0)];
    expect(told(...late)).toBe(0.75);
    expect(told(...late, ...many(10, 0))).toBe(1);
    // From holding still, too, and then a step every two seconds.
    expect(told(...many(12, 3), ...many(400, 0))).toBe(1);
  });
  it("neither gives way nor stays down on a machine that's busy with other things as well", () => {
    // One in twelve is late, and every two seconds the page is held up, with a late one on either side.
    const busy = Array.from({ length: 3600 }, (_, index) => (index % 60 === 40 ? 3 : Number(index % 60 === 39 || index % 60 === 41 || index % 12 === 5)));
    expect(Math.min(...says(...busy))).toBe(1);
    expect(says(...many(34, 1), ...busy.slice(0, 600)).slice(-120)).toEqual(many(120, 1));
  });
  it("undoes it at the third late one if that was too much, and waits longer each time", () => {
    expect(told(...many(10, 1), ...many(151, 0))).toBe(1);
    expect(told(...many(10, 1), ...many(151, 0), 1, 1)).toBe(1);
    expect(told(...many(10, 1), ...many(151, 0), 1, 1, 1)).toBe(0.75);
    expect(told(...many(10, 1), ...many(151, 0), 3)).toBe(0.75);
    // A machine that can do three quarters and no more: how often does it swing in five minutes?
    const pace = pacer();
    let share = 1;
    let swings = 0;
    for (let now = 0; now < 300_000; now += 1000 / 30) {
      const next = pace(Number(share > 0.75), now);
      if (next > share) swings++;
      share = next;
    }
    expect(swings).toBeGreaterThan(3);
    expect(swings).toBeLessThan(9);
  });
  it("counts from the start again when it had gone well for long", () => {
    const pace = pacer();
    let now = 0;
    const give = (seconds: number, late: number) => {
      let share = 1;
      for (const until = now + seconds * 1000; now < until; now += 1000 / 30) share = pace(late, now);
      return share;
    };
    for (let hitch = 0; hitch < 4; hitch++) {
      expect(give(0.4, 1)).toBeLessThan(1);
      expect(give(30, 0)).toBe(1);
    }
  });
});

describe("the ten places", () => {
  it("are ten", () => expect(all.map(([name]) => name).sort()).toEqual(["aurora", "city", "ember", "field", "paper", "rain", "silk", "stars", "topo", "water"]));

  it.each(all)("%s says what it needs to be drawn", (_, kind) => {
    expect(kind.tones).toHaveLength(3);
    expect(kind.draw).toContain("vec3 draw(vec2 p)");
    // What stands in it is put somewhere, looks like something, and is counted one way or the other.
    expect(Boolean(kind.put)).toBe(Boolean(kind.ink));
    expect(Boolean(kind.put)).toBe(Boolean(kind.count ?? kind.live));
    if (kind.put) {
      expect(kind.put).toContain("vec2 put(vec2 c,int i)");
      expect(kind.ink).toContain("vec4 ink()");
      expect(kind.draw).toContain("seen(");
    }
    for (const text of [kind.draw, kind.put ?? "", kind.ink ?? ""]) for (const [open, close] of ["()", "{}", "[]"]) expect(text.split(open)).toHaveLength(text.split(close).length);
    if (kind.count) for (const [width, height] of [[64, 64], [390, 844], [800, 780], [2560, 1440]]) expect(kind.count(width, height, kind.fine)).toSatisfy((count) => Number.isInteger(Math.floor(count)) && count > 0 && count <= 60_000);
  });

  it.each(all)("%s has a still of its own three colours", (_, kind) => {
    expect(kind.still).toMatch(/gradient\(/);
    expect([...kind.still.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name).filter((name) => !/^--(a|b|c|bisel-(canvas|surface|ink))$/.test(name))).toEqual([]);
    expect(kind.still).not.toMatch(/#|rgb|oklch\(/);
  });

  it.each(all)("%s weighs less than a kilobyte and a half, and brings no other", async (name) => {
    const code = await carried(`export { ${name} } from "${source}lib/backdrops.ts";`);
    expect(weigh(code)).toBeLessThan(1500);
    for (const [other, { draw }] of all) if (other !== name) expect(code).not.toContain(draw.slice(-60));
  });

  // Three kilobytes, and a quarter of one for taking its fineness back, for a light that never flashes and for twice the waves.
  it("the drawing of them weighs three kilobytes and a quarter", async () => {
    const shared = 'export { feelOf } from "@feel"; export { underLamp } from "@lamp"; export { onSize } from "@size"; export { prefersReducedMotion } from "@spring"; export { toneRgb } from "@tone";'.replace(/@(\w+)/g, `${source}lib/$1.ts`);
    const [whole, rest] = await Promise.all([carried(`export { enliven } from "${source}lib/gl.ts";`), carried(shared)]);
    expect(weigh(whole) - weigh(rest)).toBeLessThanOrEqual(3328);
  });
});

describe("rain", () => {
  const out = [0, 0, 0];
  /** Sixty steps a second of it: what's on the glass, and where the mist is off it. */
  const fall = (seconds: number, stirs: { x: number; y: number; power: number }[] = [], hand: (at: number) => number[] = () => out) => {
    const step = kinds.rain.live!();
    let list = step(0, 400, 300, [], out);
    const sort = () => {
      const all = Array.from({ length: list.length / 4 }, (_, index) => [...list.subarray(index * 4, index * 4 + 4)]);
      return { drops: all.filter(([, , , kind]) => kind === 1), clear: all.filter(([, , , kind]) => kind < 0) };
    };
    const before = sort();
    list = step(1 / 60, 400, 300, stirs, hand(0));
    for (let at = 1 / 60; at < seconds; at += 1 / 60) list = step(1 / 60, 400, 300, [], hand(at));
    return { before, after: sort() };
  };
  it("is on the glass from the first picture", () => expect(fall(0).before.drops.length).toBeGreaterThan(50));
  it("neither floods the window nor dries up", () => {
    const { drops, clear } = fall(60).after;
    expect(drops.length).toBeGreaterThan(40);
    expect(drops.length).toBeLessThan(200);
    expect(clear.length).toBeLessThan(1000);
    expect([...drops, ...clear].flat().every(Number.isFinite)).toBe(true);
  });
  it("runs where something knocked the window", () => {
    const mean = (stirs: Parameters<typeof fall>[1]) => Array.from({ length: 8 }, () => fall(0.4, stirs).after.clear.length).reduce((sum, each) => sum + each, 0) / 8;
    expect(mean([{ x: 200, y: 100, power: 1 }])).toBeGreaterThan(mean([]) + 20);
  });
  it("is wiped off by a hand from where it was to where it is, and mists over again", () => {
    const path = (at: number) => (at < 0.5 ? [50 + at * 600, 150, 1] : [350, 150, 1]);
    const wide = ({ clear }: ReturnType<typeof fall>["after"]) => clear.filter(([, , r]) => r === 26);
    const wiped = fall(0.6, [], path).after;
    const xs = wide(wiped).map(([x]) => x).sort((a, b) => a - b);
    expect(xs[0]).toBeLessThan(65);
    expect(xs.at(-1)).toBeGreaterThan(335);
    for (let index = 1; index < xs.length; index++) expect(xs[index] - xs[index - 1]).toBeLessThan(12);
    // It took the drops along. What's there now ran down from it.
    expect(wiped.drops.filter(([x, y, r]) => x > 60 && x < 340 && Math.abs(y - 150) < 15 && r < 4).length).toBeLessThan(3);
    expect(wide(fall(7, [], path).after)).toHaveLength(0);
    // It comes from nowhere: no streak from where the light last was.
    expect(wide(fall(0.1, [], (at) => (at ? [390, 290, 1] : out)).after)).toHaveLength(0);
  });
  it("held still, a hand can't wipe without end", () => {
    const step = kinds.rain.live!();
    step(0, 400, 300, [], out);
    let list = new Float32Array();
    for (let index = 0; index < 4000; index++) list = step(0, 400, 300, [], [index % 2 ? 380 : 20, 150, 1]) as typeof list;
    expect(list.length / 4).toBeLessThan(3000);
  });
});

describe("Backdrop on the server", () => {
  it("is a still in CSS behind its content, with nothing for a screen reader", () => {
    const html = renderToStaticMarkup(createElement(Backdrop, { kind: kinds.ember, id: "fire", className: "p-4", tones: ["warn", "#123456", "ink"] }, "Words"));
    expect(html).toMatch(/^<div id="fire" class="[^"]*relative[^"]*isolate[^"]*p-4[^"]*"><div aria-hidden="true" class="bisel-backdrop/);
    expect(html).toContain("--a:var(--bisel-lamp-warn);--b:#123456;--c:var(--bisel-ink)");
    expect(html).toContain(kinds.ember.still.slice(0, 40));
    expect(html).toMatch(/<canvas[^>]*><\/canvas><\/div>Words<\/div>$/);
  });
  it("without any it's only the layer, and what it's given goes on that", () => {
    const html = renderToStaticMarkup(createElement(Backdrop, { kind: kinds.paper, quiet: "start", page: true, id: "sheet" }));
    expect(html).toMatch(/^<div aria-hidden="true" data-quiet="start" data-page="true" id="sheet" class="bisel-backdrop[^"]*fixed/);
    expect(html.match(/<div/g)).toHaveLength(1);
  });
});
