/* What the house knows about you: your money, your shelf, your word and your chair. All of it kept in this browser. */
import { chance } from "./chance.js";
import { lotOf, lots, season, type Lot } from "./lots.js";
import { COMMISSION, costs, premiumOn } from "./money.js";
import type { Entry, Pace, Result, Underway } from "./sale.js";
import { bidders, type Who } from "./bidders.js";

export type Owned = { lot: string; paid: number; sale: number };
export type Line = { sale: number; kind: "bought" | "sold" | "aunt" | "string"; lot?: string; /** What was called. */ price: number; /** What it did to the purse. */ amount: number };
/** A sale you're in the middle of. It's all here, so that nothing outside it can change what's sold in it. */
export type Open = {
  /** What's sold in it, as the list was when you sat down. */
  entries: Omit<Entry, "letter">[];
  results: Result[];
  /** How far the lot that's up has got. */
  under?: Underway;
  /** What you've promised yourself by now, and what it was when you sat down: it can be made less on the way, and not more. */
  promise: number;
  most: number;
  /** It has been pushed past. */
  broken?: boolean;
};
export type House = {
  v: 1;
  seed: number;
  purse: number;
  standing: number;
  /** How many sales have been held. */
  held: number;
  /** What you said you'd spend at the next one, at most. */
  promise: number | null;
  /** Sealed envelopes, by lot. */
  letters: Record<string, number>;
  /** What was seen under the loupe, by lot: which of the three. */
  seen: Record<string, number[]>;
  shelf: Owned[];
  /** From your shelf, in the next sale, and for how much at least. */
  offered: Record<string, number>;
  /** Where the others went. */
  gone: Record<string, { to: Who | null; price: number; sale: number }>;
  ledger: Line[];
  kept: number;
  broken: number;
  open: Open | null;
  /** What the last sale came to. */
  bill: Bill | null;
  /** How fast you like it. */
  pace: Pace;
};

/** Better chairs come with better cards. The number on your paddle comes down as you go up. */
export const chairs = [
  { at: 0, paddle: 58, name: "A folding chair, by the door", card: "To the occupier", aunt: 450 },
  { at: 14, paddle: 34, name: "A chair with arms", card: "Dear 34", aunt: 800 },
  { at: 34, paddle: 21, name: "The second row, on the aisle", card: "Dear friend of the house", aunt: 1400 },
  { at: 60, paddle: 8, name: "The front row, left of the Colonel", card: "My dear Eight", aunt: 2400 },
  { at: 95, paddle: 1, name: "The house’s own sofa", card: "Do come. We can’t start without you", aunt: 3200 },
] as const;
export const tierOf = (standing: number) => chairs.reduce((best, chair, index) => (standing >= chair.at ? index : best), 0);
export const chairOf = (standing: number) => chairs[tierOf(standing)];

export const STRING = 3;
export const KEY = "bisel-gavel";

export const fresh = (seed = 7): House => ({ v: 1, seed, purse: 900, standing: 0, held: 0, promise: null, letters: {}, seen: {}, shelf: [], offered: {}, gone: {}, ledger: [], kept: 0, broken: 0, open: null, bill: null, pace: "brisk" });

export type Coming = { number: number; name: string; line: string; entries: Entry[] };
/** The next sale: one of the season, and after that whatever has come back. What you've offered from your shelf comes third and last. Once it has begun it stays as it is. */
export function coming(house: House): Coming {
  const theme = season[house.held];
  const number = house.held + 1;
  const { name, line } = theme ?? { name: "Things that came back", line: "Previously loved. We know by whom." };
  const letter = (lot: string) => (house.letters[lot] ? { letter: house.letters[lot] } : {});
  if (house.open) return { number, name, line, entries: house.open.entries.map((entry) => ({ ...entry, ...(entry.reserve === undefined ? letter(entry.lot) : {}) })) };
  const mine: Entry[] = Object.entries(house.offered).map(([lot, reserve]) => ({ lot, reserve }));
  const own = new Set([...house.shelf.map((each) => each.lot), ...mine.map((each) => each.lot)]);
  let ids: string[];
  if (theme) ids = theme.lots;
  else {
    const { next } = chance(house.seed + number * 311);
    ids = lots.filter((lot) => !own.has(lot.id)).map((lot) => ({ id: lot.id, at: next() })).sort((one, other) => one.at - other.at).slice(0, 6).map((each) => each.id);
    ids.sort((one, other) => lotOf(one).estimate[0] - lotOf(other).estimate[0]);
  }
  const entries: Entry[] = ids.map((lot) => ({ lot, ...letter(lot) }));
  mine.forEach((entry, index) => entries.splice(Math.min(entries.length, 2 + index * 3), 0, entry));
  return { number, name, line, entries };
}
/** What became of something tonight, if it has been up already. */
export const tonight = (house: House, lot: string) => house.open?.results.find((each) => each.lot === lot);
/** Yours, and on tonight's list: it's too late to think again. */
export const printed = (house: House, lot: string) => Boolean(house.open?.entries.some((entry) => entry.lot === lot && entry.reserve !== undefined));
export const seedOf = (house: House) => house.seed * 977 + house.held * 101;

/** What a lot is worth in your opinion, which gets better the closer you look. */
export function opinion(lot: Lot, seen: number): [number, number] | null {
  if (!seen) return null;
  const [low, high] = lot.estimate;
  const share = Math.min(3, seen) / 3;
  const middle = ((low + high) / 2) * (1 - share) + lot.worth * share;
  const doubt = 0.3 - 0.2 * share;
  const round = (value: number) => { const step = value < 200 ? 5 : value < 1000 ? 10 : 50; return Math.round(value / step) * step; };
  return [round(middle * (1 - doubt)), round(middle * (1 + doubt))];
}

/** What the house would say, if you asked: a bit over half of what you have. */
export const promiseOf = ({ promise, purse, open }: House) => open?.promise ?? Math.min(purse, promise ?? Math.round((purse * 0.6) / 10) * 10);
/** What tonight has cost you so far, and what it will if the bid that's in is the last one. A promise can't be less than that any more. */
export const spoken = ({ open }: House) => (open ? open.results.reduce((sum, { to, own, price }) => sum + (to === "you" && !own ? costs(price) : 0), 0) + (open.under?.leader === "you" ? costs(open.under.price!) : 0) : 0);
/** Says what you'll spend at most, before a sale or in the middle of one. */
export const promising = (house: House, to: number): Partial<House> => {
  const { open } = house;
  if (!open) return { promise: to };
  return { open: { ...open, promise: Math.max(spoken(house), Math.min(open.most, to)), broken: undefined } };
};
/** The next chair, and how far off it is. */
export const nextChair = (standing: number) => { const next = chairs[tierOf(standing) + 1]; return next ? { ...next, more: next.at - standing, from: chairOf(standing).at } : null; };

export type Bill = {
  number: number;
  name: string;
  bought: { lot: string; price: number }[];
  sold: { lot: string; price: number; to: Who }[];
  back: string[];
  hammer: number;
  premium: number;
  string: number;
  total: number;
  /** For what you sold, less what the house keeps. */
  earned: number;
  aunt: number;
  promise: number;
  kept: boolean;
  points: { why: string; many: number }[];
  /** Before and after, as places in `chairs`. */
  from: number;
  to: number;
};

/** The sale is over: things and money change hands. */
export function settle(house: House, results: Result[], promise: number): { house: House; bill: Bill } {
  const { name, number } = coming(house);
  const bought = results.filter((each) => each.to === "you" && !each.own).map(({ lot, price }) => ({ lot, price }));
  const sold = results.flatMap(({ own, to, lot, price }) => (own && to ? [{ lot, price, to }] : []));
  const back = results.filter((each) => each.own && !each.to).map((each) => each.lot);
  const hammer = bought.reduce((sum, { price }) => sum + price, 0);
  const premium = bought.reduce((sum, { price }) => sum + premiumOn(price), 0);
  const string = bought.length ? STRING * bought.length : 0;
  const total = hammer + premium + string;
  const earned = sold.reduce((sum, { price }) => sum + price - Math.round(price * COMMISSION), 0);
  const kept = hammer + premium <= promise;
  const profits = sold.filter(({ lot, price }) => price > (house.shelf.find((each) => each.lot === lot)?.paid ?? Infinity)).length;
  const seen = results.filter(({ lot }) => (house.seen[lot]?.length ?? 0) === 3).length;
  const points = [
    { why: "For turning up", many: 2 },
    { why: bought.length === 1 ? "Something bought" : `${bought.length} things bought`, many: bought.length * 3 },
    { why: kept ? "A promise kept" : "A promise, bent", many: kept ? 4 : -3 },
    { why: "For looking closely", many: seen },
    { why: "Sold at a profit", many: profits * 4 },
  ].filter(({ many }) => many);
  const from = tierOf(house.standing);
  const standing = Math.max(0, house.standing + points.reduce((sum, { many }) => sum + many, 0));
  const to = tierOf(standing);
  const aunt = chairs[to].aunt;
  const sale = number;
  const ledger: Line[] = [
    ...bought.map(({ lot, price }): Line => ({ sale, kind: "bought", lot, price, amount: -costs(price) })),
    ...(string ? [{ sale, kind: "string", price: string, amount: -string } satisfies Line] : []),
    ...sold.map(({ lot, price }): Line => ({ sale, kind: "sold", lot, price, amount: price - Math.round(price * COMMISSION) })),
    { sale, kind: "aunt", price: aunt, amount: aunt },
  ];
  const gone = { ...house.gone };
  for (const { lot, price, to: who, own } of results) {
    if (who === "you" && !own) delete gone[lot];
    else if (!own || who) gone[lot] = { to: who, price, sale };
  }
  const away = new Set(sold.map((each) => each.lot));
  const bill: Bill = { number, name, bought, sold, back, hammer, premium, string, total, earned, aunt, promise, kept, points, from, to };
  return {
    bill,
    house: {
      ...house,
      purse: house.purse - total + earned + aunt,
      standing,
      held: house.held + 1,
      promise: null,
      letters: {},
      // What was sent back while it went on is for the next one.
      offered: Object.fromEntries(Object.entries(house.offered).filter(([lot]) => !results.some((each) => each.own && each.lot === lot))),
      shelf: [...house.shelf.filter((each) => !away.has(each.lot)), ...bought.map(({ lot, price }) => ({ lot, paid: costs(price), sale }))],
      gone,
      ledger: [...ledger, ...house.ledger],
      kept: house.kept + Number(kept),
      broken: house.broken + Number(!kept),
      open: null,
      bill,
    },
  };
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const known = new Set(lots.map((lot) => lot.id));
const rowsOf = (value: unknown) => (typeof value === "object" && value ? Object.entries(value).filter(([lot]) => known.has(lot)) : []);

const somebody = new Set<unknown>(["you", ...bidders.map(({ id }) => id)]);
/** Half a sale. It only counts if what's sold is what was on the list, and if the lot that's up makes no sense it's begun again. */
function halfway(open: Open | null | undefined, house: House): Open | null {
  if (!open || !Array.isArray(open.results) || !isNumber(open.promise)) return null;
  const listed = Array.isArray(open.entries) && open.entries.length ? open.entries : coming(house).entries;
  if (!listed.every((entry) => entry && known.has(entry.lot) && (entry.reserve === undefined || isNumber(entry.reserve))) || new Set(listed.map(({ lot }) => lot)).size < listed.length) return null;
  const { results, promise, under } = open;
  if (results.length > listed.length || !results.every((each, index) => each?.lot === listed[index].lot && isNumber(each.price) && (each.to === null || somebody.has(each.to)))) return null;
  const sound = under && results.length < listed.length && ["open", "once", "twice", "falling"].includes(under.phase) && [under.now, under.ask, under.luck, under.grudge, under.lulls].every(isNumber)
    && (under.leader === null ? under.price === null : somebody.has(under.leader) && isNumber(under.price)) && Array.isArray(under.out) && Array.isArray(under.bids) && under.bids.every((bid) => bid && somebody.has(bid.by) && isNumber(bid.amount) && isNumber(bid.at))
    && under.limits && bidders.every(({ id }) => isNumber(under.limits[id]));
  return { entries: listed.map(({ lot, reserve }) => (reserve === undefined ? { lot } : { lot, reserve })), results, promise, most: Math.max(promise, isNumber(open.most) ? open.most : 0), ...(sound && { under }), ...(open.broken && { broken: true }) };
}
/** The last bill, or none: it's only paper. */
function filed(bill: Bill | null | undefined): Bill | null {
  if (!bill || typeof bill.name !== "string" || ![bill.number, bill.hammer, bill.premium, bill.string, bill.total, bill.earned, bill.aunt, bill.promise].every(isNumber) || !chairs[bill.from] || !chairs[bill.to]) return null;
  const lines = (all: unknown): all is { lot: string; price: number }[] => Array.isArray(all) && all.every((each) => each && known.has(each.lot) && isNumber(each.price));
  const fine = lines(bill.bought) && lines(bill.sold) && bill.sold.every(({ to }) => somebody.has(to)) && Array.isArray(bill.back) && bill.back.every((lot) => known.has(lot)) && Array.isArray(bill.points) && bill.points.every((each) => each && typeof each.why === "string" && isNumber(each.many));
  return fine ? bill : null;
}

/** What was kept, as far as it makes sense. Anything else in there and you start again, politely. */
export function recall(text: string | null): House | null {
  try {
    const kept = JSON.parse(text ?? "null") as House | null;
    if (!kept || kept.v !== 1 || ![kept.seed, kept.purse, kept.standing, kept.held].every(isNumber) || !Array.isArray(kept.shelf) || !Array.isArray(kept.ledger)) return null;
    const amounts = (value: unknown) => Object.fromEntries(rowsOf(value).filter(([, amount]) => isNumber(amount) && amount > 0)) as Record<string, number>;
    const shelf = kept.shelf.filter((each) => each && known.has(each.lot) && isNumber(each.paid));
    const base = fresh(kept.seed);
    const whole: House = {
      ...base, purse: Math.max(0, kept.purse), standing: Math.max(0, kept.standing), held: Math.max(0, Math.floor(kept.held)),
      promise: isNumber(kept.promise) ? Math.max(0, kept.promise) : null,
      letters: amounts(kept.letters), offered: Object.fromEntries(Object.entries(amounts(kept.offered)).filter(([lot]) => shelf.some((each) => each.lot === lot))),
      seen: Object.fromEntries(rowsOf(kept.seen).filter(([, all]) => Array.isArray(all)).map(([lot, all]) => [lot, [...new Set((all as number[]).filter((mark) => mark === 0 || mark === 1 || mark === 2))]])),
      shelf,
      gone: Object.fromEntries(rowsOf(kept.gone).filter(([, each]) => each && isNumber((each as { price: number }).price))) as House["gone"],
      ledger: kept.ledger.filter((line) => line && isNumber(line.amount) && isNumber(line.price) && (!line.lot || known.has(line.lot))),
      kept: isNumber(kept.kept) ? kept.kept : 0, broken: isNumber(kept.broken) ? kept.broken : 0,
      pace: kept.pace === "unhurried" || kept.pace === "hand" ? kept.pace : "brisk",
    };
    whole.open = halfway(kept.open, whole);
    whole.bill = filed(kept.bill);
    return whole;
  } catch {
    return null;
  }
}
