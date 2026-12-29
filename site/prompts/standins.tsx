/*
 * What the examples borrow from this site, each in a line or two, so that their
 * code runs wherever it's pasted. scripts/read.ts writes these in where a demo
 * imports from the site's own files. A file of figures with a lot in it has its
 * own of the same name in standins/. What isn't in either is brought along whole.
 */
import { cn, columns } from "@bisel/react";
import type { ComponentProps } from "react";

/** Your own pictures go here. */
const drawn = (hue: number) => ({ className, ...props }: ComponentProps<"svg">) => (
  <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" role={props["aria-label"] ? "img" : undefined} aria-hidden={!props["aria-label"]} className={cn("block size-full", className)} {...props}>
    <path fill={`oklch(0.78 0.07 ${hue})`} d="M0 0h800v600H0z" />
    <path fill={`oklch(0.55 0.1 ${hue})`} d="M0 600V420l220-160 180 150 130-90 270 220v60z" />
  </svg>
);
export const ChairPicture = drawn(60);
export const TablePicture = drawn(40);
export const LampPicture = drawn(85);
export const WindowPicture = drawn(230);
export const ShelvesPicture = drawn(50);
export const PlanePicture = drawn(75);
export const DovetailPicture = drawn(65);
export const LogsPicture = drawn(140);
export const GrainPicture = drawn(55);
export const pictures = ["chair", "table", "lamp", "window", "shelves", "plane", "workshop", "dovetail", "logs", "grain"].map((id, at) => ({ id, name: `The ${id}`, about: `What the ${id} looks like`, Picture: drawn(at * 36) }));

/** Your own film goes here: a `<video>`, or anything that moves. */
export const DayFilm = ({ playing, className, ...props }: { playing: boolean } & ComponentProps<"div">) => <div className={cn(className, "bg-linear-to-br from-[oklch(0.75_0.14_60)] to-[oklch(0.4_0.12_265)]", playing && "animate-pulse")} {...props} />;

export const records = ["Low Tide", "Nineteen Doors", "Paper Weather", "The Long Way", "Salt", "Orchard", "Night Bus"].map((title, at) => ({ id: title, title, by: "Salt Choir", year: 2015 + at, cover: <div className="size-full" style={{ background: `oklch(0.6 0.13 ${at * 51})` }} /> }));

/** What’s foil is where this isn’t clear. A drawing of yours goes here, as `url("…")`. */
const stamp = "radial-gradient(circle at 50% 45%, black 24%, transparent 25% 32%, black 33% 34%, transparent 35%)";
export const lampFoil = stamp;
export const tideFoil = stamp;
export const inlayFoil = stamp;
export const windowFoil = "linear-gradient(black, black) 50% 40% / 86% 66% no-repeat";

/** A pack of cards. Any faces will do. */
export type PlayingCard = { id: string; suit: string; rank: number };
export const suits = ["sun", "tide", "leaf", "peak"];
export const pack: PlayingCard[] = Array.from({ length: 36 }, (_, at) => ({ id: `card-${at}`, suit: suits[(at * 23) % 4], rank: (at % 9) + 1 }));
export const nameOf = ({ suit, rank }: PlayingCard) => `${rank} of ${suit}`;
export const CardFront = ({ card }: { card: PlayingCard }) => <div className="grid size-full place-items-center bg-[oklch(0.96_0.02_88)] text-title font-semibold text-[oklch(0.35_0.08_50)]">{card.rank}</div>;
export const CardBack = () => <div className="size-full bg-[oklch(0.42_0.08_232)]" />;

/** One layer of a landscape. Drawings of yours go here, wider than what’s seen of them, with nothing behind. */
const land = (top: number, color: string) => (_: { id?: string }) => <svg aria-hidden viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="block size-full overflow-visible"><path fill={color} d={`M-200 1100V${top}q300 -90 600 0t600 0 800 20V1100z`} /></svg>;
export const Sky = land(-200, "light-dark(oklch(0.93 0.04 80), oklch(0.32 0.05 230))");
export const Clouds = land(-300, "transparent");
export const Mountains = land(470, "light-dark(oklch(0.72 0.05 200), oklch(0.42 0.04 215))");
export const Hills = land(560, "light-dark(oklch(0.62 0.07 180), oklch(0.37 0.05 200))");
export const Headland = land(640, "light-dark(oklch(0.52 0.08 175), oklch(0.32 0.05 195))");
export const Sea = land(700, "light-dark(oklch(0.48 0.08 215), oklch(0.28 0.05 225))");
export const Boat = land(1000, "transparent");
export const Shore = land(840, "oklch(0.2 0.03 200)");
export const Dusk = Sky;
export const Peaks = Mountains;
export const Larches = land(620, "light-dark(oklch(0.5 0.1 70), oklch(0.3 0.06 60))");
export const Tent = land(760, "light-dark(oklch(0.66 0.15 45), oklch(0.55 0.13 45))");
export const Ferns = land(850, "oklch(0.24 0.05 150)");

export const Valley = () => <div className="absolute inset-0 rounded-[inherit] bg-linear-to-b from-[oklch(0.86_0.06_70)] to-[oklch(0.4_0.07_190)]" />;

/** Readings of yours go here: when it began, how far apart they are, and a row of figures for each line. */
const readings = (start: number, step: number, count: number, lines: { from: number; by: number }[]) => columns({ start, step }, lines.map(({ from, by }, line) => Float32Array.from({ length: count }, (_, at) => from + by * Math.sin(at / (count / 40) + line) + (by / 4) * Math.sin(at / 7))));
export const YEAR = Date.UTC(2026, 0, 1);
export const BANK = 2.4;
const theRiver = readings(YEAR, 60_000, 525_600, [{ from: 1.6, by: 0.9 }]);
export const river = () => theRiver;
const theRain = readings(YEAR, 3_600_000, 8760, [{ from: 4, by: 3 }]);
export const rain = () => theRain;
export const floods = () => [{ from: YEAR + 45 * 86_400_000, to: YEAR + 49 * 86_400_000, label: "February flood", tone: "bad" as const }];
export const riverEvents = [{ at: YEAR + 104 * 86_400_000, label: "Weir repaired" }];
export const machines = Array.from({ length: 40 }, (_, at) => `Machine ${at + 1}`);
export const minutes = { start: Date.UTC(2026, 8, 7), step: 60_000 };
export const allWarmth = async (_stopped: () => boolean) => machines.map((_, machine) => Float32Array.from({ length: 100_800 }, (_, at) => 40 + 14 * Math.sin((at / 1440) * 2 * Math.PI) + (machine % 7)));
export const timbers = ["Oak", "Walnut", "Ash", "Alder", "Pine"];
export const SHUT = Date.UTC(2020, 2, 16);
const thePrices = readings(Date.UTC(2016, 11, 1), 86_400_000, 3650, timbers.map((_, at) => ({ from: 400 + at * 500, by: 120 })));
export const timber = () => thePrices;
export const KILN = Date.UTC(2026, 11, 24, 9, 30);
export const kiln = () => {
  let at = 0;
  return () => [62, 55, 47].map((from) => from + Math.sin((at += 1) / 60));
};
