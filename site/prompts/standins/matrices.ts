/** Invented figures, a row after another. Yours go here in the same order. */
const filled = (rows: number, columns: number, value: (row: number, column: number) => number) => Float32Array.from({ length: rows * columns }, (_, at) => value(Math.floor(at / columns), at % columns));
const wave = (at: number, round: number) => 0.5 + 0.5 * Math.cos((at / round) * 2 * Math.PI);

export const DAY = 86_400_000;
export const YEAR = Date.UTC(2026, 0, 1);
export const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);
const drawn = filled(24, 365, (hour, day) => 180 + 220 * wave(day, 365) + 260 * wave(hour - 19, 24) ** 3 + (day % 7 > 4 ? 0 : 110 * wave(hour - 12, 24)));
export const electricity = () => drawn;

const fields = Array.from({ length: 64 }, (_, at) => `Meadow ${at + 1}`);
const plants = Array.from({ length: 34 }, (_, at) => `Plant ${at + 1}`);
const covered = filled(64, 34, (field, plant) => ((field * 7) % 5 === plant % 5 ? 45 : 3) + ((field * plant) % 13));
export const meadows = () => ({ fields, plants, values: covered });

/** NaN is what hasn’t been yet. */
const came = filled(18, 18, (group, week) => (group + week < 18 ? Math.exp(-week / (group < 8 ? 3 : 9)) : Number.NaN));
export const comers = () => ({ values: came, joined: Array.from({ length: 18 }, (_, group) => 40 + ((group * 17) % 50)), weeks: 18 });

const cycled = filled(1, 365, (_, day) => Math.round((900 + 3400 * (1 - wave(day, 365))) * (day % 7 > 4 ? 0.6 : 1)));
export const crossings = () => cycled;

export const ROAD = { posts: 480, minutes: 1440, start: Date.UTC(2026, 9, 7), step: 60_000 };
export const posts = Array.from({ length: ROAD.posts }, (_, post) => `km ${(post / 10).toFixed(1)}`);
export const road = () => filled(ROAD.posts, ROAD.minutes, (post, minute) => 6 + 180 * wave(minute - 1040, 1440) ** 30 * wave(post + minute * 2.5, 60) ** 4);
