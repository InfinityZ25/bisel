import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BiselProvider } from "../src/index.js";
import { createCrossfilter, type Crossfilter } from "../src/lib/plot/dense/cross.js";
import { Cases, said, table } from "../site/samples/miasma/cases.js";
import Illness from "../site/samples/miasma/clues/illness.js";
import Places from "../site/samples/miasma/clues/places.js";
import Supply from "../site/samples/miasma/clues/supply.js";
import Timing from "../site/samples/miasma/clues/timing.js";
import Word from "../site/samples/miasma/clues/word.js";
import { Question } from "../site/samples/miasma/lead.js";
import { ask, leads, nine } from "../site/samples/miasma/leads.js";
import { placeSuspect, sameAs, supplierSuspect, verdictOn } from "../site/samples/miasma/model/ask.js";
import { illness } from "../site/samples/miasma/model/illness.js";
import { FLOE, FOUNTAIN, venueAt } from "../site/samples/miasma/model/place.js";
import { Evidence, Paper, sayIt } from "../site/samples/miasma/order.js";
import { first, read, set } from "../site/samples/miasma/store.js";
import { Picked } from "../site/samples/miasma/top.js";
import { Curve, Map } from "../site/samples/miasma/town.js";

let cases: Crossfilter;
// A filter asks for a frame, to tell whoever draws. Here nobody does.
beforeAll(() => void vi.stubGlobal("requestAnimationFrame", () => 1));
afterAll(() => void vi.unstubAllGlobals());
beforeEach(() => {
  cases = createCrossfilter(table());
  set(first);
});
const views = { word: Word, illness: Illness, timing: Timing, places: Places, supply: Supply };
const drawn = (part: ReactElement) => renderToStaticMarkup(createElement(BiselProvider, { locale: "en-GB", children: createElement(Cases, { value: cases, children: part }) }));
const wordsOf = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("the desk", () => {
  it("is laid out for each of the questions, with nothing in it that isn't a figure", () => {
    for (const [index, { id, ask: question }] of leads.entries()) {
      ask(cases, index);
      expect(read().lead).toBe(index);
      const html = [createElement(Question), createElement(Map, { height: 400 }), createElement(Curve, { height: 160 }), createElement(views[read().tab], { height: 400 }), createElement(Evidence), createElement(Paper), createElement(Picked)].map(drawn).join("");
      expect(html, id).not.toMatch(/NaN|Infinity|∞|undefined/);
      expect(wordsOf(html), id).toContain(question);
    }
  });
  it("starts each question from its own filters, whatever was picked before", () => {
    cases.filter("ward", { only: [3] });
    ask(cases, leads.findIndex(({ id }) => id === "tern-hill"));
    expect([...cases.filters.keys()]).toEqual(["mask"]);
    expect(said("mask", cases.filters.get("mask")!)).toBe("Vomiting with headache");
    ask(cases, 0);
    expect(cases.filters.size).toBe(0);
  });
});

describe("the order", () => {
  it("says that the fountain isn't it, in words and with both shares", () => {
    set({ suspect: placeSuspect(FOUNTAIN) });
    expect(wordsOf(drawn(createElement(Evidence)))).toContain("No more than anybody else. It isn’t this.");
  });
  it("says what's known of the ice house, and doesn't say that it's right", () => {
    const cramped = illness().known.filter(({ mask }) => sameAs(mask, "ice"));
    expect(sayIt(verdictOn(supplierSuspect(FLOE), cramped))).toBe("Nearly all of them, and it took them all about as long.");
    expect(sayIt(verdictOn(placeSuspect(venueAt.get("The Lantern Ladle")!), cramped))).toMatch(/leaves 7\d% who were never there/);
    set({ suspect: supplierSuspect(FLOE) });
    expect(wordsOf(drawn(createElement(Paper)))).toMatch(/Floe Ice House delivers nothing more until somebody has been to look\. 9 places stay open, and have to do without\./);
  });
  it("can be signed for the wrong place, and then nobody is spared", () => {
    set({ suspect: placeSuspect(FOUNTAIN), signed: placeSuspect(FOUNTAIN) });
    expect(wordsOf(drawn(createElement(Paper)))).toContain("Nobody is spared");
  });
  it("spares thousands for the right one, and leaves the other illness where it is", () => {
    for (const signed of [supplierSuspect(FLOE), nine()]) {
      set({ suspect: signed, signed });
      const words = wordsOf(drawn(createElement(Paper)));
      expect(words).toMatch(/2,\d{3} won’t fall ill in the nine days to come\. Tern Hill stays lit/);
    }
  });
  it("has nothing to sign as long as nobody's suspected", () => {
    expect(drawn(createElement(Paper))).toMatch(/<button[^>]*disabled/);
  });
});

describe("what's picked out", () => {
  it("is said as somebody would say it", () => {
    expect(said("ward", { only: [0] })).toBe("Saltgate");
    expect(said("ward", { only: [0, 1, 2, 3, 4] })).toBe("Saltgate, Quayhead and 3 more");
    expect(said("ill", { only: [7, 8, 9] })).toBe("Ill Mon 14 to Wed 16");
    expect(said("ill", { only: [7] })).toBe("Ill Mon 14");
    expect(said("mask", { only: [0b11] })).toBe("Cramps + Fever");
  });
});
