/* Everybody who's known to be ill, as things that all the charts filter together. */
import { useNarrowed, type Crossfilter, type CrossFilter } from "@bisel/react";
import { createContext, useContext, useMemo } from "react";

import { illness, signature, SYMPTOMS, type Person } from "./model/illness.js";
import { DAY, dayOf, NOW, START, wards } from "./model/place.js";

/** The days so far, as they're said: "Mon 7". */
export const days = Array.from({ length: dayOf(NOW) + 1 }, (_, day) => new Date(START + day * DAY).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).replace(",", ""));
/** When something was, for a sentence. */
export const saidAt = (at: number) => new Date(at).toLocaleString("en-GB", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).replace(",", "");
export const count = (many: number) => many.toLocaleString("en-GB");
export const percent = (share: number) => `${Math.round(share * 100)}%`;

let made: ReturnType<typeof make> | undefined;
const make = () => {
  const { known } = illness();
  return {
    ward: { values: Uint8Array.from(known, ({ ward }) => ward), names: wards.map(({ name }) => name) },
    mask: Uint8Array.from(known, ({ mask }) => mask),
    ill: { values: Uint8Array.from(known, ({ ill }) => dayOf(ill)), names: days },
    heard: { values: Uint8Array.from(known, ({ heard }) => dayOf(heard)), names: days },
  };
};
export const table = () => (made ??= make());

export const Cases = createContext<Crossfilter | null>(null);
export const useCases = () => useContext(Cases)!;

/** Those that pass every filter, and whether that's all of them. */
export function usePassing(): { people: readonly Person[]; all: boolean } {
  const cases = useCases();
  const now = useNarrowed(cases);
  return useMemo(() => {
    const { known } = illness();
    return now.filters.size ? { people: known.filter((_, index) => !cases.failed[index]), all: false } : { people: known, all: true };
  }, [cases, now]);
}

/** All the ways in which somebody can have what's typical of one of the two. */
export const masksLike = (which: keyof typeof signature) => [...new Set(illness().known.flatMap(({ mask }) => ((mask & signature[which]) === signature[which] ? [mask] : [])))];
const same = (one: readonly number[], other: readonly number[]) => one.length === other.length && one.every((each) => other.includes(each));
const symptomsIn = (mask: number) => SYMPTOMS.filter((_, bit) => mask & (1 << bit));

const listed = (names: readonly string[]) => (names.length < 4 ? names.join(", ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`);
/** One after the other they're said as a stretch, and else one by one. */
const stretch = (which: readonly number[]) => {
  const sorted = [...which].sort((one, other) => one - other);
  const [from, to] = [sorted[0], sorted.at(-1)!];
  return sorted.length > 2 && to - from === sorted.length - 1 ? `${days[from]} to ${days[to]}` : listed(sorted.map((day) => days[day]));
};
/** What a filter leaves, in words. */
export function said(column: string, filter: CrossFilter): string {
  if (!("only" in filter)) return column;
  if (column === "ward") return listed(filter.only.map((ward) => wards[ward].name));
  if (column === "ill") return `Ill ${stretch(filter.only)}`;
  if (column === "heard") return `Heard of ${stretch(filter.only)}`;
  if (same(filter.only, masksLike("ice"))) return "Cramps with fever";
  if (same(filter.only, masksLike("kitchen"))) return "Vomiting with headache";
  return listed(filter.only.map((mask) => symptomsIn(mask).join(" + ")));
}
export const symptoms = (mask: number) => symptomsIn(mask).join(", ").toLowerCase();
