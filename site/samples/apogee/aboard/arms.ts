/* What the blaster can do. The first comes with it. The others are made in the drawers, out of the stones you've picked up. */

export const arms = ["dart", "fan", "bounce", "frost", "seek"] as const;
export type Arm = (typeof arms)[number];
type Kind = {
  name: string;
  does: string;
  /** How many stones it takes. */
  stones: number;
  /** Seconds from one shot to the next, metres a second, and seconds until it's gone. */
  every: number;
  fast: number;
  lasts: number;
  /** What each does to whoever it hits, and how many go at once. */
  hard: number;
  many: number;
};
export const armOf: Record<Arm, Kind> = {
  dart: { name: "Darts", does: "Quick, and straight ahead.", stones: 0, every: 0.19, fast: 25, lasts: 0.75, hard: 1, many: 1 },
  fan: { name: "Fan", does: "Three at once, side by side.", stones: 3, every: 0.27, fast: 22, lasts: 0.55, hard: 0.75, many: 3 },
  bounce: { name: "Bounce", does: "They bounce off the ground, and go on.", stones: 5, every: 0.22, fast: 19, lasts: 1.7, hard: 1.1, many: 1 },
  frost: { name: "Frost", does: "Whoever’s hit is cold for a while, and slow.", stones: 7, every: 0.2, fast: 22, lasts: 0.8, hard: 0.9, many: 1 },
  seek: { name: "Seeker", does: "They find their own way.", stones: 9, every: 0.25, fast: 16, lasts: 1.6, hard: 1, many: 1 },
};
