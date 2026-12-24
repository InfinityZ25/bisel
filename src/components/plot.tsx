"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import { useComings } from "../lib/comings.js";
import { keepApart, linePath, mixLines, sampleLine, samplePath } from "../lib/curve.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { shorten } from "../lib/numbers.js";
import { createSpring, prefersReducedMotion, type LiveSpring } from "../lib/spring.js";

import { useSettings } from "./provider.js";
import { Ticker } from "./ticker.js";

/*
 * What every chart here shares: its scale, its lines and labels, the card that
 * reads it out, the keys and the pointer, and the table under it all. A chart
 * adds its own marks.
 */

export type ChartSeries = {
  name: string;
  /**
   * One series carries the story: accent. What it's compared with is muted, and
   * what hasn't happened yet is an estimate, hatched or dashed. Where the others
   * are equals, highlight and third give each a colour of its own; they differ
   * in lightness too, so the difference never rests on hue.
   */
  tone?: "accent" | "muted" | "estimate" | "highlight" | "third";
};
export type ChartEntry = { label: string; values: (number | null)[] };

/** What a series is drawn in: the two colours for data, in order, then the same two broken up. The theme's other two are only used when asked for. */
export type Ink = "accent" | "muted" | "estimate" | "echo" | "highlight" | "third";
const order: Ink[] = ["accent", "muted", "estimate", "echo"];
export const inkOf = (series: ChartSeries[], index: number): Ink => series[index].tone ?? order[index] ?? "echo";

/** Which place is being read, and the stretch if one has been dragged across. */
export type Reading = { at: number; from: number | null } | null;

type ReadingOptions = {
  count: number;
  /** Bars stand in slots; points on a line sit on both ends. */
  slots: boolean;
  /** Dragging picks out a stretch. */
  stretches?: boolean;
  onRead?: (reading: Reading) => void;
};

/** Reading a chart by pointing at it, by touching it, or with the arrows. */
export function useReading({ count, slots, stretches = false, onRead }: ReadingOptions) {
  const plot = useRef<HTMLDivElement>(null);
  const [reading, setOwn] = useState<Reading>(null);
  const [keyed, setKeyed] = useState(false);
  const latest = useRef<Reading>(null);
  const tell = useRef(onRead);
  useEffect(() => {
    tell.current = onRead;
  });
  const setReading = (next: Reading, byKey = false) => {
    const now = latest.current;
    if (now?.at === next?.at && now?.from === next?.from) return;
    latest.current = next;
    setOwn(next);
    setKeyed(byKey);
    tell.current?.(next);
  };
  const fingers = useRef(new Map<number, number>());
  const pressed = useRef<{ pointer: number; at: number } | null>(null);

  // Touched, it goes on being read until something else is.
  const open = reading !== null;
  useEffect(() => {
    if (!open) return;
    const outside = (event: globalThis.PointerEvent) => !plot.current?.parentElement?.contains(event.target as Node) && setReading(null);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const place = (clientX: number) => {
    const box = plot.current!.getBoundingClientRect();
    const share = (clientX - box.left) / box.width;
    const along = getComputedStyle(plot.current!).direction === "rtl" ? 1 - share : share;
    return Math.max(0, Math.min(count - 1, slots ? Math.floor(along * count) : Math.round(along * (count - 1))));
  };
  const follow = (event: PointerEvent) => {
    const at = place(event.clientX);
    if (fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, at);
    const other = [...fingers.current].find(([pointer]) => pointer !== event.pointerId);
    const from = !stretches ? null : other ? other[1] : pressed.current && pressed.current.at !== at ? pressed.current.at : null;
    setReading({ at, from });
  };
  const letGo = (event: PointerEvent) => {
    fingers.current.delete(event.pointerId);
    if (pressed.current?.pointer === event.pointerId) pressed.current = null;
    if (latest.current?.from != null) setReading({ at: latest.current.at, from: null });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !count) return;
      if (event.pointerType === "touch") fingers.current.set(event.pointerId, place(event.clientX));
      else if (stretches) {
        pressed.current = { pointer: event.pointerId, at: place(event.clientX) };
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      follow(event);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      // A finger that's only passing over reads nothing.
      if (count && (event.pointerType !== "touch" || fingers.current.has(event.pointerId))) follow(event);
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "touch" && !pressed.current) setReading(null);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape" && latest.current) {
        event.stopPropagation();
        return setReading(null, true);
      }
      const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
      const now = latest.current?.at ?? null;
      const page = Math.max(1, Math.round(count / 10));
      const step = { ArrowRight: forward, ArrowLeft: -forward, PageUp: page, PageDown: -page }[event.key];
      const at = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : step === undefined ? null : now === null ? (step > 0 ? 0 : count - 1) : now + step;
      if (at === null || !count || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      setReading({ at: Math.max(0, Math.min(count - 1, at)), from: stretches && event.shiftKey ? (latest.current?.from ?? now) : null }, true);
    },
    onBlur: () => setReading(null),
  };
  // The data may have got shorter under it.
  const valid = reading && reading.at < count && (reading.from ?? 0) < count ? reading : null;
  return { plot, reading: valid, keyed, handlers };
}

const keyFaces: Record<"bar" | "line", Record<Ink, string>> = {
  bar: { accent: "size-2.5 rounded-[3px] bg-chart-1", muted: "size-2.5 rounded-[3px] bg-chart-2", estimate: "bisel-hatch size-2.5 rounded-[3px]", echo: "bisel-hatch size-2.5 rounded-[3px] [--hatch:var(--bisel-chart-2)]", highlight: "size-2.5 rounded-[3px] bg-highlight", third: "size-2.5 rounded-[3px] bg-third" },
  line: {
    accent: "h-0.5 w-3.5 rounded-full bg-chart-1",
    muted: "h-0.5 w-3.5 rounded-full bg-chart-2",
    estimate: "h-0.5 w-3.5 bg-[repeating-linear-gradient(90deg,var(--bisel-chart-1)_0_4px,transparent_4px_7px)]",
    echo: "h-0.5 w-3.5 bg-[repeating-linear-gradient(90deg,var(--bisel-chart-2)_0_2px,transparent_2px_5px)]",
    highlight: "h-0.5 w-3.5 rounded-full bg-highlight",
    third: "h-0.5 w-3.5 rounded-full bg-third",
  },
};
/** The same marks on the card, which is the page's opposite. */
export const cardFaces: Record<Ink, string> = {
  accent: "bg-(--mark)",
  muted: "bg-inverse-ink-2",
  estimate: "bg-[repeating-linear-gradient(90deg,var(--mark)_0_3px,transparent_3px_5px)]",
  echo: "bg-[repeating-linear-gradient(90deg,var(--bisel-inverse-ink-2)_0_2px,transparent_2px_4px)]",
  highlight: "bg-(--mark-highlight)",
  third: "bg-(--mark-third)",
};

export type PlotProps = {
  label: string;
  series: ChartSeries[];
  data: ChartEntry[];
  scale: number[];
  height: number;
  say: (value: number) => string;
  /** Slots for bars, points for lines. */
  slots: boolean;
  mark: "bar" | "line";
  reader: ReturnType<typeof useReading>;
  quiet: boolean;
  /** When the marks name themselves, the key is only for where there's no room for that. */
  legend?: "always" | "narrow" | "never";
  /** Room at the end for the names of the lines. */
  gutter?: string;
  /** In place of the usual figures on the card. With false there's no card. */
  card?: ReactNode;
  /** Said when it's read with the keys. */
  said?: string;
  className?: string;
  children: ReactNode;
};

/** How far up the plot a value is, in whole pixels, so every edge is sharp. */
export const heightOn = (scale: number[], height: number) => (value: number) => ((value - scale[0]) / (scale[scale.length - 1] - scale[0])) * height;

export function Plot({ label, series, data, scale, height, say, slots, mark, reader, quiet, legend = series.length > 1 ? "always" : "never", gutter, card, said, className, children }: PlotProps) {
  const { locale } = useSettings();
  const { plot, reading, keyed, handlers } = reader;
  const up = heightOn(scale, height);
  const compact = Math.max(Math.abs(scale[0]), Math.abs(scale[scale.length - 1])) >= 10_000;
  const figure = (value: number) => (compact ? shorten(say(value), value, locale) : say(value));
  const widest = Math.max(...scale.map((value) => figure(value).length));
  const lines = useComings(scale.map((value) => ({ key: String(value), value, text: figure(value) })), quiet);
  // A new line on the scale comes from where it would have been on the old one.
  const [before, setBefore] = useState({ now: scale, last: scale });
  if (before.now.join() !== scale.join()) setBefore({ now: scale, last: before.now });
  const was = heightOn(before.last, height);

  const count = data.length;
  // Twelve names along the bottom, or as many as there's likely to be room for.
  const longest = slots ? 0 : Math.max(0, ...data.map((entry) => entry.label.length));
  const every = Math.ceil(count / (longest > 7 ? Math.max(2, Math.floor(96 / (longest + 2))) : 12));
  const along = (index: number) => (slots ? (index + 0.5) / count : count > 1 ? index / (count - 1) : 0.5);
  // A point can be right at the end, where half its name would stick out.
  const last = (index: number) => !slots && !gutter && count > 1 && index === count - 1;
  // And one right at the start, with a name too long to lean out by half.
  const lead = (index: number) => !slots && count > 1 && index === 0 && data[0].label.length > 7;
  // Bars take their names along with them. Along a line it's the ground that changes, so the names give way to others where they stand.
  const labels = useComings(data.map((entry, index) => ({ key: slots ? nameOf(data, index) : `${nameOf(data, index)} ${along(index)}`, text: entry.label, x: last(index) || lead(index) ? 0 : along(index) - 0.5, last: last(index), lead: lead(index), index })).filter(({ index }) => index % every === 0), quiet);
  // A long name is cut to the room it has, with what the short ones beside it leave over. At either end there's only a little room to lean into, and where every other one is hidden (below) there's twice as much.
  const spacing = count > 1 ? (every / (slots ? count : count - 1)) * 100 : 100;
  const roomFor = (each: { index: number; last: boolean }) => (slots ? `max(${count > 6 ? "7ch" : "3ch"}, ${spacing}% - 0.375rem, ${spacing * 2}% - ${Math.max(0, ...[-every, every].map((by) => data[each.index + by]?.label.length ?? 0))}ch - 0.75rem)` : each.index === count - 1 && count > 1 ? `max(${spacing / 2}%, 7ch)` : each.index === 0 && count > 1 ? `max(7ch, ${spacing}% * var(--gap) - ${(data[every]?.label.length ?? 0) * 0.45}ch - 0.25rem)` : `max(${spacing}% * var(--gap) - 0.375rem, 7ch)`);
  const active = reading ? data[reading.at] : null;
  const share = reading ? along(reading.at) : 0;

  // With less motion a change still has to be seen: the new marks come in over nothing.
  const drawn = `${scale.join()}|${data.map((entry) => entry.values.join()).join("|")}`;
  const first = useRef(true);
  useEffect(() => {
    if (!first.current && prefersReducedMotion() && !keyboardInitiated()) plot.current?.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    first.current = false;
  }, [drawn]);

  const table = useMemo(() => (
    <div className="sr-only"><table>
      <caption>{label}</caption>
      <thead><tr><td />{series.map((each) => <th key={each.name} scope="col">{each.name}</th>)}</tr></thead>
      <tbody>{data.map((entry, index) => <tr key={index}><th scope="row">{entry.label}</th>{entry.values.map((value, column) => <td key={column}>{value === null ? "–" : say(value)}</td>)}</tr>)}</tbody>
    </table></div>
  ), [label, drawn, series.map((each) => each.name).join("|"), data.map((entry) => entry.label).join("|"), locale]);

  return (
    <figure className={cn("bisel-chart @container min-w-0", className)}>
      {legend !== "never" && (
        <figcaption className={cn("mb-3 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2", legend === "narrow" && "@md:hidden")}>
          {series.map((each, index) => (
            <span key={each.name} className="inline-flex min-w-0 items-center gap-1.5">
              <span aria-hidden className={cn("shrink-0", keyFaces[mark][inkOf(series, index)])} />
              <span className="truncate">{each.name}</span>
            </span>
          ))}
        </figcaption>
      )}
      <div
        role="img"
        aria-label={label}
        tabIndex={0}
        data-quiet={quiet || undefined}
        {...handlers}
        className={cn("bisel-plot focus-ring grid touch-pan-y grid-cols-(--plot) gap-x-2.5 rounded-item select-none", gutter && "@md:grid-cols-(--plot-wide)")}
        style={{ "--plot": `${Math.max(2, widest) + 0.5}ch minmax(0, 1fr)`, "--plot-wide": `${Math.max(2, widest) + 0.5}ch minmax(0, 1fr) ${gutter}` } as React.CSSProperties}
      >
        <div aria-hidden className="relative text-end text-micro text-ink-3 tabular-nums" style={{ height }}>
          <div className="bisel-figures">
            {lines.map((line) => (
              <span key={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className="bisel-scale absolute end-0 bottom-3.5 leading-none whitespace-nowrap" style={{ "--y": `${-up(line.value)}px`, "--was": `${-was(line.value)}px` } as React.CSSProperties}>
                <span className="block translate-y-1/2">{line.text}</span>
              </span>
            ))}
          </div>
        </div>
        <div ref={plot} className="relative cursor-default" style={{ height }}>
          <div aria-hidden className="absolute inset-x-0 -top-px bottom-0 overflow-clip">
            {lines.map((line) => <span key={line.key} data-enter={line.entering || undefined} data-leave={line.leaving || undefined} className={cn("bisel-scale absolute inset-x-0 bottom-0 h-px", line.value === 0 ? "bg-line-strong" : "bg-line")} style={{ "--y": `${-Math.round(up(line.value))}px`, "--was": `${-Math.round(was(line.value))}px` } as React.CSSProperties} />)}
          </div>
          {children}
          {card !== false && <ReadingCard share={share} open={Boolean(active)}>
            {active && (card ?? (
              <>
                <p className="text-inverse-ink-2">{active.label}</p>
                {active.values.map((value, index) => value !== null && (
                  <p key={series[index].name} className="flex items-center gap-2">
                    <span aria-hidden className={cn("h-0.5 w-2.5 shrink-0 rounded-full", cardFaces[inkOf(series, index)])} />
                    <span className="font-semibold tabular-nums"><Ticker>{say(value)}</Ticker></span>
                    {series.length > 1 && <span className="min-w-0 truncate text-inverse-ink-2">{series[index].name}</span>}
                  </p>
                ))}
              </>
            ))}
          </ReadingCard>}
        </div>
        {gutter && <span className="@max-md:hidden" />}
        <span />
        {/* Each name is in a box as wide as the plot, which is moved to its place. What goes past the end isn't part of the page. */}
        <div aria-hidden className={cn("-mx-4 mt-1.5 overflow-x-clip px-4 text-micro text-ink-3", gutter && "@md:-me-12 @md:pe-12")}><div className={cn("relative h-4 [--gap:1]", count > 6 && "@max-md:[--gap:2] @max-[19rem]:[--gap:4]")}>
          {labels.map((each) => (
            <span
              key={each.key}
              data-enter={each.entering || undefined}
              data-leave={each.leaving || undefined}
              className={cn("bisel-place pointer-events-none absolute inset-x-0 whitespace-nowrap", each.last ? "text-end" : each.lead ? "text-start" : "text-center", count > 6 && ((each.index / every) % 2 === 1 ? "@max-md:hidden" : (each.index / every) % 4 === 2 && "@max-[19rem]:hidden"), reading?.at === each.index && slots && "text-ink")}
              style={{ "--x": `${each.x * 100}%` } as React.CSSProperties}
            >
              <span className={cn("inline-block truncate align-top", gutter && each.index === count - 1 && "@max-md:-translate-x-1/2 @max-md:rtl:translate-x-1/2")} style={{ maxWidth: roomFor(each) }}>{each.text}</span>
            </span>
          ))}
        </div></div>
      </div>
      <p role="status" className="sr-only">{keyed && reading && active ? (said ?? `${active.label}: ${active.values.map((value, index) => (value === null ? null : series.length > 1 ? `${series[index].name} ${say(value)}` : say(value))).filter(Boolean).join(", ")}`) : ""}</p>
      {table}
    </figure>
  );
}

const SAMPLES = 280;

/** A line as it's drawn: its heights from the top, in pixels, and where its area ends. */
export type Line = { key: string; points: (number | null)[]; base?: number };

/**
 * Lines that go from what they were to what they are. It's the values that are
 * mixed, never the drawings, so on the way it's still a line through its data.
 * Everything inside `root` that names a line is kept on it: data-line and
 * data-area are paths, data-end its last point, data-name its words and
 * data-dot the point being read, at its own data-share.
 */
export function useLines(root: RefObject<Element | null>, lines: Line[], quiet: boolean, { height, names }: { height: number; names?: number }) {
  type Drawn = { samples: number[]; base: number; name: number };
  const drawn = useRef<Map<string, Drawn>>(null);
  const spring = useRef<LiveSpring | null>(null);
  const signature = JSON.stringify(lines);
  const ends = (all: { samples: number[] }[]) => all.map(({ samples }) => samples.findLast((value) => !Number.isNaN(value)) ?? height);
  const paint = (now: Map<string, Drawn>, exact: boolean) => {
    const element = root.current;
    if (!element) return;
    for (const line of lines) {
      const it = now.get(line.key)!;
      const of = (what: string) => element.querySelectorAll<HTMLElement>(`[data-${what}="${CSS.escape(line.key)}"]`);
      of("line").forEach((path) => path.setAttribute("d", exact ? linePath(line.points) : samplePath(it.samples)));
      of("area").forEach((path) => path.setAttribute("d", exact ? linePath(line.points, 100, line.base) : samplePath(it.samples, 100, it.base)));
      const [end] = ends([it]);
      of("end").forEach((dot) => dot.style.setProperty("--y", `${end.toFixed(2)}px`));
      of("name").forEach((name) => name.style.setProperty("--y", `${it.name.toFixed(2)}px`));
      of("dot").forEach((dot) => {
        const height = it.samples[Math.round(Number(dot.dataset.share) * (SAMPLES - 1))];
        if (!exact && !Number.isNaN(height)) dot.style.setProperty("--y", `${height.toFixed(2)}px`);
      });
    }
  };
  useIsomorphicLayoutEffect(() => () => spring.current?.stop(), []);
  useIsomorphicLayoutEffect(() => {
    const to = new Map<string, Drawn>();
    const sampled = lines.map((line) => ({ samples: sampleLine(line.points, SAMPLES) }));
    const places = keepApart(ends(sampled), names ?? 0, height);
    lines.forEach((line, index) => to.set(line.key, { samples: sampled[index].samples, base: line.base ?? height, name: places[index] }));
    const from = drawn.current;
    spring.current?.stop();
    if (!from || quiet || prefersReducedMotion()) {
      drawn.current = to;
      if (from) paint(to, true);
      return;
    }
    const mix = (share: number) => {
      const now = new Map<string, Drawn>();
      for (const [key, end] of to) {
        const start = from.get(key) ?? end;
        now.set(key, { samples: mixLines(start.samples, end.samples, share), base: start.base + (end.base - start.base) * share, name: start.name + (end.name - start.name) * share });
      }
      drawn.current = now;
      paint(now, share === 1);
    };
    mix(0);
    // The same curve and time as --bisel-ease-spring over --bisel-duration-spring, which the scale behind it moves on.
    spring.current = createSpring(0, mix, 0.0008);
    spring.current.to(1, { response: 0.302 });
  }, [signature, height]);
}

/** A name for a position that stays its own when others come and go. Two with one label are told apart by their turn. */
export function nameOf(data: ChartEntry[], index: number) {
  let turn = 0;
  for (let at = 0; at < index; at += 1) if (data[at].label === data[index].label) turn += 1;
  return turn ? `${data[index].label} ${turn}` : data[index].label;
}

/** Is there room for something this tall over an element, before whatever clips it? */
function roomAbove(element: HTMLElement) {
  const top = element.getBoundingClientRect().top;
  for (let at = element.parentElement; at; at = at.parentElement) if (getComputedStyle(at).overflowY !== "visible") return top - Math.max(0, at.getBoundingClientRect().top);
  return top;
}

/**
 * The figures at the place being read. It arrives where it's needed, follows on
 * a spring, and stays inside the plot. With no room over the plot it stands in
 * it, on the side that's free.
 */
function ReadingCard({ share, open, children }: { share: number; open: boolean; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<ReactNode>(children);
  if (open && shown !== children) setShown(children);
  const spring = useRef<LiveSpring | null>(null);
  const state = useRef({ share, inside: false, was: false });
  const place = (jump: boolean) => {
    const element = card.current;
    const plot = element?.offsetParent as HTMLElement | null;
    if (!element || !plot) return;
    const [wide, own] = [plot.clientWidth, element.offsetWidth];
    const at = state.current.share * wide;
    const wanted = !state.current.inside ? at - own / 2 : at + 14 + own < wide ? at + 14 : at - 14 - own;
    const x = Math.max(0, Math.min(wide - own, wanted));
    if (jump || keyboardInitiated()) spring.current?.jump(x);
    else spring.current?.to(x, { response: 0.28 });
  };
  useIsomorphicLayoutEffect(() => {
    const element = card.current!;
    spring.current = createSpring(0, (x) => element.style.setProperty("--x", `${x.toFixed(1)}px`), 0.2);
    const observer = new ResizeObserver(() => place(!state.current.was));
    observer.observe(element);
    return () => {
      observer.disconnect();
      spring.current?.stop();
    };
  }, []);
  useIsomorphicLayoutEffect(() => {
    const element = card.current!;
    if (open && !state.current.was) {
      state.current.inside = roomAbove(element.offsetParent as HTMLElement) < element.offsetHeight + 8;
      element.toggleAttribute("data-inside", state.current.inside);
    }
    element.toggleAttribute("data-instant", keyboardInitiated());
    if (open) {
      state.current.share = share;
      place(!state.current.was);
    }
    state.current.was = open;
  }, [open, share, shown]);
  return (
    <div ref={card} aria-hidden data-open={open || undefined} className="bisel-reading pointer-events-none absolute start-0 bottom-full z-2 mb-1.5 w-max max-w-[min(15rem,100%)] rounded-item bg-inverse px-2.5 py-1.5 text-caption text-inverse-ink shadow-float data-inside:top-0 data-inside:bottom-auto data-inside:mb-0">
      {shown}
    </div>
  );
}
