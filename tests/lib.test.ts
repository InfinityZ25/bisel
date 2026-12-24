import { describe, expect, it } from "vitest";

import { ticks } from "../src/components/chart.js";
import { cn } from "../src/lib/cn.js";
import { accentFromHex, contrast } from "../src/lib/color.js";
import { addMonths, isDate, monthGrid, parseDate, typedDate, weekStart } from "../src/lib/dates.js";
import { en, es } from "../src/lib/messages.js";
import { finder, initials, tagColorFor } from "../src/lib/names.js";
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
  it("finds without accents, in any order", () => {
    const people = [{ name: "José Peña" }, { name: "ANA Lima" }];
    const typed = (text: string) => people.filter(finder(text, (person) => person.name)).map((person) => person.name);
    expect([typed("pena jose"), typed("pepe"), typed("ana"), typed("")]).toEqual([["José Peña"], [], ["ANA Lima"], ["José Peña", "ANA Lima"]]);
    // Kept from the last search, unless it's called something else by now.
    people[1].name = "Eva Lima";
    expect(typed("eva")).toEqual(["Eva Lima"]);
  });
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

describe("a brand colour", () => {
  it("gives its hue and its strength", () => {
    expect(accentFromHex("#1d6fa0").hue).toBeGreaterThan(235);
    expect(accentFromHex("#1d6fa0").hue).toBeLessThan(247);
    expect(accentFromHex("#ff0000").chroma).toBe(0.14);
    expect(accentFromHex("#888").chroma).toBeLessThan(0.005);
  });
  it("has a contrast with another", () => {
    expect(contrast("#fff", "#000")).toBeCloseTo(21, 5);
    expect(contrast("#767676", "#ffffff")).toBeGreaterThan(4.5);
    expect(contrast([0.52, 0.11, 241], "#ffffff")).toBeGreaterThan(4.5);
  });
});
