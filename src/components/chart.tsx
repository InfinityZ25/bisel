"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useComings, useFirstSeen, useQuiet } from "../lib/comings.js";
import { linePath, ticks } from "../lib/curve.js";
import { numberFormat } from "../lib/intl.js";

import { Plot, heightOn, inkOf, nameOf, useLines, useReading, type ChartSeries, type Ink } from "./plot.js";
import { useSettings } from "./provider.js";
import { Ticker } from "./ticker.js";

export { ticks };
export type { ChartSeries };

export type BarChartProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  series: ChartSeries[];
  /**
   * One entry per position along the bottom, with a value per series. null
   * leaves a gap. A label is also the entry's name: when the data changes, what
   * keeps its label goes from its old value to its new one.
   */
  data: { label: string; values: (number | null)[] }[];
  /** Series on top of each other, when together they make a whole. */
  stacked?: boolean;
  height?: number;
  format?: (value: number) => string;
  /** Prints the first series' values over its bars. For a dozen bars at most. */
  values?: boolean;
  /** Which position is being read, while it is: to show it in the header, or in another chart. */
  onRead?: (index: number | null) => void;
  className?: string;
};

type Bar = { key: string; at: number; ink: Ink; x: string; foot: number; tip: number; end: "up" | "down" | null; value: number };

/**
 * Amounts side by side. Pointing at a position, or moving to it with the
 * arrows, reads every series there. Give it other data and each bar goes from
 * where it is to its new height.
 */
export function BarChart({ label, series, data, stacked = false, height = 200, format, values = false, onRead, className }: BarChartProps) {
  const { locale } = useSettings();
  const say = format ?? ((value: number) => numberFormat(locale).format(value));
  const bars = useRef<HTMLDivElement>(null);
  const reader = useReading({ count: data.length, slots: true, onRead: onRead && ((reading) => onRead(reading?.at ?? null)) });
  const sums = data.map((entry) => ({
    high: stacked ? entry.values.reduce<number>((total, value) => total + Math.max(0, value ?? 0), 0) : Math.max(0, ...entry.values.map((value) => value ?? 0)),
    low: stacked ? entry.values.reduce<number>((total, value) => total + Math.min(0, value ?? 0), 0) : Math.min(0, ...entry.values.map((value) => value ?? 0)),
  }));
  // Printed values need room past the end of the longest bar.
  const room = values ? 1.12 : 1;
  const scale = ticks(Math.min(0, ...sums.map((sum) => sum.low)) * room, Math.max(0, ...sums.map((sum) => sum.high)) * room);
  const up = (value: number) => Math.round(heightOn(scale, height)(value));
  const zero = up(0);
  const quiet = useQuiet(`${scale.join()}|${data.map((entry) => `${entry.label}:${entry.values.join()}`).join("|")}`);
  useFirstSeen(bars);

  // As many abreast as the fullest position needs, so every bar is as wide as the next.
  const abreast = stacked ? 1 : Math.max(1, ...data.map((entry) => entry.values.filter((value) => value !== null).length));
  const drawn = data.flatMap((entry, at) => {
    const name = nameOf(data, at);
    const center = ((at + 0.5) / data.length) * 100;
    const present = entry.values.map((value, index) => ({ value, index })).filter((each): each is { value: number; index: number } => each.value !== null);
    const ends = { up: 0, down: 0 };
    return present.map(({ value, index }, place): Bar => {
      const way = value < 0 ? "down" : "up";
      const from = stacked ? ends[way] : 0;
      ends[way] = from + value;
      const total = way === "up" ? sums[at].high : sums[at].low;
      const [foot, tip] = [up(from), up(from + value)];
      // Two pixels between one piece and the next, and never too thin to see.
      const gap = from ? (way === "up" ? 2 : -2) : 0;
      const least = value === 0 ? 0 : way === "up" ? 2 : -2;
      return {
        key: `${name}\n${series[index].name}`,
        at,
        ink: inkOf(series, index),
        x: `calc(${center.toFixed(3)}% + ${stacked ? -0.5 : place - present.length / 2} * (var(--wide) + 2px) + 1px)`,
        foot: foot + gap,
        tip: way === "up" ? Math.max(foot + gap + least, tip) : Math.min(foot + gap + least, tip),
        end: !stacked || Math.abs(from + value - total) < 1e-9 ? way : null,
        value,
      };
    });
  });
  const shown = useComings(drawn, quiet);
  // From one side of zero to the other, a figure would have to cross its own bar: another takes its place.
  const printed = useComings(values ? drawn.filter((bar) => bar.key.endsWith(`\n${series[0].name}`)).map((bar) => ({ ...bar, key: `${bar.key} ${bar.value < 0}` })) : [], quiet);
  const at = reader.reading?.at ?? null;

  return (
    <Plot {...{ label, series, data, scale, height, say, reader, quiet, className }} slots mark="bar">
      {at !== null && <span aria-hidden className="absolute inset-y-0 rounded-mark bg-ink/5" style={{ insetInlineStart: `calc(${(at / data.length) * 100}% + 1px)`, width: `calc(${100 / data.length}% - 2px)` }} />}
      <div ref={bars} aria-hidden data-reading={at !== null || undefined} className="bisel-bars pointer-events-none absolute inset-0 rtl:-scale-x-100" style={{ "--zero": `${zero}px`, "--wide": `max(1px, round(down, min(24px, (${(75 / data.length).toFixed(3)}% - ${(abreast - 1) * 2}px) / ${abreast}), 1px))` } as React.CSSProperties}>
        {shown.map((bar) => (
          <span
            key={bar.key}
            data-ink={bar.ink}
            data-end={bar.end ?? undefined}
            data-on={bar.at === at || undefined}
            data-enter={bar.entering || undefined}
            data-leave={bar.leaving || undefined}
            className="bisel-bar"
            style={{ "--at": bar.x, "--low": `${Math.min(bar.foot, bar.tip)}px`, "--high": `${Math.max(bar.foot, bar.tip)}px`, "--i": Math.round((bar.at / data.length) * 12) } as React.CSSProperties}
          />
        ))}
      </div>
      {printed.length > 0 && (
        <div aria-hidden className="bisel-prints">
          {printed.map((bar) => (
            <span
              key={bar.key}
              data-enter={bar.entering || undefined}
              data-leave={bar.leaving || undefined}
              className={cn("bisel-print absolute inset-x-0 bottom-0 text-center text-micro font-medium text-ink-2 tabular-nums", at !== null && bar.at !== at && "opacity-50")}
              style={{ "--x": `${((bar.at + 0.5) / data.length - 0.5) * 100}%`, "--y": `${bar.value < 0 ? -bar.tip + 18 : -bar.tip - 3}px` } as React.CSSProperties}
            >
              <Ticker>{say(bar.value)}</Ticker>
            </span>
          ))}
        </div>
      )}
    </Plot>
  );
}

export type SparklineProps = {
  /** What it shows. The figure beside it usually says the rest. */
  label: string;
  values: number[];
  /** What each value is of, shown with it when it's pointed at: "W48", "12 Dec". */
  labels?: string[];
  format?: (value: number) => string;
  width?: number;
  height?: number;
  /** A wash under the line. */
  area?: boolean;
  className?: string;
};

/**
 * The shape of a figure's recent past, the size of a word. It draws itself the
 * first time it's seen, and pointing along it reads each value.
 */
export function Sparkline({ label, values, labels, format, width = 80, height = 28, area = true, className }: SparklineProps) {
  const { locale } = useSettings();
  const root = useRef<HTMLSpanElement>(null);
  const lines = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const say = format ?? ((value: number) => numberFormat(locale).format(value));
  // Room all round for the dot and for half the line's own width.
  const inset = 4;
  const [wide, tall] = [width - inset * 2, height - inset * 2];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((value) => (high === low ? tall / 2 : tall - ((value - low) / (high - low)) * tall));
  const count = points.length;
  const quiet = useQuiet(values.join());
  useLines(root, [{ key: "line", points, base: tall + inset }], quiet, { height: tall });
  useFirstSeen(lines);
  const read = at !== null && at < count ? at : null;
  const share = (index: number) => (count > 1 ? index / (count - 1) : 0.5);
  const point = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || !count) return;
    const box = event.currentTarget.getBoundingClientRect();
    const along = (event.clientX - box.left - inset) / wide;
    setAt(Math.max(0, Math.min(count - 1, Math.round((getComputedStyle(event.currentTarget).direction === "rtl" ? 1 - along : along) * (count - 1)))));
  };
  return (
    <span ref={root} role="img" aria-label={label} onPointerMove={point} onPointerLeave={() => setAt(null)} className={cn("bisel-chart relative inline-block shrink-0 align-middle text-chart-1", className)} style={{ width, height, padding: inset }}>
      <span ref={lines} className="bisel-lines absolute inset-0 rtl:-scale-x-100" style={{ padding: inset }}>
        <svg aria-hidden viewBox={`0 0 100 ${tall}`} preserveAspectRatio="none" className="block size-full overflow-visible">
          {area && <path data-area="line" d={linePath(points, 100, tall + inset)} fill="currentColor" opacity="0.1" />}
          <path data-line="line" d={linePath(points)} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </span>
      {count > 0 && (
        <span aria-hidden className="absolute" style={{ inset }}>
          {read === null ? (
            <span data-end="line" className="bisel-point" style={{ insetInlineStart: `${share(count - 1) * 100}%`, "--y": `${points[count - 1]}px`, "--ink": "currentColor", "--size": "6px" } as React.CSSProperties} />
          ) : (
            <>
              <span data-dot="line" data-share={share(read)} data-open="" className="bisel-point" style={{ insetInlineStart: `${share(read) * 100}%`, "--y": `${points[read]}px`, "--ink": "currentColor", "--size": "9px" } as React.CSSProperties} />
              <span className="bisel-spark-value pointer-events-none absolute bottom-full mb-1.5 flex w-max gap-1.5 rounded-item bg-inverse px-2 py-1 text-caption text-inverse-ink shadow-float" style={{ insetInlineStart: `${share(read) * 100}%` }}>
                {labels?.[read] && <span className="text-inverse-ink-2">{labels[read]}</span>}
                <span className="font-semibold tabular-nums">{say(values[read])}</span>
              </span>
            </>
          )}
        </span>
      )}
    </span>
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
