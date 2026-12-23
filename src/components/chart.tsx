"use client";

import { useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { formatCompact } from "../lib/numbers.js";

import { useBisel } from "./provider.js";

export type ChartSeries = {
  name: string;
  /**
   * One series carries the story: accent. What it's compared with is muted, and
   * what hasn't happened yet is hatched, so the difference never rests on hue.
   */
  tone?: "accent" | "muted" | "estimate";
};

export type BarChartProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  series: ChartSeries[];
  /** One entry per position along the bottom, with a value per series. null leaves a gap. */
  data: { label: string; values: (number | null)[] }[];
  /** Series on top of each other, when together they make a whole. */
  stacked?: boolean;
  height?: number;
  format?: (value: number) => string;
  /** Prints the first series' values over its bars. For a dozen bars at most. */
  values?: boolean;
  className?: string;
};

const fills = {
  accent: "bg-chart-1",
  muted: "bg-chart-2",
  estimate: "bg-chart-3 bg-[repeating-linear-gradient(135deg,var(--bisel-chart-1)_0_1.5px,transparent_1.5px_5px)] shadow-[inset_0_0_0_1px_var(--bisel-chart-1)]",
};

/** Round numbers that cover the data, zero always among them. */
export function ticks(low: number, high: number, count = 4): number[] {
  const span = Math.max(high, 0) - Math.min(low, 0) || 1;
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((each) => each * power).find((each) => each >= rough)!;
  const from = Math.floor(Math.min(low, 0) / step);
  const to = Math.ceil(Math.max(high, 0) / step);
  return Array.from({ length: to - from + 1 }, (_, index) => Number(((from + index) * step).toPrecision(12)));
}

/** Amounts side by side. Pointing at a position, or moving to it with the arrows, reads every series there. */
export function BarChart({ label, series, data, stacked = false, height = 200, format, values = false, className }: BarChartProps) {
  const { locale } = useBisel();
  const [at, setAt] = useState<number | null>(null);
  const say = format ?? ((value: number) => new Intl.NumberFormat(locale).format(value));
  const sums = data.map((entry) => ({
    high: stacked ? entry.values.reduce<number>((total, value) => total + Math.max(0, value ?? 0), 0) : Math.max(0, ...entry.values.map((value) => value ?? 0)),
    low: stacked ? entry.values.reduce<number>((total, value) => total + Math.min(0, value ?? 0), 0) : Math.min(0, ...entry.values.map((value) => value ?? 0)),
  }));
  // Printed values need room past the end of the longest bar.
  const room = values ? 1.12 : 1;
  const scale = ticks(Math.min(...sums.map((sum) => sum.low)) * room, Math.max(...sums.map((sum) => sum.high)) * room);
  const [bottom, top] = [scale[0], scale[scale.length - 1]];
  const y = (value: number) => ((value - bottom) / (top - bottom)) * 100;
  const compact = Math.max(Math.abs(top), Math.abs(bottom)) >= 10_000;
  const tone = (index: number) => series[index].tone ?? (index === 0 ? "accent" : "muted");
  const crowded = data.length > 8;
  const active = at === null ? null : data[at];

  const bars = (entry: (typeof data)[number], position: number) => {
    let up = 0;
    let down = 0;
    return entry.values.map((value, index) => {
      // Nothing to draw, and no gap where it would be: an estimate stands in its actual's place.
      if (value === null) return null;
      if (value === 0) return stacked ? null : <span key={index} className="w-full max-w-6" />;
      const from = stacked ? (value > 0 ? up : down) : 0;
      if (stacked) value > 0 ? (up += value) : (down += value);
      const low = y(Math.min(from, from + value));
      const tall = y(Math.max(from, from + value)) - low;
      const end = !stacked || (value > 0 ? up === sums[position].high : down === sums[position].low);
      return (
        <span key={index} className={cn("w-full max-w-6", stacked ? "absolute inset-y-0 mx-auto" : "relative h-full")}>
          <span
            className={cn("bisel-bar absolute inset-x-0 forced-colors:border forced-colors:bg-[CanvasText]", fills[tone(index)], end && (value > 0 ? "rounded-t-[4px]" : "rounded-b-[4px]"))}
            style={{ bottom: `calc(${low}% + ${stacked && from ? 2 : 0}px)`, height: `max(2px, calc(${tall}% - ${stacked && from ? 2 : 0}px))`, "--i": position } as React.CSSProperties}
          />
          {values && index === 0 && <span className={cn("absolute inset-x-[-1rem] text-center text-micro font-medium text-ink-2 tabular-nums", value > 0 ? "pb-1" : "translate-y-full pt-1")} style={{ bottom: `${value > 0 ? low + tall : low}%` }}>{say(value)}</span>}
        </span>
      );
    });
  };

  return (
    <figure className={cn("@container min-w-0", className)}>
      {series.length > 1 && (
        <figcaption className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2">
          {series.map((each, index) => (
            <span key={each.name} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={cn("size-2.5 rounded-[3px]", fills[tone(index)])} />
              {each.name}
            </span>
          ))}
        </figcaption>
      )}
      <div
        role="img"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(event) => {
          const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (event.key === "Escape") setAt(null);
          if (!step) return;
          event.preventDefault();
          setAt((now) => (now === null ? (step > 0 ? 0 : data.length - 1) : Math.min(data.length - 1, Math.max(0, now + step))));
        }}
        onBlur={() => setAt(null)}
        onPointerLeave={() => setAt(null)}
        className="focus-ring grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 rounded-item"
      >
        <div className="relative w-max min-w-6 text-end text-micro text-ink-3 tabular-nums" style={{ height }}>
          {/* Holds the widest label's room; the rest are placed over it. */}
          <span className="invisible block">{scale.map((value) => (compact ? formatCompact(value, locale) : say(value))).reduce((a, b) => (b.length > a.length ? b : a))}</span>
          {scale.map((value) => <span key={value} className="absolute end-0 translate-y-1/2 leading-none" style={{ bottom: `${y(value)}%` }}>{compact ? formatCompact(value, locale) : say(value)}</span>)}
        </div>
        <div className="relative" style={{ height }}>
          {scale.map((value) => <span key={value} className={cn("absolute inset-x-0 h-px", value === 0 ? "bg-line-strong" : "bg-line")} style={{ bottom: `${y(value)}%` }} />)}
          <div className="bisel-bars absolute inset-0 flex" data-grow>
            {data.map((entry, index) => (
              <div key={index} onPointerEnter={() => setAt(index)} onPointerDown={() => setAt(index)} className={cn("relative h-full min-w-0 flex-1", at === index && "before:absolute before:inset-x-px before:inset-y-0 before:rounded-mark before:bg-ink/5")}>
                <div className="relative mx-auto flex h-full w-3/4 justify-center gap-0.5">{bars(entry, index)}</div>
              </div>
            ))}
          </div>
          {active && (
            <div
              className="pointer-events-none absolute bottom-full z-1 mb-1.5 w-max max-w-56 rounded-item bg-inverse px-2.5 py-1.5 text-caption text-inverse-ink shadow-float"
              style={at! < data.length / 2 ? { left: `${(at! / data.length) * 100}%` } : { right: `${((data.length - 1 - at!) / data.length) * 100}%` }}
            >
              <p className="text-inverse-ink-2">{active.label}</p>
              {active.values.map((value, index) => value !== null && (
                <p key={index} className="flex items-center gap-2">
                  <span aria-hidden className={cn("h-0.5 w-2.5 rounded-full", tone(index) === "muted" ? "bg-inverse-ink-2" : tone(index) === "estimate" ? "bg-[linear-gradient(90deg,var(--bisel-accent)_60%,transparent_60%)] bg-[length:4px_100%]" : "bg-accent")} />
                  <span className="font-semibold tabular-nums">{say(value)}</span>
                  {series.length > 1 && <span className="text-inverse-ink-2">{series[index].name}</span>}
                </p>
              ))}
            </div>
          )}
        </div>
        <span />
        <div className="flex pt-1.5 text-micro text-ink-3">
          {data.map((entry, index) => <span key={index} className={cn("min-w-0 flex-1 text-center whitespace-nowrap", crowded && index % 2 === 1 && "@max-md:invisible", at === index && "text-ink")}>{entry.label}</span>)}
        </div>
      </div>
      <div className="sr-only"><table>
        <caption>{label}</caption>
        <thead><tr><td />{series.map((each) => <th key={each.name} scope="col">{each.name}</th>)}</tr></thead>
        <tbody>{data.map((entry, index) => <tr key={index}><th scope="row">{entry.label}</th>{entry.values.map((value, column) => <td key={column}>{value === null ? "–" : say(value)}</td>)}</tr>)}</tbody>
      </table></div>
    </figure>
  );
}

export type SparklineProps = {
  /** What it shows. The figure beside it usually says the rest. */
  label: string;
  values: number[];
  width?: number;
  height?: number;
  /** A wash under the line. */
  area?: boolean;
  className?: string;
};

/** The shape of a figure's recent past, the size of a word. */
export function Sparkline({ label, values, width = 80, height = 28, area = true, className }: SparklineProps) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const inset = 4;
  const points = values.map((value, index) => [inset + (index / Math.max(1, values.length - 1)) * (width - inset * 2), height - inset - ((value - low) / (high - low || 1)) * (height - inset * 2)] as const);
  const line = points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = points[points.length - 1];
  return (
    <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cn("block overflow-visible text-chart-1", className)}>
      {area && <path d={`${line}L${last[0].toFixed(1)} ${height}L${points[0][0].toFixed(1)} ${height}Z`} fill="currentColor" opacity="0.1" />}
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill="currentColor" stroke="var(--bisel-surface)" strokeWidth="1.5" />
    </svg>
  );
}

/** A name for a chart, and the figure it comes to. */
export function ChartHeader({ title, value, note, actions }: { title: ReactNode; value?: ReactNode; note?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-small text-ink-3">{title}</p>
        {value && <p className="text-heading font-semibold text-ink">{value}</p>}
        {note && <div className="text-small text-ink-3">{note}</div>}
      </div>
      {actions}
    </div>
  );
}
