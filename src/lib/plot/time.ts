import { weekStart } from "../dates.js";
import { dateFormat, numberFormat } from "../intl.js";

/*
 * Time as a person divides it. An instant is in milliseconds, as Date.now()
 * gives it. What a clock on the wall says at that instant depends on where the
 * wall is, so ticks are worked out on the wall and taken back to instants.
 */

export type Unit = "ms" | "second" | "minute" | "hour" | "day" | "week" | "month" | "year";
type Step = { unit: Unit; count: number; size: number };

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const sizes: Record<Unit, number> = { ms: 1, second: SECOND, minute: MINUTE, hour: HOUR, day: DAY, week: 7 * DAY, month: 30.4375 * DAY, year: 365.25 * DAY };
const counts: Record<Unit, number[]> = {
  ms: [1, 2, 5, 10, 20, 50, 100, 200, 500],
  second: [1, 2, 5, 10, 15, 30],
  minute: [1, 2, 5, 10, 15, 30],
  hour: [1, 2, 3, 6, 12],
  day: [1, 2],
  week: [1],
  // Months, quarters and halves.
  month: [1, 3, 6],
  year: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000],
};
const steps: Step[] = (Object.keys(counts) as Unit[]).flatMap((unit) => counts[unit].map((count) => ({ unit, count, size: count * sizes[unit] })));

/** What the clock on the wall is ahead of UTC, in milliseconds. Kept by the quarter of an hour: nowhere does it change in between. */
function offsets(zone: string) {
  const known = new Map<number, number>();
  const parts = dateFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  return (at: number) => {
    const quarter = Math.floor(at / (15 * MINUTE));
    let ahead = known.get(quarter);
    if (ahead === undefined) {
      const said: Record<string, number> = {};
      const instant = quarter * 15 * MINUTE;
      for (const { type, value } of parts.formatToParts(instant)) said[type] = Number(value);
      ahead = Date.UTC(said.year, said.month - 1, said.day, said.hour, said.minute, said.second) - instant;
      if (known.size > 5000) known.clear();
      known.set(quarter, ahead);
    }
    return ahead;
  };
}

export type TimeTicks = {
  /** Where each is, and its words: "14:00", "12", "Mar". */
  ticks: { at: number; text: string }[];
  /** The bigger unit they're in, where it changes. The first has begun already, and says it in full. */
  spans: { at: number; text: string; full: string }[];
};

export type Clock = {
  /** As many as fit a width with words this wide a letter, all in pixels. None touches the next. */
  ticks: (from: number, to: number, width: number, letter?: number) => TimeTicks;
  /** When the next of a unit begins after a moment: the next quarter of an hour, the next day on the wall. For a scale that goes by something other than time, such as one by bars. */
  next: (at: number, unit: Unit, count?: number) => number;
  /** A moment as a tick of that unit says it: "14:30", "12", "Mar", "2026". */
  word: (at: number, unit: Unit) => string;
  /** One moment in words. `step` is how far apart the data is: by the day, it doesn't say the hour. */
  moment: (at: number, step?: number) => string;
  /** A stretch in words, what both ends have in common said once: "3 – 10 March 2026". */
  stretch: (from: number, to: number) => string;
  /** How long something took: "2 days 4 hours". */
  length: (milliseconds: number) => string;
};

/** The spaces are ours, and plain: a server and a browser don't agree on them, and then React draws the page again. */
const spaced = (text: string) => text.replace(/\s*–\s*/g, " – ").replace(/[\u00a0\u2009\u202f]/g, " ");

const clocks = new Map<string, Clock>();
/** Time in a language and a place, "UTC" or like "Europe/Madrid". Kept: ask for it as often as you like. */
export function clockOf(locale: string, zone = "UTC"): Clock {
  const key = `${locale} ${zone}`;
  let clock = clocks.get(key);
  if (!clock) clocks.set(key, (clock = makeClock(locale, zone)));
  return clock;
}

function makeClock(locale: string, zone: string): Clock {
  const ahead = zone === "UTC" ? () => 0 : offsets(zone);
  const onWall = (at: number) => at + ahead(at);
  /** Twice, for when the clocks change in between. An hour that's skipped is the one after it. */
  const instant = (wall: number) => {
    const guess = wall - ahead(wall);
    return wall - ahead(guess);
  };
  const say = (options: Intl.DateTimeFormatOptions) => dateFormat(locale, { ...options, timeZone: zone });
  const twelve = Boolean(say({ hour: "numeric" }).resolvedOptions().hour12);
  const clockTime: Intl.DateTimeFormatOptions = { hour: twelve ? "numeric" : "2-digit", minute: "2-digit" };

  const small: Record<Unit, Intl.DateTimeFormatOptions> = {
    ms: { second: "numeric", fractionalSecondDigits: 3 },
    second: { ...clockTime, second: "2-digit" },
    minute: clockTime,
    hour: twelve ? { hour: "numeric" } : clockTime,
    day: { day: "numeric" },
    week: { day: "numeric" },
    month: { month: "short" },
    year: { year: "numeric" },
  };
  const day = { weekday: "short", day: "numeric", month: "short" } as const;
  /** The unit above: what it is, how it's said where it begins, and in full at the edge. */
  const above: Record<Unit, [unit: Unit, text: Intl.DateTimeFormatOptions, full: Intl.DateTimeFormatOptions] | null> = {
    ms: ["minute", clockTime, { ...day, ...clockTime }],
    second: ["day", day, { ...day, year: "numeric" }],
    minute: ["day", day, { ...day, year: "numeric" }],
    hour: ["day", day, { ...day, year: "numeric" }],
    day: ["month", { month: "long" }, { month: "long", year: "numeric" }],
    week: ["month", { month: "long" }, { month: "long", year: "numeric" }],
    month: ["year", { year: "numeric" }, { year: "numeric" }],
    year: null,
  };

  const monday = (weekStart(locale) + 3) % 7;
  /** The last of these on the wall at or before a moment, and the one after. */
  const floor = (wall: number, { unit, count, size }: Step): number => {
    if (unit === "month" || unit === "year") {
      const date = new Date(wall);
      const [year, month] = [date.getUTCFullYear(), date.getUTCMonth()];
      return unit === "year" ? Date.UTC(Math.floor(year / count) * count, 0) : Date.UTC(year, Math.floor(month / count) * count);
    }
    if (unit === "week") return Math.floor((wall - monday * DAY) / size) * size + monday * DAY;
    if (unit === "day" && count > 1) {
      const date = new Date(wall);
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), Math.floor((date.getUTCDate() - 1) / count) * count + 1);
    }
    return Math.floor(wall / size) * size;
  };
  const after = (wall: number, step: Step): number => {
    const { unit, count, size } = step;
    if (unit === "month" || unit === "year") {
      const date = new Date(wall);
      return Date.UTC(date.getUTCFullYear() + (unit === "year" ? count : 0), date.getUTCMonth() + (unit === "month" ? count : 0));
    }
    // Days counted by twos begin again each month, and the 31st would touch the 1st.
    if (unit === "day" && count > 1) {
      const next = new Date(wall + size);
      const [year, month] = [next.getUTCFullYear(), next.getUTCMonth()];
      return month !== new Date(wall).getUTCMonth() || new Date(wall + size + DAY).getUTCMonth() !== month ? Date.UTC(year, month + (month === new Date(wall).getUTCMonth() ? 1 : 0)) : next.getTime();
    }
    return wall + size;
  };
  const through = (from: number, to: number, step: Step, early: boolean) => {
    const out: number[] = [];
    let last = Number.NEGATIVE_INFINITY;
    for (let wall = floor(onWall(from), step), left = 400; left > 0; wall = after(wall, step), left -= 1) {
      const at = instant(wall);
      if (at > to) break;
      // The clocks going back make an hour twice. It's only said once.
      if (at <= last || (at < from && !early)) continue;
      out.push((last = at));
    }
    return out;
  };

  /** The longest words of each kind, in letters. */
  const longest = new Map<Unit, number>();
  const wordsOf = (unit: Unit) => {
    if (!longest.has(unit)) longest.set(unit, Math.max(...Array.from({ length: 12 }, (_, month) => say(small[unit]).format(Date.UTC(2026, month, 28, 22, 58, 58, 888)).length)));
    return longest.get(unit)!;
  };
  /** What's been said is kept: while a chart moves, the same few words are asked for sixty times a second. */
  const said = new Map<string, string>();
  const words = (options: Intl.DateTimeFormatOptions, name: string, at: number) => {
    const key = `${name}${at}`;
    let text = said.get(key);
    if (text === undefined) {
      if (said.size > 2000) said.clear();
      said.set(key, (text = spaced(say(options).format(at))));
    }
    return text;
  };

  const count = (value: number, unit: string, digits = 0) => numberFormat(locale, { style: "unit", unit, unitDisplay: "long", maximumFractionDigits: digits }).format(value);

  return {
    ticks(from, to, width, letter = 6.4) {
      const per = width / (to - from);
      if (!(per > 0) || !Number.isFinite(per)) return { ticks: [], spans: [] };
      const step = steps.find((each) => each.size * per >= wordsOf(each.unit) * letter + 22) ?? steps[steps.length - 1];
      const bigger = above[step.unit];
      return {
        ticks: through(from, to, step, false).map((at) => ({ at, text: words(small[step.unit], step.unit, at) })),
        spans: bigger ? through(from, to, { unit: bigger[0], count: 1, size: sizes[bigger[0]] }, true).map((at) => ({ at, text: words(bigger[1], `in ${step.unit}`, at), full: words(bigger[2], `all ${step.unit}`, at) })) : [],
      };
    },
    next(at, unit, count = 1) {
      const step = { unit, count, size: count * sizes[unit] };
      let wall = after(floor(onWall(at), step), step);
      // The hour the clocks repeat, and the one they skip.
      while (instant(wall) <= at) wall = after(wall, step);
      return instant(wall);
    },
    word: (at, unit) => words(small[unit], unit, at),
    moment(at, step = MINUTE) {
      const date = { ...day, year: "numeric" } as const;
      return words(step >= 27 * DAY ? { month: "long", year: "numeric" } : step >= DAY ? date : { ...date, ...clockTime, ...(step < MINUTE && { second: "2-digit" }), ...(step < SECOND && { fractionalSecondDigits: 3 }) }, `at ${step < SECOND ? 0 : step < MINUTE ? 1 : step < DAY ? 2 : step < 27 * DAY ? 3 : 4} `, at);
    },
    stretch(from, to) {
      const long = to - from;
      const date = { day: "numeric", month: "short", year: "numeric" } as const;
      const options: Intl.DateTimeFormatOptions = long >= 2 * sizes.year ? { month: "short", year: "numeric" } : long >= 2 * DAY ? date : { ...date, ...clockTime, ...(long < 2 * MINUTE && { second: "2-digit" }) };
      return spaced(say(options).formatRange(from, to));
    },
    length(milliseconds) {
      const long = Math.abs(milliseconds);
      if (long >= 2 * sizes.year) return count(long / sizes.year, "year", 1);
      if (long < SECOND) return count(long, "millisecond");
      const units = [["day", DAY], ["hour", HOUR], ["minute", MINUTE], ["second", SECOND]] as const;
      const first = units.findIndex(([, size]) => long >= size);
      const [unit, size] = units[first];
      // The second one is rounded, and may come to a whole one of the first.
      const next = units[first + 1];
      let whole = Math.floor(long / size);
      let rest = next ? Math.round((long - whole * size) / next[1]) : 0;
      if (next && rest * next[1] >= size) [whole, rest] = [whole + 1, 0];
      // Of many days, nobody asks for the hours.
      return [count(whole, unit), rest > 0 && whole < 14 && count(rest, next[0])].filter(Boolean).join(" ");
    },
  };
}
