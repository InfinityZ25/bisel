/* What every machine here can say of itself, and be told. */
import type { Point } from "./gl/matrix.js";
import type { Mesh, Spot } from "./gl/shape.js";
import type { Reach, Thing } from "./gl/view.js";

export type Name = "watch" | "gear" | "ball";
/** Where a hand is on the machine, for any height it may be at. */
export type Hand = (height: number) => Spot;
export type Part = {
  id: string;
  name: string;
  /** What it does, in a sentence or two. */
  about: string;
  /** Where to look for it, and how much of the picture it's worth: 1 is all of it. */
  at: Point;
  share: number;
};

export type Machine = {
  things: readonly Thing[];
  reach: Reach;
  /** What has to be in the picture, whichever way it's turned. */
  ends: () => readonly Point[];
  /** The place the picture turns about. */
  middle: () => Point;
  /** Which way it's looked at to begin with, in degrees. */
  view: { around: number; above: number };
  /** So many seconds on. Says whether it has more to do by itself. When `calm` it only goes where it's put. */
  tick: (seconds: number, calm: boolean) => boolean;
  /** Takes hold of what's there to be taken. Says whether there was anything. */
  take: (hand: Hand, touch: boolean) => boolean;
  drag: (hand: Hand) => void;
  drop: () => void;
  /** Whether a hand there would have something to take. */
  over: (hand: Hand) => boolean;
  /** A mouse goes over it with nothing held. Says whether that changed anything. */
  hover?: (hand: Hand) => boolean;
  /** Something of it has other points than it had, and the card should have them too. */
  renews?: () => readonly Mesh[];
  /** A key that isn't the page's. Says whether it was its own. `around` is where it's seen from. */
  key: (key: string, far: boolean, around: number) => boolean;
  /** What there is to read, by name, already written. */
  read: () => Readonly<Record<string, string>>;
  /** Everything a screen reader should be told of it now. */
  say: (around: number) => string;
};
