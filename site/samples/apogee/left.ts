import { START } from "./ground.js";
import type { Given } from "./mission.js";
import { rockets, type RocketId } from "./rockets.js";

/* A day that's been left half way. The same orders on the same beats are the same day, so that's all it takes to have it back. */

export type Left = { rocket: RocketId; cargo: number; seed: number; gentle: boolean; beats: number; orders: Given[]; /** Where it had got to, by its own clock. */ time: number };

const KEY = "bisel-apogee-day";
/** As it's written here. What was written otherwise wouldn't come out the same. */
const VERSION = 1;
/** All the ground there can be, and once round the world. */
const MOST = 60_000;
const known = ["start", "hold", "resume", "recycle", "scrub", "poll", "commit", "part", "end", "overrule", "pressure", "power", "throttle", "mend"];
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function readLeft(text: string | null): Left | null {
  try {
    const { version, ...left } = JSON.parse(text ?? "") as Left & { version: number };
    const right =
      version === VERSION && rockets.some(({ id }) => id === left.rocket) && [left.cargo, left.seed, left.beats, left.time].every(isNumber) && left.beats > 0 && left.beats < MOST && left.time >= -START &&
      Array.isArray(left.orders) && left.orders.every((each) => Array.isArray(each) && isNumber(each[0]) && known.includes(each[1]?.do));
    return right ? { ...left, gentle: Boolean(left.gentle) } : null;
  } catch {
    return null;
  }
}
export function getLeft(): Left | null {
  try {
    return readLeft(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}
export function keepLeft(left: Left | null) {
  try {
    if (left) localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...left }));
    else localStorage.removeItem(KEY);
  } catch {
    // Nowhere to keep it. It's there for as long as the page is.
  }
}
