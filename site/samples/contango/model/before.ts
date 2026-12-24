import { bell, chance, hash, luck } from "./chance.js";
import { midnightOf, OPENS, SECONDS } from "./day.js";
import { instruments } from "./names.js";

/*
 * Everything before anybody was here: two years of days for each of them, and
 * the last month by the minute. It's worked out backwards from what they
 * closed at the evening before, so where it ends is where the first day
 * begins. The days pull whole families the same way, as the real ones do.
 */

export type Rows = Record<"time" | "open" | "high" | "low" | "close" | "volume", Float64Array>;
export const rows = (count: number): Rows => ({ time: new Float64Array(count), open: new Float64Array(count), high: new Float64Array(count), low: new Float64Array(count), close: new Float64Array(count), volume: new Float64Array(count) });
export const MINUTES = SECONDS / 60;
/** How many days there are before the first, and how many of those by the minute. */
export const DAYS = 520;
export const CLOSE = 20;

/** What a day did to everybody, or to a family, before anyone was looking. */
const pulled = (seed: number, day: number, whom: number, much: number) => bell(luck(hash(seed, day + 9000, whom))) * much * (0.7 + chance(seed, day >> 3, 9) * 0.9);

const kept = new Map<string, { days: Rows; minutes: Rows }>();
export function beforeOf(seed: number, index: number): { days: Rows; minutes: Rows } {
  const key = `${seed}|${index}`;
  const known = kept.get(key);
  if (known) return known;
  const { price, tick, decimals, wild, market, kin, family, traded } = instruments[index];
  const random = luck(hash(seed, index, 501));
  const round = (value: number) => Number((Math.max(1, Math.round(value / tick)) * tick).toFixed(decimals));
  const closes = new Float64Array(DAYS + 1);
  closes[DAYS] = price;
  const grows = (chance(seed, index, 502) - 0.42) * 0.5;
  // Each of them has its own good and bad seasons.
  let season = 0;
  const leans = Array.from({ length: DAYS }, () => (season = season * 0.97 + bell(random) * 0.055));
  for (let day = DAYS - 1; day >= 0; day -= 1) {
    const storm = chance(seed, day * 7 + index, 503) < 0.018 ? 3.6 : 1;
    const went = grows / 252 + market * pulled(seed, day, 100, 0.0066) + kin * pulled(seed, day, family, 0.006) + wild * (bell(random) * 0.72 * storm + leans[day] * 0.7);
    closes[day] = closes[day + 1] / Math.exp(went);
  }
  const days = rows(DAYS);
  const minutes = rows(CLOSE * MINUTES);
  for (let day = 0; day < DAYS; day += 1) {
    const [from, to] = [closes[day] * Math.exp(bell(random) * wild * 0.25), closes[day + 1]];
    const lively = 0.6 + Math.abs(Math.log(to / from)) / wild + random() * 0.4;
    const at = midnightOf(day - DAYS);
    let [top, bottom, sum] = [Math.max(from, to), Math.min(from, to), 0];
    if (day >= DAYS - CLOSE) {
      // A walk that has to be home by the evening.
      const walk = new Float64Array(MINUTES + 1);
      for (let minute = 1; minute <= MINUTES; minute += 1) walk[minute] = walk[minute - 1] + bell(random) * (0.7 + 1.1 * Math.exp(-minute / 25));
      const step = (wild * 0.75 * lively) / Math.sqrt(MINUTES);
      const placeOf = (minute: number) => Math.log(from) + (Math.log(to / from) * minute) / MINUTES + (walk[minute] - (walk[MINUTES] * minute) / MINUTES) * step;
      [top, bottom] = [-Infinity, Infinity];
      for (let minute = 0; minute < MINUTES; minute += 1) {
        const row = (day - DAYS + CLOSE) * MINUTES + minute;
        const [open, close] = [Math.exp(placeOf(minute)), Math.exp(placeOf(minute + 1))];
        const wick = () => Math.abs(bell(random)) * step * 0.45;
        minutes.time[row] = at + (OPENS + minute * 60) * 1000;
        minutes.open[row] = round(open);
        minutes.close[row] = round(close);
        minutes.high[row] = Math.max(minutes.open[row], minutes.close[row], round(Math.max(open, close) * Math.exp(wick())));
        minutes.low[row] = Math.min(minutes.open[row], minutes.close[row], round(Math.min(open, close) * Math.exp(-wick())));
        const busy = 0.6 + 1.9 * Math.exp(-minute / 18) + 1.3 * Math.exp(-(MINUTES - minute) / 16);
        minutes.volume[row] = Math.round((traded / MINUTES) * busy * lively * 0.72 * (0.4 + random() * 0.9));
        top = Math.max(top, minutes.high[row]);
        bottom = Math.min(bottom, minutes.low[row]);
        sum += minutes.volume[row];
      }
    } else {
      top *= Math.exp(Math.abs(bell(random)) * wild * 0.42);
      bottom *= Math.exp(-Math.abs(bell(random)) * wild * 0.42);
      sum = Math.round(traded * lively * (0.6 + random() * 0.6));
    }
    days.time[day] = at;
    days.open[day] = round(from);
    days.close[day] = round(to);
    days.high[day] = round(top);
    days.low[day] = round(bottom);
    days.volume[day] = sum;
  }
  const made = { days, minutes };
  kept.set(key, made);
  return made;
}
