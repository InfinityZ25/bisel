/* Eight questions, one after the other, as somebody who has done this before would ask them. Each lays the desk out for its answer: the filters, the chart, and who's suspected. Nobody has to follow them. */
import type { Crossfilter } from "@bisel/react";

import { masksLike } from "./cases.js";
import { placesSuspect, placeSuspect, standOut, supplierSuspect } from "./model/ask.js";
import { illness, signature } from "./model/illness.js";
import { FLOE, FOUNTAIN, SCHOOL, venueAt, venues } from "./model/place.js";
import { read, set, type State } from "./store.js";

type Which = keyof typeof signature;
export type Lead = {
  /** In the address, so that a question can be sent to somebody. */
  id: string;
  ask: string;
  see: string;
  /** Whose symptoms are looked at. Left out, everybody's. */
  only?: Which;
  lay: () => Partial<State>;
};

const like = (which: Which) => illness().known.filter(({ mask }) => (mask & signature[which]) === signature[which]);
/** The nine, as whoever finds them has them: places, and not yet somebody who brings them something. */
export const nine = () => {
  const list = standOut(like("ice"));
  return placesSuspect(list, `${list.length} places`);
};
const FAR = ["The Leaning Mast", "The Quiet Tumbler"];

export const leads: Lead[] = [
  { id: "where", ask: "Where are they?", see: "For as many as live there, the harbour has most. The fell looks spared. Count them by when somebody heard, and you’ll see that word from up there takes two or three days.", lay: () => ({ tab: "word", by: "ill", suspect: null, kept: [], place: "town" }) },
  { id: "fountain", ask: "Is it the fountain?", see: "Seven in ten of the ill had drunk at it, which sounds like an answer. So had seven in ten of those who are well. And after it they fell ill at any hour, which means after none in particular.", lay: () => ({ tab: "timing", suspect: placeSuspect(FOUNTAIN), kept: [], place: "clues" }) },
  { id: "two", ask: "Is it one illness?", see: "Cramps come with fever and vomiting with a headache, far more often than chance would have it. Almost nobody has all four. There are two of them, and mixed together neither makes sense.", lay: () => ({ tab: "illness", suspect: null, kept: [], place: "clues" }) },
  { id: "tern-hill", ask: "Where’s the smaller one?", see: "Take only those who vomit with a headache, and the map has one ward left. They’d had lunch at its school on Saturday, or they live with somebody who had. It’s passed from hand to hand now, and shutting a door won’t stop it.", only: "kitchen", lay: () => ({ tab: "word", by: "ill", suspect: placeSuspect(SCHOOL), kept: [], place: "town" }) },
  { id: "nine", ask: "And the larger?", see: "Now only those with cramps and fever. How busy a place is goes along the bottom, and how many of its guests fell ill goes up. Nine stand clear of the rest, and four of those are nowhere near the harbour.", only: "ice", lay: () => ({ tab: "places", suspect: nine(), kept: [], place: "clues" }) },
  { id: "when", ask: "When did they catch it?", see: "Each line is somebody, from when they were at one of the nine until they fell ill. They stand in steps: a Tuesday and the day after, a Friday and the day after. Something is brought there twice a week.", only: "ice", lay: () => ({ tab: "timing", suspect: nine(), kept: [], place: "clues" }) },
  { id: "share", ask: "What do the nine have in common?", see: "Everybody who brings them anything is in here. Take the two that are furthest apart: the shortest way from one to the other goes through a single name.", only: "ice", lay: () => ({ tab: "supply", suspect: nine(), kept: FAR.map((name) => idOf.venue(venueAt.get(name)!)), place: "clues" }) },
  { id: "sign", ask: "Will you sign it?", see: "One ice house, nine places, two deliveries a week. There’s one order to give tonight, and it’s yours. Hold the button to sign.", only: "ice", lay: () => ({ tab: "supply", suspect: supplierSuspect(FLOE), kept: [idOf.supplier(FLOE)], place: "order" }) },
];
/** What a place and whoever brings it something are called in the web. */
export const idOf = { venue: (venue: number) => venues[venue].name, supplier: (supplier: number) => `s${supplier}` };

/** Lays the desk out for a question. */
export function ask(cases: Crossfilter, lead: number) {
  const { only, lay } = leads[lead];
  for (const column of ["ward", "ill", "heard"]) cases.filter(column, null);
  cases.filter("mask", only ? { only: masksLike(only) } : null);
  set({ lead, ahead: false, ...lay(), ...(read().signed && { signed: null }) });
}
