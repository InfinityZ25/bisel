import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ticks } from "../src/components/chart.js";
import { matches } from "../src/components/combobox.js";
import { cn } from "../src/lib/cn.js";
import { accentFromHex, contrast } from "../src/lib/color.js";
import { addMonths, isDate, monthGrid, parseDate, typedDate, weekStart } from "../src/lib/dates.js";
import { en, es } from "../src/lib/messages.js";
import { initials, tagColorFor } from "../src/lib/names.js";
import { formatAmount, formatBytes, parseAmount } from "../src/lib/numbers.js";

describe("amounts", () => {
  it.each([
    ["1250.5", "en", 1250.5],
    ["1,250.50", "en", 1250.5],
    ["1.250,50", "en", 1250.5],
    ["1.250,50", "es", 1250.5],
    ["1.250", "es", 1250],
    ["1.250", "en", 1.25],
    ["1,250", "en", 1250],
    ["1,250", "es", 1.25],
    ["12,5", "en", 12.5],
    ["1.250.000", "es", 1250000],
    ["$ 1,250", "en", 1250],
    ["(80)", "en", -80],
    ["−3,5", "es", -3.5],
    ["0", "en", 0],
  ])("reads %s in %s", (text, locale, value) => expect(parseAmount(text, locale)).toBe(value));
  it.each(["", "abc", "1.2.3", "12-5", "--4", ".", "1,25,0"])("refuses %j", (text) => expect(parseAmount(text)).toBeNull());
  it("reads back what it writes", () => {
    for (const locale of ["en", "es", "es-EC", "de", "fr", "de-CH"]) for (const value of [0, 1, 999.99, 1234.5, -1234567.89]) expect(parseAmount(formatAmount(value, locale), locale)).toBe(value);
  });
  it("writes sizes", () => expect([formatBytes(0), formatBytes(999), formatBytes(184_000), formatBytes(2_450_000)]).toEqual(["0 B", "999 B", "184 KB", "2.5 MB"]));
});

describe("dates", () => {
  it.each([
    ["3/4/26", "en-US", "2026-03-04"],
    ["3/4/26", "es", "2026-04-03"],
    ["03042026", "es", "2026-04-03"],
    ["2026-04-03", "en", "2026-04-03"],
    ["3-4", "es", "2026-04-03"],
    ["29/2/2028", "es", "2028-02-29"],
    ["3.4.2026", "de", "2026-04-03"],
  ])("reads %s in %s", (text, locale, date) => expect(parseDate(text, locale, "2026-12-23")).toBe(date));
  it.each(["31/2/2026", "13/13/2026", "hello", "", "1/2/3/4"])("refuses %j", (text) => expect(parseDate(text, "es", "2026-12-23")).toBeNull());
  it("reads back what it writes", () => {
    for (const locale of ["en-US", "en-GB", "es", "de", "sv", "ja"]) expect(parseDate(typedDate("2026-04-03", locale), locale)).toBe("2026-04-03");
  });
  it("keeps to the end of a shorter month", () => expect([addMonths("2026-01-31", 1), addMonths("2026-01-15", -1), addMonths("2026-12-31", 2)]).toEqual(["2026-02-28", "2025-12-15", "2027-02-28"]));
  it("starts the week where the locale does", () => expect([weekStart("en-US"), weekStart("es"), weekStart("en-GB")]).toEqual([0, 1, 1]));
  it("lays out six whole weeks", () => {
    const grid = monthGrid(2026, 11, 1);
    expect([grid.length, grid[0], grid[41]]).toEqual([42, "2026-10-26", "2026-12-06"]);
  });
  it("knows a real day", () => expect([isDate("2026-02-29"), isDate("2028-02-29"), isDate("2026-1-1")]).toEqual([false, true, false]));
});

describe("words", () => {
  it("takes initials", () => expect([initials("Ada Lovelace"), initials("  cher "), initials("María del Mar Núñez"), initials("李 小龙"), initials("—")]).toEqual(["AL", "CH", "MN", "李小", "?"]));
  it("gives a word the same colour however it is written", () => expect(tagColorFor("Oak")).toBe(tagColorFor(" oak ")));
  it("finds without accents, in any order", () => expect([matches("José Peña", "pena jose"), matches("José Peña", "pepe")]).toEqual([true, false]));
  it("has every message in both languages", () => {
    expect(Object.keys(es)).toEqual(Object.keys(en));
    for (const [key, value] of Object.entries(es)) expect(typeof value).toBe(typeof en[key as keyof typeof en]);
  });
});

describe("classes", () => {
  it("lets the last one win, in Bisel's own scale too", () => {
    expect(cn("text-body text-ink", "text-small")).toBe("text-ink text-small");
    expect(cn("rounded-control", "rounded-card")).toBe("rounded-card");
    expect(cn("h-control-md", "h-9")).toBe("h-9");
    expect(cn("press", "press-wide")).toBe("press-wide");
    expect(cn("shadow-card", "shadow-float")).toBe("shadow-float");
    expect(cn("a", false, null, ["b", undefined])).toBe("a b");
  });
});

describe("chart ticks", () => {
  it("are round, cover the data and include zero", () => {
    expect(ticks(0, 7300)).toEqual([0, 2000, 4000, 6000, 8000]);
    expect(ticks(-120, 480)).toEqual([-200, 0, 200, 400, 600]);
    expect(ticks(0, 0.3)).toEqual([0, 0.1, 0.2, 0.3]);
    expect(ticks(0, 0)[0]).toBe(0);
  });
});

describe("tokens", () => {
  const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  type Colour = string | [number, number, number];
  const pair = (name: string): [string, string] => {
    const value = new RegExp(`--bisel-${name}: light-dark\\((.+)\\);`).exec(css)?.[1];
    if (!value) throw new Error(`No light-dark token ${name}`);
    const [light, dark] = value.split(/,\s*(?=#|oklch|rgb)/);
    return [light, dark];
  };
  const read = (value: string, hue: number, chroma: number): Colour => {
    if (value.startsWith("#")) return value;
    const [, l, c] = /oklch\(([\d.]+) (calc\([^)]*\([^)]*\) \* [\d.]+\)|var\([^)]*\)) /.exec(value)!;
    return [Number(l), chroma * Number(/\* ([\d.]+)/.exec(c)?.[1] ?? 1), hue];
  };
  const surfaces = ["canvas", "well", "surface", "surface-2", "surface-3"];
  const check = (ink: string, on: string, floor: number, hue = 241, chroma = 0.11) => {
    for (const mode of [0, 1]) expect(contrast(read(pair(ink)[mode], hue, chroma), read(pair(on)[mode], hue, chroma)), `${ink} on ${on}, ${mode ? "dark" : "light"}, hue ${hue}`).toBeGreaterThanOrEqual(floor);
  };

  it("keeps every ink readable on every surface", () => {
    for (const on of surfaces) for (const ink of ["ink", "ink-2", "ink-3"]) check(ink, on, 4.5);
  });
  it("keeps meanings readable on their own tint and on cards", () => {
    for (const tone of ["good", "warn", "bad"]) for (const on of [`${tone}-soft`, "surface", "canvas"]) check(tone, on, 4.5);
  });
  it("keeps toasts readable", () => {
    for (const ink of ["inverse-ink", "inverse-ink-2", "inverse-good", "inverse-warn", "inverse-bad"]) check(ink, "inverse", ink === "inverse-ink" ? 7 : 4.5);
  });
  it("keeps a field's edge visible", () => {
    for (const on of ["surface", "canvas"]) check("line-field", on, 3);
  });
  it("keeps tags readable", () => {
    for (const color of ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"]) check(`tag-${color}-ink`, `tag-${color}`, 6);
  });
  it("keeps the accent readable whatever its hue", () => {
    for (let hue = 0; hue < 360; hue += 10) {
      for (const chroma of [0, 0.06, 0.11, 0.14]) {
        for (const mode of [0, 1]) {
          expect(contrast("#ffffff", read(pair("accent")[mode], hue, chroma)), `white on accent ${hue}/${chroma}/${mode}`).toBeGreaterThanOrEqual(4.5);
          expect(contrast("#ffffff", read(pair("accent-hover")[mode], hue, chroma))).toBeGreaterThanOrEqual(4.5);
          expect(contrast("#ffffff", pair("bad-fill")[mode])).toBeGreaterThanOrEqual(4.5);
        }
        for (const on of ["accent-soft", "surface", "canvas"]) check("accent-ink", on, 4.5, hue, chroma);
        for (const on of ["surface", "canvas"]) check("accent", on, 3, hue, chroma);
      }
    }
  });
  it("reads a brand colour's hue", () => {
    expect(accentFromHex("#1d6fa0").hue).toBeGreaterThan(235);
    expect(accentFromHex("#1d6fa0").hue).toBeLessThan(247);
    expect(accentFromHex("#ff0000").chroma).toBe(0.14);
    expect(accentFromHex("#888").chroma).toBeLessThan(0.005);
  });
});
