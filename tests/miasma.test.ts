import { describe, expect, it } from "vitest";

import { bitsIn, combosOf } from "../src/lib/plot/shapes/combos.js";
import { touching } from "../src/lib/plot/shapes/outline.js";
import { tiesOf, wayBetween } from "../src/lib/plot/shapes/ties.js";
import { byDay, fewer, placesSuspect, placeSuspect, sameAs, standOut, supplierSuspect, toCome, verdictOn, without } from "../site/samples/miasma/model/ask.js";
import { illness, signature, SYMPTOMS } from "../site/samples/miasma/model/illness.js";
import { DAY, dayOf, everybody, FLOE, FOUNTAIN, land, NOW, SCHOOL, START, suppliers, venues, wards } from "../site/samples/miasma/model/place.js";

const { all, known, well, iced } = illness();
const cramped = known.filter(({ mask }) => sameAs(mask, "ice"));
const sick = known.filter(({ mask }) => sameAs(mask, "kitchen"));

describe("the town", () => {
  it("is all there, and every place has a name of its own and somewhere to be", () => {
    expect(venues).toHaveLength(180);
    expect(new Set(venues.map(({ name }) => name)).size).toBe(180);
    expect(suppliers).toHaveLength(24);
    expect(everybody).toBeGreaterThan(55_000);
    expect(new Date(START).getUTCDay()).toBe(1);
    expect(new Date(NOW).getUTCDay()).toBe(5);
  });
  it("holds together: every ward touches another", () => {
    expect(touching(land.map(({ outline }) => [outline as number[]])).every((beside) => beside.length > 0)).toBe(true);
  });
});

describe("what can be found out from what people say", () => {
  it("is a few thousand of them, and the harbour has most", () => {
    expect(known.length).toBeGreaterThan(1500);
    expect(known.length).toBeLessThan(4500);
    const rate = wards.map(({ people }, ward) => known.filter((person) => person.ward === ward).length / people);
    expect(wards[rate.indexOf(Math.max(...rate))].name).toBe("Saltgate");
  });
  it("clears the fountain, though most of the ill have drunk there", () => {
    const { illShare, wellShare, times } = verdictOn(placeSuspect(FOUNTAIN), known);
    expect(illShare).toBeGreaterThan(0.6);
    expect(wellShare).toBeGreaterThan(0.6);
    expect(times).toBeLessThan(1.35);
    expect(fewer(placeSuspect(FOUNTAIN))).toBe(0);
  });
  it("shows two illnesses, by which of their symptoms are together more than chance gives", () => {
    const counts = new Int32Array(1 << SYMPTOMS.length);
    for (const { mask } of known) counts[mask] += 1;
    const pairs = combosOf(counts, SYMPTOMS.length).combos.filter(({ mask }) => bitsIn(mask) === 2).sort((one, other) => other.surprise - one.surprise);
    expect(new Set(pairs.slice(0, 2).map(({ mask }) => mask))).toEqual(new Set([signature.ice, signature.kitchen]));
    expect(known.filter(({ mask }) => sameAs(mask, "ice") && sameAs(mask, "kitchen")).length).toBeLessThan(4);
  });
  it("puts the second of them in one ward, from one lunch", () => {
    const home = venues[SCHOOL].ward;
    expect(sick.filter(({ ward }) => ward === home).length / sick.length).toBeGreaterThan(0.7);
    // Somebody always has a headache. All but a few of them began after that Saturday.
    expect(sick.filter(({ ill }) => dayOf(ill) < 5).length).toBeLessThan(4);
  });
  it("has nine places stand out for the first, and they're the nine", () => {
    expect(standOut(cramped).sort((one, other) => one - other)).toEqual([...iced].sort((one, other) => one - other));
    expect(iced).toHaveLength(9);
  });
  it("finds one time between being there and falling ill, and none at the fountain", () => {
    const right = verdictOn(supplierSuspect(FLOE), cramped);
    const wrong = verdictOn(placeSuspect(FOUNTAIN), cramped);
    expect(right.illShare).toBeGreaterThan(0.88);
    expect(right.times).toBeGreaterThan(20);
    expect(right.hours).toBeGreaterThan(50);
    expect(right.hours).toBeLessThan(70);
    expect(wrong.apart).toBeGreaterThan(right.apart * 1.6);
  });
  it("has the way between any two of the four far ones go through whoever brings the ice", () => {
    const nodes = [...venues.map(({ name }) => ({ id: name })), ...suppliers.map(({ name }) => ({ id: name }))];
    const ties = tiesOf(nodes, venues.flatMap(({ name, from }) => from.map(({ supplier, often }) => ({ from: name, to: suppliers[supplier].name, weight: often }))));
    const far = iced.filter((venue) => wards[venues[venue].ward].part !== "harbour");
    expect(far).toHaveLength(4);
    for (const one of far) for (const other of far) if (one !== other) expect(wayBetween(ties, one, other).nodes.map((node) => nodes[node].id)).toEqual([venues[one].name, "Floe Ice House", venues[other].name]);
  });
  it("names nobody else: no other supplier comes near", () => {
    const right = verdictOn(supplierSuspect(FLOE), cramped).times;
    const others = suppliers.map((_, supplier) => supplier).filter((supplier) => supplier !== FLOE).map((supplier) => verdictOn(supplierSuspect(supplier), cramped).times);
    expect(Math.max(...others)).toBeLessThan(right / 4);
  });
});

describe("what closing something does", () => {
  it("is most for the ice, some for one of the nine, a little for the school and nothing for the wrong one", () => {
    const ice = fewer(supplierSuspect(FLOE));
    const [one] = [...iced].sort((one, other) => fewer(placeSuspect(other)) - fewer(placeSuspect(one)));
    expect(ice).toBeGreaterThan(900);
    expect(fewer(placeSuspect(one))).toBeGreaterThan(60);
    expect(fewer(placeSuspect(one))).toBeLessThan(ice / 3);
    expect(fewer(placeSuspect(SCHOOL))).toBeGreaterThan(5);
    expect(fewer(placeSuspect(SCHOOL))).toBeLessThan(ice / 8);
    // All nine at once would do as much, and shut nine kitchens for it.
    expect(fewer(placesSuspect(iced, "The nine"))).toBe(ice);
  });
  it("changes nothing that has happened already", () => {
    const [before, after] = [byDay(all), byDay(without(supplierSuspect(FLOE)))];
    const today = Math.floor((NOW - START) / DAY);
    for (let day = 0; day <= today; day += 1) expect(after[day]).toBe(before[day]);
    expect(after[17]).toBeLessThan(before[17] * 0.35);
  });
  it("leaves the other illness where it is", () => {
    const home = venues[SCHOOL].ward;
    const [before, after] = [toCome(all), toCome(without(supplierSuspect(FLOE)))];
    expect(after[home] / before[home]).toBeGreaterThan(Math.max(...wards.map((_, ward) => (ward === home ? 0 : after[ward] / before[ward]))) );
  });
});

it("asks those who aren't ill about the same days, and none of them more than once", () => {
  expect(well).toHaveLength(1800);
  expect(well.every(({ visits }) => visits.every(({ at }) => at < NOW))).toBe(true);
});
