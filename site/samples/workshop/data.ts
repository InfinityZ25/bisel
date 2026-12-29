/* The example's data. Everyone and everything in it is made up. */
import type { ActivityItem, CalendarEvent, TagColor, Tone } from "@bisel/react";

export type Stage = "enquiry" | "quoted" | "shop" | "delivered";
export type Job = { id: string; stage: Stage; piece: string; client: string; timber: string; price: number; hours: number; due: string; owner: string; tags: string[]; late?: boolean; notes: ActivityItem[] };

export const stages: { id: Stage; title: string; tone: Tone; progress: number; hint: string }[] = [
  { id: "enquiry", title: "Enquiry", tone: "neutral", progress: 0, hint: "Nobody is waiting for a price." },
  { id: "quoted", title: "Quoted", tone: "accent", progress: 0.35, hint: "Send a quote and it waits here." },
  { id: "shop", title: "In the shop", tone: "warn", progress: 0.7, hint: "The benches are free." },
  { id: "delivered", title: "Delivered", tone: "good", progress: 1, hint: "Nothing delivered this month." },
];
export const stage = (id: Stage) => stages.find((each) => each.id === id)!;

export const people = ["Maren Holt", "Idris Kane", "Noémie Laurent"];
export const timbers = ["Alder", "Ash", "Oak", "Walnut"];
export const tags: { name: string; color: TagColor }[] = [
  { name: "Outdoor", color: "green" },
  { name: "School", color: "blue" },
  { name: "Commission", color: "purple" },
  { name: "Repair", color: "orange" },
];

const note = (id: string, name: string, date: string, comment: string): ActivityItem => ({ id, person: { name }, date, comment });
const did = (id: string, name: string, date: string, action: string): ActivityItem => ({ id, person: { name }, date, action });

export const jobs: Job[] = [
  { id: "0147", stage: "enquiry", piece: "Garden gate", client: "Tomás Vidal", timber: "Oak", price: 1240, hours: 16, due: "2027-03-19", owner: "Noémie Laurent", tags: ["Outdoor"], notes: [did("a", "Noémie Laurent", "2026-12-21T10:00:00Z", "wrote it down")] },
  { id: "0145", stage: "enquiry", piece: "Window seat", client: "Ines Falk", timber: "Ash", price: 1900, hours: 24, due: "2027-03-12", owner: "Maren Holt", tags: [], notes: [note("a", "Maren Holt", "2026-12-18T09:30:00Z", "Three metres, and the wall isn’t straight. Measure twice.")] },
  { id: "0144", stage: "enquiry", piece: "Twelve stools", client: "Harbour School", timber: "Ash", price: 2160, hours: 38, due: "2027-03-08", owner: "Idris Kane", tags: ["School"], notes: [did("a", "Idris Kane", "2026-12-17T12:00:00Z", "wrote it down")] },
  { id: "0142", stage: "quoted", piece: "Alder dining table", client: "Pilar Soto", timber: "Alder", price: 2480, hours: 36, due: "2027-02-19", owner: "Maren Holt", tags: ["Commission"], notes: [did("a", "Maren Holt", "2026-12-14T09:00:00Z", "sent revision 04"), note("b", "Idris Kane", "2026-12-16T15:20:00Z", "The wide board has a knot at the left end. She wants to keep it.")] },
  { id: "0143", stage: "quoted", piece: "Church door, new panel", client: "St Brannock’s", timber: "Oak", price: 1780, hours: 26, due: "2027-02-26", owner: "Idris Kane", tags: ["Repair", "Outdoor"], notes: [did("a", "Idris Kane", "2026-12-15T09:00:00Z", "sent the quote")] },
  { id: "0141", stage: "shop", piece: "Oak bookcase", client: "Harbour School", timber: "Oak", price: 3900, hours: 54, due: "2027-02-02", owner: "Idris Kane", tags: ["School"], late: true, notes: [note("a", "Idris Kane", "2026-12-19T16:00:00Z", "Waiting for two boards. The mill says Friday.")] },
  { id: "0140", stage: "shop", piece: "Walnut writing desk", client: "Olu Adeyemi", timber: "Walnut", price: 3150, hours: 42, due: "2027-02-12", owner: "Maren Holt", tags: ["Commission"], notes: [did("a", "Maren Holt", "2026-12-20T08:10:00Z", "glued the top")] },
  { id: "0138", stage: "delivered", piece: "Ash bench", client: "Café Tramuntana", timber: "Ash", price: 640, hours: 12, due: "2026-12-11", owner: "Noémie Laurent", tags: ["Outdoor"], notes: [did("a", "Noémie Laurent", "2026-12-11T11:00:00Z", "delivered it")] },
];

export const events = (list: Job[]): CalendarEvent[] => [
  { id: "timber", date: "2027-02-05", title: "Timber arrives", tone: "accent" },
  { id: "oil", date: "2027-02-09", title: "Oil delivery" },
  ...list.map((job): CalendarEvent => ({ id: job.id, date: job.due, title: job.piece, detail: job.client, tone: job.late ? "bad" : stage(job.stage).tone })),
];
