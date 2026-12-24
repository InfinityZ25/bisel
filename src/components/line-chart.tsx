"use client";

import { useId, useRef } from "react";

import { cn } from "../lib/cn.js";
import { useComings, useFirstSeen, useQuiet } from "../lib/comings.js";
import { keepApart, linePath, ticks } from "../lib/curve.js";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";

import { Plot, cardFaces, heightOn, inkOf, useLines, useReading, type ChartSeries, type Ink } from "./plot.js";
import { useSettings } from "./provider.js";
import { Ticker } from "./ticker.js";

export type LineChartProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** One to four. The first is the story; what it's compared with is grey; a third and fourth are the same two, dashed. */
  series: ChartSeries[];
  /** One entry per position along the bottom, evenly apart, with a value per series. null leaves a gap. */
  data: { label: string; values: (number | null)[] }[];
  height?: number;
  format?: (value: number) => string;
  /**
   * Starts the scale at zero, with a wash under a single line. Turn it off to
   * look closely at something that varies a little; the wash goes too, since an
   * area cut short says something that isn't so.
   */
  zero?: boolean;
  /** A line across to compare with: a limit, a target, where it started. */
  baseline?: { value: number; label: string };
  /** Shows the figures beside the place being read. Turn it off when the page says them somewhere else, with onRead. */
  card?: boolean;
  /** What's being read, while it is: a position, or the stretch from one to another. */
  onRead?: (reading: { at: number; from: number | null } | null) => void;
  className?: string;
};

const strokes: Record<Ink, { color: string; dash?: string }> = {
  accent: { color: "var(--bisel-chart-1)" },
  muted: { color: "var(--bisel-chart-2)" },
  estimate: { color: "var(--bisel-chart-1)", dash: "5 5" },
  echo: { color: "var(--bisel-chart-2)", dash: "2 5" },
  highlight: { color: "var(--bisel-highlight)" },
  third: { color: "var(--bisel-third)" },
};

/**
 * How something has gone. Point at it, or use the arrows, to read the figures at
 * a place; drag across it to see how much changed between two. Between points
 * the line never goes higher or lower than they do.
 */
export function LineChart({ label, series, data, height = 220, format, zero = true, baseline, card = true, onRead, className }: LineChartProps) {
  const { locale } = useSettings();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const say = format ?? ((value: number) => numberFormat(locale).format(value));
  const reader = useReading({ count: data.length, slots: false, stretches: true, onRead });
  const { reading } = reader;
  const all = [...data.flatMap((entry) => entry.values), baseline?.value ?? null].filter((value) => value !== null);
  const scale = ticks(all.length ? Math.min(...all) : 0, all.length ? Math.max(...all) : 0, 4, zero);
  const up = heightOn(scale, height);
  const down = (value: number) => height - up(value);
  const quiet = useQuiet(`${scale.join()}|${data.map((entry) => entry.values.join()).join("|")}`);
  useFirstSeen(lines);

  const washed = zero && series.length === 1;
  const drawn = series.map((each, index) => {
    const points = data.map((entry) => (entry.values[index] === null ? null : down(entry.values[index])));
    const last = points.findLastIndex((point) => point !== null);
    return { key: each.name, points, base: down(Math.max(0, scale[0])), ink: inkOf(series, index), last, share: data.length > 1 ? last / (data.length - 1) : 0.5 };
  });
  const places = keepApart(drawn.map((line) => (line.last < 0 ? height : line.points[line.last]!)), 17, height);
  useLines(root, drawn.map(({ key, points, base }) => ({ key, points, base })), quiet, { height, names: 17 });
  const shown = useComings(drawn.map((line, index) => ({ ...line, place: places[index] })), quiet);
  const named = series.length > 1;

  const gutter = named ? `min(${Math.max(...series.map((each) => each.name.length))}ch, 28%)` : undefined;

  const share = (index: number) => (data.length > 1 ? index / (data.length - 1) : 0.5);
  const from = reading?.from ?? null;
  const stretch = reading && from !== null ? [Math.min(from, reading.at), Math.max(from, reading.at)] : null;
  const changes = stretch && series.map((each, index) => {
    const [start, end] = stretch.map((at) => data[at].values[index]);
    if (start === null || end === null) return { name: each.name, ink: inkOf(series, index), by: null, share: null };
    return { name: each.name, ink: inkOf(series, index), by: end - start, share: start ? (end - start) / Math.abs(start) : null };
  });
  const percent = numberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
  const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${say(Math.abs(value))}`;
  const span = stretch && `${data[stretch[0]].label} – ${data[stretch[1]].label}`;

  return (
    <Plot
      {...{ label, series, data, scale, height, say, reader, quiet, className }}
      slots={false}
      mark="line"
      legend={named ? "narrow" : "never"}
      gutter={gutter}
      said={changes ? `${span}: ${changes.filter((change) => change.by !== null).map((change) => [named && change.name, signed(change.by!), change.share !== null && percent.format(change.share)].filter(Boolean).join(" ")).join(", ")}` : undefined}
      card={card && changes && (
        <>
          <p className="text-inverse-ink-2">{span}</p>
          {changes.map(({ name, ink, by, share }) => {
            if (by === null) return null;
            const Arrow = by === 0 ? ArrowRight : by > 0 ? ArrowUpRight : ArrowDownRight;
            return (
              <p key={name} className="flex items-center gap-2">
                {named ? <span aria-hidden className={cn("h-0.5 w-2.5 shrink-0 rounded-full", cardFaces[ink])} /> : <Arrow aria-hidden className="icon-strong -me-1 size-3.5" />}
                <span className="font-semibold tabular-nums"><Ticker>{signed(by)}</Ticker></span>
                {share !== null && <span className="text-inverse-ink-2 tabular-nums"><Ticker>{percent.format(share)}</Ticker></span>}
                {named && <span className="min-w-0 truncate text-inverse-ink-2">{name}</span>}
              </p>
            );
          })}
        </>
      )}
    >
      <div ref={root} aria-hidden className="pointer-events-none absolute inset-0">
        {stretch && <span className="absolute inset-y-0 bg-ink/5" style={{ insetInlineStart: `${share(stretch[0]) * 100}%`, insetInlineEnd: `${(1 - share(stretch[1])) * 100}%` }} />}
        {baseline && (
          <span className="bisel-scale absolute inset-x-0 bottom-0 h-0" style={{ "--y": `${-Math.round(up(baseline.value))}px` } as React.CSSProperties}>
            <span className="absolute inset-x-0 h-px bg-[repeating-linear-gradient(90deg,var(--bisel-ink-3)_0_5px,transparent_5px_9px)]" />
            {/* Over its line, and under it where there's no room over it. */}
            <span className={cn("absolute start-0 text-micro leading-none text-ink-2", down(baseline.value) < 16 ? "top-1.5" : "bottom-1")}>{baseline.label}</span>
          </span>
        )}
        {/* A little larger than the plot, so a line along its edge keeps its whole width. */}
        <div ref={lines} data-stretch={stretch ? "" : undefined} className="bisel-lines absolute -inset-1.5 p-1.5 rtl:-scale-x-100" style={stretch ? { "--from": share(stretch[0]), "--to": share(stretch[1]) } as React.CSSProperties : undefined}>
          <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block size-full overflow-visible">
            <defs><linearGradient id={`${id}wash`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--bisel-chart-1)" stopOpacity="0.18" /><stop offset="1" stopColor="var(--bisel-chart-1)" stopOpacity="0.04" /></linearGradient></defs>
            {washed && shown.map((line) => <path key={line.key} data-area={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className="bisel-line" d={linePath(line.points, 100, line.base)} fill={`url(#${id}wash)`} />)}
            {/* The first is the story, so it's drawn last, over the others. */}
            {[...shown].reverse().map((line) => (
              <path key={line.key} data-line={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className="bisel-line" d={linePath(line.points)} fill="none" stroke={strokes[line.ink].color} strokeWidth={2} strokeDasharray={strokes[line.ink].dash} strokeLinecap={strokes[line.ink].dash ? "butt" : "round"} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
        </div>
        {shown.map((line) => line.last >= 0 && (
          <span key={line.key} data-end={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className="bisel-point" style={{ insetInlineStart: `${line.share * 100}%`, "--y": `${line.points[line.last]}px`, "--ink": strokes[line.ink].color, opacity: stretch ? 0 : undefined } as React.CSSProperties} />
        ))}
        {drawn.flatMap((line) => line.points.map((point, at) => point !== null && at !== line.last && (line.points[at - 1] ?? null) === null && (line.points[at + 1] ?? null) === null && (
          <span key={`${line.key} ${at}`} data-dot={line.key} data-share={share(at)} className="bisel-point" style={{ insetInlineStart: `${share(at) * 100}%`, "--y": `${point}px`, "--ink": strokes[line.ink].color, "--size": "5px" } as React.CSSProperties} />
        )))}
        {reading && [...new Set([reading.at, from ?? reading.at])].map((at) => (
          <span key={at === reading.at ? "at" : "from"} className="contents">
            <span className="absolute inset-y-0 w-px -translate-x-1/2 bg-ink/35 rtl:translate-x-1/2" style={{ insetInlineStart: `${share(at) * 100}%` }} />
            {drawn.map((line) => line.points[at] !== null && (
              <span key={line.key} data-dot={line.key} data-share={share(at)} data-open="" className="bisel-point" style={{ insetInlineStart: `${share(at) * 100}%`, "--y": `${line.points[at]}px`, "--ink": strokes[line.ink].color } as React.CSSProperties} />
            ))}
          </span>
        ))}
        {named && shown.map((line) => line.last >= 0 && (
          <span key={line.key} data-name={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className="bisel-name absolute start-full top-0 ms-2.5 hidden truncate text-small text-ink-2 @md:block" style={{ maxWidth: gutter, "--y": `${line.place}px` } as React.CSSProperties}>{line.key}</span>
        ))}
      </div>
    </Plot>
  );
}
