/* Small signs, cut like everything else: what a card does, what a creature is about to do, and what there is on the way. */
import { cn } from "@bisel/react";

import { flame, flat, limb, oval } from "./art/cut.js";
import type { Move } from "./rules/creatures.js";
import type { StopKind } from "./rules/way.js";

const claw = (x: number) => `M${x} 3C${x + 3.6} 8 ${x + 3.4} 15 ${x - 1.6} 21C${x + 6} 16.4 ${x + 7} 8.6 ${x} 3Z`;
const ray = (turn: number, from: number, to: number, wide: number) => {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return limb([[12 + cos * from, 12 + sin * from], [12 + (cos * (from + to)) / 2, 12 + (sin * (from + to)) / 2], [12 + cos * to, 12 + sin * to]], wide, wide);
};
const eye = (x: number, y: number, way: 1 | -1) => `M${x - 4.4 * way} ${y - 2.6}C${x - 1 * way} ${y - 3} ${x + 3 * way} ${y - 0.6} ${x + 4.2 * way} ${y + 2.6}C${x + 0.4 * way} ${y + 3.4} ${x - 3.6 * way} ${y + 1.6} ${x - 4.4 * way} ${y - 2.6}Z`;

const signs = {
  hit: claw(4.4) + claw(10.4) + claw(16.4),
  burn: flame(12.6, 21.5, 9.6, 20, 0) + flame(12.8, 20.4, 4.4, 9.5, 0),
  smoke: limb([[6, 21], [9.4, 16.5], [4.6, 11.5], [8.4, 5.4]], 3.6, 1) + limb([[13, 21], [16.4, 15.5], [11.6, 9.5], [15.6, 2.6]], 4, 1) + limb([[19.4, 20], [21.4, 16], [18, 12], [20.6, 7.4]], 2.8, 0.8),
  shelter: "M2.5 15.5h8.7v5.7H2.5zM12.8 15.5h8.7v5.7h-8.7zM7.3 8.5h9.4v5.7H7.3zM2.5 8.5h3.5v5.7H2.5zM18 8.5h3.5v5.7H18zM4.2 2.8h7.2v4.4H4.2zM12.9 2.8h6.9v4.4h-6.9z",
  kindling: limb([[3, 19.5], [12, 14.4], [21, 6]], 3.4, 1.8) + limb([[3, 7.4], [11, 13], [21, 19]], 3.2, 1.8) + limb([[15.4, 11], [15, 6.4], [17, 2.8]], 1.8, 1),
  coal: flat([3, 14.5], [5.6, 7.4], [11.4, 4], [18, 5.8], [21.6, 12.6], [18.4, 19], [8, 20.4]) + limb([[7, 9], [11, 12.4], [9.8, 18]], 1.9, 1) + limb([[11.6, 11.6], [16.8, 9.4]], 1.7, 1),
  warmth: flame(14.4, 12, 5.4, 10.6, 1) + limb([[13.6, 11.6], [9, 17], [4.4, 22]], 2.8, 2.6),
  draw: "M4.2 5.6 13 3l4.6 15.4-8.8 2.6zM14.8 4.4l5 1.5-3.7 12.6-.3-.9z",
  shell: flat([12, 1.6], [16, 8], [14.2, 22], [9.8, 22], [8, 8]) + flat([4.4, 9], [6.8, 12.4], [7.8, 22], [4.2, 22], [2, 14]) + flat([19.6, 9], [22, 14], [19.8, 22], [16.2, 22], [17.2, 12.4]),
  might: flat([12, 2], [21, 11], [21, 15.6], [12, 7.4], [3, 15.6], [3, 11]) + flat([12, 10.4], [21, 18.6], [21, 22.6], [12, 15.6], [3, 22.6], [3, 18.6]),
  frost: [0, 60, 120, 180, 240, 300].map((turn) => ray(turn + 30, 1, 10.6, 2) + limb([[12 + Math.cos(((turn + 14) * Math.PI) / 180) * 8.6, 12 + Math.sin(((turn + 14) * Math.PI) / 180) * 8.6], [12 + Math.cos(((turn + 30) * Math.PI) / 180) * 5.6, 12 + Math.sin(((turn + 30) * Math.PI) / 180) * 5.6], [12 + Math.cos(((turn + 46) * Math.PI) / 180) * 8.6, 12 + Math.sin(((turn + 46) * Math.PI) / 180) * 8.6]], 1.5, 1.5)).join(""),
  chill: limb([[17, 6], [10.6, 13], [4.4, 20]], 2.9, 2.7) + oval(18.2, 4.7, 2.7, 3.3, 40) + flat([13.5, 17.5], [21.5, 17.5], [21.5, 20.3], [13.5, 20.3]),
  steal: limb([[3.4, 2.5], [3.6, 11], [10, 19.5]], 4, 0.8) + limb([[12, 1.5], [12.4, 9], [12, 21.5]], 4, 0.8) + limb([[20.6, 2.5], [20.4, 11], [14, 19.5]], 4, 0.8),
  drink: "M12 2C15.8 8 18.6 11.6 18.6 15.4A6.6 6.6 0 0 1 5.4 15.4C5.4 11.6 8.2 8 12 2ZM9 14.2C8.2 17.2 9.8 19.2 12.2 19.5C10.4 18.3 9.5 16.6 9 14.2Z",
  douse: limb([[2, 8], [7, 5], [12, 8.6], [17, 5], [22, 8]], 2.8, 2.8) + limb([[2, 14], [7, 11], [12, 14.6], [17, 11], [22, 14]], 2.8, 2.8) + limb([[2, 20], [7, 17], [12, 20.6], [17, 17], [22, 20]], 2.8, 2.8),
  sleep: flat([11, 3], [21.5, 3], [21.5, 5.8], [15.4, 12], [21.5, 12], [21.5, 15], [10.6, 15], [10.6, 12.2], [16.8, 6], [11, 6]) + flat([3, 13.5], [9, 13.5], [9, 15.6], [5.8, 19.2], [9, 19.2], [9, 21.5], [2.6, 21.5], [2.6, 19.4], [5.9, 15.8], [3, 15.8]),
  button: oval(12, 12, 10) + oval(8.8, 8.8, 1.6) + oval(15.2, 8.8, 1.6) + oval(8.8, 15.2, 1.6) + oval(15.2, 15.2, 1.6),
  habit: "M4 22V11.5A8 8 0 0 1 20 11.5V22H16.4V12A4.4 4.4 0 0 0 7.6 12V22ZM9.4 22C8.8 18.5 11 17.5 12 14C14 17 15.6 19 14.6 22Z",
} satisfies Record<string, string>;
export type SignName = keyof typeof signs;

const stops: Record<StopKind, string> = {
  fight: eye(6.6, 12, 1) + eye(17.4, 12, -1),
  hard: eye(8, 16.5, 1) + eye(16, 16.5, -1) + limb([[9.5, 12], [4.6, 8], [4, 1.6]], 2.2, 0.8) + limb([[14.5, 12], [19.4, 8], [20, 1.6]], 2.2, 0.8) + limb([[5.4, 8.6], [1.6, 6.4]], 1.7, 0.7) + limb([[18.6, 8.6], [22.4, 6.4]], 1.7, 0.7) + limb([[4.6, 6], [8, 3]], 1.6, 0.6) + limb([[19.4, 6], [16, 3]], 1.6, 0.6),
  fire: flame(12.4, 16.5, 6.6, 15, 0) + limb([[3, 16.5], [12, 19], [21, 21.5]], 2.8, 2.4) + limb([[21, 16.5], [15.5, 18]], 2.8, 2.4) + limb([[8.5, 20], [3, 21.5]], 2.4, 2.4),
  trader: "M8.4 7.6C3.6 11 2.6 15 3.4 18.4C4 21 6.4 22 12 22S20 21 20.6 18.4C21.4 15 20.4 11 15.6 7.6ZM8 6.2 6.4 2.2 9.6 3.4 12 1.6 14.4 3.4 17.6 2.2 16 6.2ZM12 11A3.2 3.2 0 1 0 12 17.4 3.2 3.2 0 1 0 12 11Z",
  find: "M8 2.4C10.6 2.2 11.4 5 11 8.4C10.7 10.8 10.2 12 8.2 12.2 6 12.4 5.3 11 5 8.8 4.6 5.4 5.6 2.6 8 2.4ZM5.4 13.7 10.6 13.2C11 15.8 10 17.4 8.5 17.5 6.8 17.6 5.6 16.2 5.4 13.7ZM16.5 6.8C18.9 7.2 19.6 10 19 13.2 18.6 15.4 17.8 16.6 15.8 16.3 13.8 16 13.3 14.6 13.5 12.4 13.9 9 14.3 6.5 16.5 6.8ZM13 17.6 18.2 18.4C17.8 20.9 16.5 22.2 14.9 21.9 13.3 21.6 12.6 20 13 17.6Z",
  last: "M15.5 2A10.4 10.4 0 1 0 22 16.8 9 9 0 0 1 15.5 2Z",
};

const Svg = ({ path, className }: { path: string; className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" className={cn("size-4 shrink-0", className)}>
    <path d={path} />
  </svg>
);
export const Sign = ({ of, className }: { of: SignName; className?: string }) => <Svg path={signs[of]} className={className} />;
export const StopSign = ({ of, className }: { of: StopKind; className?: string }) => <Svg path={stops[of]} className={className} />;

/** What a move comes to, as signs with their figures. How hard it hits is told, because smoke and might change it. */
export const meansTo = (move: Move, hard: number): { sign: SignName; much?: string }[] => [
  ...(move.hits ? [{ sign: "hit" as const, much: move.hits[1] > 1 ? `${hard}×${move.hits[1]}` : String(hard) }] : []),
  ...(move.shell ? [{ sign: "shell" as const, much: String(move.shell) }] : []),
  ...(move.might ? [{ sign: "might" as const, much: String(move.might) }] : []),
  ...(move.frost ? [{ sign: "frost" as const, much: String(move.frost) }] : []),
  ...(move.chill ? [{ sign: "chill" as const, much: String(move.chill) }] : []),
  ...(move.steals ? [{ sign: "steal" as const }] : []),
  ...(move.drinks ? [{ sign: "drink" as const }] : []),
  ...(move.douses ? [{ sign: "douse" as const }] : []),
  ...(move.sleeps ? [{ sign: "sleep" as const }] : []),
];
