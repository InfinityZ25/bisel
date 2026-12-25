/* The questions there are to ask of it. None of them looks at why somebody is ill: `cause` and `where` are only for what's still to come. */
import { illness, signature, SYMPTOMS, WINDOW, type Person, type Visit } from "./illness.js";
import { DAY, DAYS, FLOE, HOUR, NOW, START, suppliers, venues, wards } from "./place.js";

/** What could be behind it: a place, whoever brings things to several, or some places together. */
export type Suspect = { id: string; name: string; what: "place" | "supplier" | "places"; venues: readonly number[]; at: { x: number; y: number } };
const middle = (list: readonly number[]) => ({ x: list.reduce((sum, venue) => sum + venues[venue].x, 0) / (list.length || 1), y: list.reduce((sum, venue) => sum + venues[venue].y, 0) / (list.length || 1) });
/** Floe is by the water, behind the smokehouses. The others are wherever most of what they bring goes. */
const FLOE_AT = { x: 548, y: 506 };

export const placeSuspect = (venue: number): Suspect => ({ id: `v${venue}`, name: venues[venue].name, what: "place", venues: [venue], at: venues[venue] });
export const supplierSuspect = (supplier: number): Suspect => {
  const list = venues.flatMap(({ from }, venue) => (from.some((each) => each.supplier === supplier) ? [venue] : []));
  return { id: `s${supplier}`, name: suppliers[supplier].name, what: "supplier", venues: list, at: supplier === FLOE ? FLOE_AT : middle(list) };
};
export const placesSuspect = (list: readonly number[], name: string): Suspect => ({ id: `p${list.join("-")}`, name, what: "places", venues: list, at: middle(list) });

/** The last time somebody had been at any of these. */
export const lastAt = (visits: readonly Visit[], where: ReadonlySet<number>) => {
  for (let at = visits.length - 1; at >= 0; at -= 1) if (where.has(visits[at].venue)) return visits[at].at;
  return Number.NaN;
};

export type Verdict = {
  /** How many of the ill had been there in the five days before, and how many of the well. */
  ill: number;
  illShare: number;
  wellShare: number;
  /** So many times as likely to have been there: 1 says nothing. */
  times: number;
  /** Hours from the last time they were there until they fell ill: the middle one, where the middle half begins and ends, and how far apart that is. */
  hours: number;
  early: number;
  late: number;
  apart: number;
};
export function verdictOn(suspect: Suspect, people: readonly Person[]): Verdict {
  const where = new Set(suspect.venues);
  const waits = people.map(({ visits, ill }) => (ill - lastAt(visits, where)) / HOUR).filter((wait) => wait === wait).sort((one, other) => one - other);
  const { well } = illness();
  const illShare = people.length ? waits.length / people.length : 0;
  const wellShare = well.filter(({ visits }) => lastAt(visits, where) > 0).length / well.length;
  const at = (share: number) => waits[Math.floor(waits.length * share)] ?? Number.NaN;
  const odds = (share: number) => Math.max(share, 0.002) / Math.max(1 - share, 0.002);
  return { ill: waits.length, illShare, wellShare, times: odds(illShare) / odds(wellShare), hours: at(0.5), early: at(0.25), late: at(0.75), apart: at(0.75) - at(0.25) };
}

/** Of every hundred who go to a place, how many of these people fell ill after. */
export function ratesOf(people: readonly Person[]): { ill: Float64Array; rate: Float64Array } {
  const ill = new Float64Array(venues.length);
  for (const { visits } of people) for (const venue of new Set(visits.map((visit) => visit.venue))) ill[venue] += 1;
  const days = (NOW - START) / DAY;
  return { ill, rate: ill.map((many, venue) => (many / (venues[venue].people * days)) * 100) };
}
/** Those with far more ill among their guests than places as busy as they are, in the same part of town. */
export function standOut(people: readonly Person[]): number[] {
  const { ill, rate } = ratesOf(people);
  const usual = (["harbour", "middle", "fell"] as const).map((part) => {
    const same = venues.flatMap((venue, index) => (wards[venue.ward].part === part ? [rate[index]] : [])).sort((one, other) => one - other);
    return [part, same[Math.floor(same.length / 2)] || 0.01] as const;
  });
  const of = new Map(usual);
  return venues.flatMap(({ ward }, index) => (ill[index] >= 12 && rate[index] > of.get(wards[ward].part)! * 2.6 ? [index] : []));
}

/** Everybody who falls ill if something is shut from now on: those who'd have caught it there don't, and nor does anybody they'd have given it to. */
export function without(suspect: Suspect | null): Person[] {
  const { all } = illness();
  if (!suspect) return all;
  const shut = new Set(suspect.venues);
  // Without its deliveries a place stays open, and only what came with them is gone.
  const spared = ({ caught, where, cause }: Person) => caught > NOW && shut.has(where) && (suspect.what !== "supplier" || (cause === "ice" && suspect.id === `s${FLOE}`));
  const gone = new Set<number>();
  // They're in order of when they fell ill, and nobody gives it to somebody who was ill before.
  all.forEach((person, index) => (spared(person) || (person.after >= 0 && gone.has(person.after))) && gone.add(index));
  return all.filter((_, index) => !gone.has(index));
}
/** How many fall ill on each of the days. */
export function byDay(people: readonly Person[]): Float64Array {
  const days = new Float64Array(DAYS);
  for (const { ill } of people) {
    const day = Math.floor((ill - START) / DAY);
    if (day >= 0 && day < DAYS) days[day] += 1;
  }
  return days;
}
/** How many still to come fall ill in each ward, once it's too late to do anything about today. */
export function toCome(people: readonly Person[]): Float64Array {
  const counts = new Float64Array(wards.length);
  for (const { ill, ward } of people) if (ill > NOW && ill < START + DAYS * DAY) counts[ward] += 1;
  return counts;
}
export const fewer = (suspect: Suspect) => illness().all.length - without(suspect).length;

export const sameAs = (mask: number, which: keyof typeof signature) => (mask & signature[which]) === signature[which];
export { SYMPTOMS, WINDOW };
/** What a supplier is, for the key of the map: "Who brings the ice". */
export const supplierAt = (suspect: Suspect | null) => (suspect?.what === "supplier" ? `Who brings the ${suppliers.find(({ name }) => name === suspect.name)!.what}` : "Who brings it");
