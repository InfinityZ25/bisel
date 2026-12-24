import { KINDS } from "../ink.js";

import type { Bars } from "./bars.js";

/*
 * What the indicators are called, what can be set about each and how it's
 * drawn. How it's worked out is in indicators.ts, which a chart only fetches
 * once it has one.
 */

/** Which of a bar's prices an average goes by. */
export type Source = "close" | "open" | "high" | "low" | "hl2" | "hlc3" | "ohlc4";

type Shared = {
  /** To know it by, if it's one of several of the same kind. */
  id?: string;
  /** Which of the eight kinds of colour, from 0. The first that's free, if it isn't said. */
  color?: number;
  /** Still there, and not drawn. */
  hidden?: boolean;
  /** How tall its own part of the chart is, in pixels. */
  height?: number;
};
export type BuiltIn = Shared &
  (
    | { kind: "sma" | "ema" | "wma"; length?: number; source?: Source }
    | { kind: "bollinger"; length?: number; width?: number; source?: Source }
    | { kind: "vwap"; /** What it begins again with. When a bar is that long itself, it's the next that's longer. */ anchor?: "day" | "week" | "month"; /** How far off it the two beside it are. 0 is without them. */ width?: number }
    | { kind: "ichimoku"; fast?: number; slow?: number; long?: number; shift?: number }
    | { kind: "supertrend"; length?: number; width?: number }
    | { kind: "profile"; rows?: number }
    | { kind: "volume"; length?: number }
    | { kind: "rsi"; length?: number; above?: number; below?: number }
    | { kind: "macd"; fast?: number; slow?: number; signal?: number }
    | { kind: "stochastic"; length?: number; smooth?: number; signal?: number; above?: number; below?: number }
    | { kind: "atr"; length?: number }
    | { kind: "obv" }
  );
export type IndicatorKind = BuiltIn["kind"];

/** One of your own as a single line: what it is at a bar, given the bars, which one, and what it was at the one before. */
export type Reckon = (bars: Bars, index: number, before: number) => number;
/** One of your own with everything the others have. */
export type IndicatorOf = {
  name: string;
  /** Over the prices, on their scale. Otherwise it has a part of its own below. */
  over?: boolean;
  plots: Plot[];
  /** Rows it keeps for itself beside those it draws: what it has to remember from one bar to the next. */
  keeps?: number;
  /** Heights with a faint line: 30 and 70. */
  levels?: number[];
  /** Where its scale begins and ends, if that's always the same. */
  range?: [low: number, high: number];
  /** Fills in every row from one bar to another, not included. It's called for the last bar alone whenever that changes, so go by what's in the rows and keep nothing elsewhere. */
  work: (bars: Bars, rows: Float64Array[], from: number, to: number) => void;
};
export type Own = Shared & { kind: Reckon | IndicatorOf; name?: string; over?: boolean };
export type Indicator = BuiltIn | Own;

export type Plot = {
  /** What it's called beside its value, when there's more than one. */
  name?: string;
  draw?: "line" | "columns" | "none";
  /** A token instead of the indicator's own colour. */
  token?: string;
  /** Thinner and fainter: it goes with another. */
  faint?: boolean;
  dash?: number[];
  /** Drawn so many bars later, or earlier. */
  shift?: number;
  /** Fills what's between it and the plot with this number: "way" by which of the two is above, "soft" in the indicator's colour. */
  to?: number;
  fill?: "way" | "soft";
};

export type Setting = { key: string; value: number | string; min?: number; max?: number; step?: number; choices?: readonly string[] };
export type Kind = {
  name: string;
  over: boolean;
  settings: Setting[];
  plots: (set: Settings) => Plot[];
  keeps: number;
  levels?: (set: Settings) => number[];
  range?: [number, number];
  /** Which settings are said after its name. */
  said?: string[];
};
export type Settings = Record<string, number | string>;

const whole = (key: string, value: number, max = 500, min = 1): Setting => ({ key, value, min, max, step: 1 });
const width = (value: number): Setting => ({ key: "width", value, min: 0.1, max: 10, step: 0.1 });
const source: Setting = { key: "source", value: "close", choices: ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"] };
const line: Plot[] = [{}];
const levels = (set: Settings) => [Number(set.below), Number(set.above)];

export const kinds: Record<IndicatorKind, Kind> = {
  sma: { name: "SMA", over: true, settings: [whole("length", 20), source], plots: () => line, keeps: 1, said: ["length"] },
  ema: { name: "EMA", over: true, settings: [whole("length", 20), source], plots: () => line, keeps: 0, said: ["length"] },
  wma: { name: "WMA", over: true, settings: [whole("length", 20), source], plots: () => line, keeps: 2, said: ["length"] },
  bollinger: { name: "Bollinger", over: true, settings: [whole("length", 20, 500, 2), width(2), source], plots: () => [{}, { name: "upper", faint: true, to: 2, fill: "soft" }, { name: "lower", faint: true }], keeps: 2, said: ["length", "width"] },
  vwap: { name: "VWAP", over: true, settings: [{ key: "anchor", value: "day", choices: ["day", "week", "month"] }, { ...width(1), min: 0 }], plots: (set) => (Number(set.width) > 0 ? [{}, { name: "upper", faint: true, to: 2, fill: "soft" }, { name: "lower", faint: true }] : line), keeps: 2 },
  ichimoku: {
    name: "Ichimoku",
    over: true,
    settings: [whole("fast", 9), whole("slow", 26), whole("long", 52), whole("shift", 26, 200, 0)],
    plots: ({ shift }) => [{ name: "conversion" }, { name: "base", token: "ink-2" }, { name: "leadA", token: "up", faint: true, shift: Number(shift), to: 3, fill: "way" }, { name: "leadB", token: "down", faint: true, shift: Number(shift) }, { name: "lagging", token: "chart-2", faint: true, shift: -Number(shift) }],
    keeps: 6,
    said: ["fast", "slow", "long"],
  },
  supertrend: { name: "Supertrend", over: true, settings: [whole("length", 10), width(3)], plots: () => [{ name: "rising", token: "up" }, { name: "falling", token: "down" }], keeps: 4, said: ["length", "width"] },
  profile: { name: "Volume profile", over: true, settings: [whole("rows", 48, 120, 8)], plots: () => [], keeps: 0 },
  volume: { name: "Volume", over: false, settings: [whole("length", 20)], plots: () => [{ draw: "columns" }, { name: "average", token: "ink-2" }], keeps: 1 },
  rsi: { name: "RSI", over: false, settings: [whole("length", 14), whole("above", 70, 100, 50), whole("below", 30, 50, 0)], plots: () => line, keeps: 2, levels, range: [0, 100], said: ["length"] },
  macd: { name: "MACD", over: false, settings: [whole("fast", 12), whole("slow", 26), whole("signal", 9)], plots: () => [{ name: "apart", draw: "columns" }, { name: "macd" }, { name: "signal", token: "ink-2", faint: true }], keeps: 2, levels: () => [0], said: ["fast", "slow", "signal"] },
  stochastic: { name: "Stochastic", over: false, settings: [whole("length", 14), whole("smooth", 3), whole("signal", 3), whole("above", 80, 100, 50), whole("below", 20, 50, 0)], plots: () => [{ name: "%K" }, { name: "%D", token: "ink-2", faint: true }], keeps: 3, levels, range: [0, 100], said: ["length", "smooth", "signal"] },
  atr: { name: "ATR", over: false, settings: [whole("length", 14)], plots: () => line, keeps: 0, said: ["length"] },
  obv: { name: "OBV", over: false, settings: [], plots: () => line, keeps: 0 },
};

/** Everything that can be set about one, with what isn't said filled in. */
export const settingsOf = (kind: Kind, given: Indicator): Settings => Object.fromEntries(kind.settings.map(({ key, value }) => [key, (given as unknown as Settings)[key] ?? value]));

export type Known = { name: string; over: boolean; plots: Plot[]; keeps: number; levels: number[]; range?: [number, number]; settings: Settings; fields: Setting[]; own: Reckon | IndicatorOf | null; kind: IndicatorKind | null };
/** What a chart has to know of an indicator, its own or yours. `called` may have another word for it, in another language. */
export function knownOf(given: Indicator, called?: (kind: string) => string | undefined): Known {
  if (typeof given.kind === "string") {
    const kind = kinds[given.kind];
    const settings = settingsOf(kind, given);
    return { name: [called?.(given.kind) ?? kind.name, ...(kind.said ?? []).map((key) => settings[key])].join(" "), over: kind.over, plots: kind.plots(settings), keeps: kind.keeps, levels: kind.levels?.(settings) ?? [], range: kind.range, settings, fields: kind.settings, own: null, kind: given.kind };
  }
  const { kind, name, over } = given as Own;
  const shared = { settings: {}, fields: [], own: kind, kind: null };
  if (typeof kind === "function") return { name: name ?? kind.name, over: over ?? false, plots: line, keeps: 0, levels: [], ...shared };
  return { name: name ?? kind.name, over: over ?? kind.over ?? false, plots: kind.plots, keeps: kind.keeps ?? 0, levels: kind.levels ?? [], range: kind.range, ...shared };
}

/** What one is known by: its own name, or its kind and which of that kind it is. */
export function keysOf(indicators: readonly Indicator[]): string[] {
  const taken = new Set(indicators.map((each) => each.id));
  return indicators.map((each) => {
    if (each.id) return each.id;
    const kind = typeof each.kind === "string" ? each.kind : "own";
    let which = 1;
    while (taken.has(`${kind}~${which}`)) which += 1;
    taken.add(`${kind}~${which}`);
    return `${kind}~${which}`;
  });
}
/** The colour of each. The first of the eight is the price's own, and the rest go to whoever comes first and keeps them. */
export function colorsOf(indicators: readonly Indicator[]): number[] {
  const taken = new Set(indicators.map((each) => each.color).filter((color) => color !== undefined));
  let next = 1;
  return indicators.map(({ color }) => {
    if (color !== undefined) return color;
    while (taken.has(next) && next < KINDS) next += 1;
    taken.add(next);
    return next < KINDS ? next : 1 + ((next += 1) % (KINDS - 1));
  });
}

const DAY = 86_400_000;
/** What an average that begins again each day, week or month begins at, as `beginnings` counts them. With bars as long as that it would begin at every one and say nothing, so then it's the next that's longer. */
export const anchorOf = (anchor: string, step: number) => Math.max({ day: 1, week: 2, month: 3 }[anchor] ?? 1, step > 27 * DAY ? 4 : step > 6 * DAY ? 3 : step > 0.9 * DAY ? 2 : 1);
