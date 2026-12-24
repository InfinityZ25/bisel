/* Who else is in the room. Each has a way of bidding you can learn, and most can be beaten by it. */
import type { Chance } from "./chance.js";
import type { Lot, Taste } from "./lots.js";
import { stepAt, under, up } from "./money.js";

export type BidderId = "quill" | "struth" | "pell" | "crumb" | "nephew" | "lunt" | "phone" | "drake";
export type Who = BidderId | "you";

/** What a bidder can see of the room. */
export type View = {
  lot: Lot;
  /** What the next bid has to be. */
  ask: number;
  price: number | null;
  leader: Who | null;
  phase: "open" | "once" | "twice";
  /** Everyone who has bid on this lot, latest first. */
  bids: { by: Who; amount: number }[];
  /** How often each of them has been outbid on it, by anybody and by you. */
  beaten: Partial<Record<BidderId, number>>;
  grudge: number;
};
/** What they mean to do: so much, in so many milliseconds. Nothing is to wait and see. */
export type Plan = { amount: number; after: number } | "out" | null;

export type Bidder = {
  id: BidderId;
  paddle: number;
  name: string;
  /** What the auctioneer calls them, after "to" or "with", and to their face. */
  called: string;
  spoken: string;
  /** For whoever wants to beat them. */
  about: string;
  tastes: Taste[];
  /** The most they'd give for it, made up before it begins. */
  limit: (lot: Lot, chance: Chance) => number;
  plan: (view: View, limit: number, chance: Chance) => Plan;
  /** Said when they get it, and when they don't. */
  wins: string;
  drops: string;
};

const middle = ({ estimate: [low, high] }: Lot) => (low + high) / 2;
const likes = (lot: Lot, tastes: Taste[]) => lot.tastes.some((taste) => tastes.includes(taste));
/** Not everybody wants everything: what's to somebody's taste they rarely let go by, the rest they mostly do. */
const wants = (lot: Lot, tastes: Taste[], { next }: Chance) => next() < (likes(lot, tastes) ? 0.85 : 0.45);
/** Bids the least there is, or thinks it over. */
const plainly = ({ ask }: View, limit: number, after: number): Plan => (ask > limit ? "out" : { amount: ask, after });

export const bidders: Bidder[] = [
  {
    id: "quill", paddle: 12, name: "Mrs Quillfeather", called: "Mrs Quillfeather", spoken: "Mrs Quillfeather", tastes: ["paper", "time"],
    about: "Knits until you think it’s yours. She only ever bids at “going twice”.",
    limit: (lot, luck) => (wants(lot, ["paper", "time", "sea"], luck) ? middle(lot) * luck.within(0.7, 1.2) : 0),
    plan: (view, limit, { within }) => (view.ask > limit ? "out" : view.phase === "twice" ? { amount: view.ask, after: within(700, 1700) } : null),
    wins: "Mrs Quillfeather, who hasn’t dropped a stitch.", drops: "Mrs Quillfeather counts her stitches.",
  },
  {
    id: "struth", paddle: 7, name: "Colonel Struth", called: "the Colonel", spoken: "Colonel", tastes: ["metal", "grand"],
    about: "Hates losing more than he likes things. Beat him twice and he’ll overpay to stop you.",
    limit: (lot, luck) => (wants(lot, ["metal", "grand"], luck) ? middle(lot) * luck.within(0.5, 0.92) : 0),
    plan(view, limit, { within, next }) {
      const cross = (view.beaten.struth ?? 0) + view.grudge;
      const most = limit * Math.min(1.4, 1 + 0.06 * cross);
      const amount = cross > 3 && next() < 0.3 ? up(view.ask) : view.ask;
      return view.ask > most ? "out" : { amount: Math.min(amount, Math.max(view.ask, under(most))), after: within(520, 1150) };
    },
    wins: "the Colonel. He’s already standing.", drops: "The Colonel has gone the colour of the curtains.",
  },
  {
    id: "pell", paddle: 31, name: "Mr Pell", called: "Mr Pell", spoken: "Mr Pell", tastes: [],
    about: "Has no opinions, and copies other people’s. If two of them want it, so does he.",
    limit: (lot, { within }) => middle(lot) * within(0.65, 1.15),
    plan(view, limit, { within }) {
      const others = new Set(view.bids.map((bid) => bid.by).filter((by) => by !== "pell"));
      if (view.ask > limit) return "out";
      return others.size >= 2 && view.phase !== "twice" ? { amount: view.ask, after: within(1300, 2500) } : null;
    },
    wins: "Mr Pell, who looks round to see if that was right.", drops: "Mr Pell never really wanted it, now that he sees.",
  },
  {
    id: "crumb", paddle: 3, name: "Dame Isolde Crumb", called: "Dame Isolde", spoken: "Dame Isolde", tastes: ["kitchen", "sad"],
    about: "Asleep, unless it’s for a kitchen or it’s sad. Then she won’t be stopped by money.",
    limit: (lot, { within }) => (likes(lot, ["kitchen"]) ? middle(lot) * within(0.85, 1.6) : likes(lot, ["sad"]) ? middle(lot) * within(0.45, 1.05) : 0),
    plan: (view, limit, { within }) => plainly(view, limit, within(1100, 2100)),
    wins: "Dame Isolde. Somebody wake her and tell her.", drops: "Dame Isolde has gone back to sleep.",
  },
  {
    id: "nephew", paddle: 44, name: "Somebody’s nephew", called: "the nephew", spoken: "young man", tastes: ["noise", "grand"],
    about: "Spends his aunt’s money in jumps, to frighten you. Now and then he frightens himself.",
    limit: (lot, luck) => (wants(lot, ["noise", "grand"], luck) ? middle(lot) * luck.within(0.5, 1.4) : 0),
    plan(view, limit, { within, next }) {
      const bold = view.bids.filter((bid) => bid.by === "nephew").length;
      if (view.ask > limit || (bold > 0 && next() < 0.16)) return "out";
      const jump = next() < 0.6 ? up(view.ask, 1 + Math.floor(next() * 2)) : view.ask;
      return { amount: Math.max(view.ask, Math.min(jump, under(limit))), after: within(700, 1700) };
    },
    wins: "the nephew, with his aunt’s compliments.", drops: "The nephew is looking at his shoes. Nice shoes.",
  },
  {
    id: "lunt", paddle: 19, name: "Dr Lunt", called: "Dr Lunt", spoken: "Doctor", tastes: ["time", "sea"],
    about: "Knows exactly what everything is worth, and stops just short of it. Watch where.",
    limit: (lot, luck) => (wants(lot, ["time", "sea"], luck) ? lot.worth * luck.within(0.7, 0.8) : 0),
    plan: (view, limit, { within }) => plainly(view, limit, within(1500, 2700)),
    wins: "Dr Lunt. It was worth more, then.", drops: "Dr Lunt has closed her catalogue. Make of that what you like.",
  },
  {
    id: "phone", paddle: 50, name: "The telephone", called: "the telephone", spoken: "telephone", tastes: ["sea", "noise", "sad"],
    about: "Nobody knows who’s on it. The line is slow and the money isn’t theirs, or is.",
    limit: (lot, { within, next }) => (next() < 0.5 ? 0 : middle(lot) * within(0.6, 1.45)),
    plan: (view, limit, { within }) => plainly(view, limit, within(2100, 3300)),
    wins: "the telephone. They’ve asked us to describe it.", drops: "The telephone says no. It took a while.",
  },
  {
    id: "drake", paddle: 26, name: "Miss Drake", called: "Miss Drake", spoken: "Miss Drake", tastes: ["grand"],
    about: "Bids to make you pay more, and never means it. It’s a pleasure to leave her with something.",
    limit: ({ estimate: [low, high] }, { within }) => low * within(0.65, 1) + (high - low) * within(0, 0.35),
    plan: (view, limit, { within }) => plainly(view, limit, within(620, 1300)),
    wins: "Miss Drake! Her face, ladies and gentlemen.", drops: "Miss Drake has found something in her bag.",
  },
];

export const bidderOf = (id: BidderId): Bidder => bidders.find((bidder) => bidder.id === id)!;
/** By how much a bid is over the one before it, in steps: one is a nod, three is a remark. */
export const stepsOver = (price: number, amount: number) => Math.round((amount - price) / stepAt(price));
