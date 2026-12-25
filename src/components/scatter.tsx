"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { allOfThem, beneath, beyond, cloudKeys, dragSome, explains, likeOthers, noneThere, shareOfEach, someOf, theOthers, theseOnes, toolBox, toolLasso, toolMove, toolUse } from "../lib/say.js";
import { Hand, Lasso, SquareDashed } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { formatCompact } from "../lib/numbers.js";
import { createCloud, drawnOf, marginsOf, type CloudAxis, type CloudFacts, type CloudOf, type CloudTool, type CloudWorks, EDGE, type Outside } from "../lib/plot/dense/cloud.js";
import { altogether, inCommon, type Common, type Trait } from "../lib/plot/dense/common.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { alongOf } from "../lib/plot/dense/crowd.js";
import { askDraw } from "../lib/plot/frame.js";
import { alongHtml, Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { alongLabels } from "../lib/plot/dense/stand.js";
import { useCrossfilter } from "../lib/plot/dense/use.js";
import { valueLabels } from "../lib/plot/axis.js";
import { kindColor, kindToken } from "../lib/plot/ink.js";
import { linear, log as logScale } from "../lib/plot/scale.js";
import { PlotTable } from "../lib/plot/table.js";
import { createView, type View } from "../lib/plot/view.js";

import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type ScatterAxis = {
  /** What it's of, and in what: "Living space, m²". */
  name?: string;
  /** A value in words. For the scale it's given how many decimals tell one line from the next. */
  format?: (value: number, decimals?: number) => string;
  /** Makes twice as much always as far, for what grows by factors. What's zero or less has no place on it. */
  log?: boolean;
  /** Where it begins and ends at first. Those further out are counted at that side, and pressing that shows them. By default a little outside the outermost points. */
  from?: number;
  to?: number;
};
/** Something known of each point that isn't drawn: a figure, or with `names` which of them it is. */
export type ScatterTrait = { name: string; values: ArrayLike<number>; names?: string[]; format?: (value: number) => string };

export type ScatterProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** Where each point is along the bottom and how high, plain or typed, up to a few hundred thousand. NaN is left out. With `from`, the names of two columns. */
  x: ArrayLike<number> | string;
  y: ArrayLike<number> | string;
  /** Things that several charts filter, from useCrossfilter. What's picked here is then a filter for the others. */
  from?: Crossfilter | null;
  xAxis?: { name?: string; format?: (value: number, decimals?: number) => string; log?: boolean; from?: number; to?: number };
  yAxis?: { name?: string; format?: (value: number, decimals?: number) => string; log?: boolean; from?: number; to?: number };
  /** Of which kind each is, by its place in `kinds`. Up to eight have a colour and a form of their own. */
  kind?: ArrayLike<number> | string;
  kinds?: string[];
  /** How much each stands for: a point's area. */
  size?: ArrayLike<number> | string;
  /** What each is called, for the card and for the few that have it beside them. */
  names?: string[] | ((index: number) => string);
  /** What else is known of each. Of those that are picked it says what they have in common and the others haven't. */
  traits?: { name: string; values: ArrayLike<number>; names?: string[]; format?: (value: number) => string }[];
  /** A straight line through them, with how much of it all it accounts for. */
  fit?: boolean;
  /** Along two edges, how each axis by itself is spread. */
  edges?: boolean;
  /** The most names that stand beside their points, those furthest from all others first. None is put where it touches another point. */
  labels?: number;
  /** What dragging does. Holding Shift draws a box whatever it is. A finger that draws a line round some holds still for a moment first, since the page is scrolled over it too. */
  tool?: "move" | "box" | "lasso";
  /** The first of them, for a mouse. For fingers it's the hand as long as they can choose another. */
  defaultTool?: "move" | "box" | "lasso";
  onToolChange?: (tool: "move" | "box" | "lasso") => void;
  /** Those that are picked, by their places. null is none in particular. */
  picked?: ArrayLike<number> | null;
  /** Told when a hand lets go. */
  onPickedChange?: (picked: Uint32Array | null) => void;
  /** Of all of it but what's under it. With "fill" it's as high as what it's in, with what's under it. */
  height?: number | "fill";
  /** The tools and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const WORDS = { allOfThem, beneath, beyond, cloudKeys, dragSome, explains, likeOthers, noneThere, shareOfEach, someOf, theOthers, theseOnes, toolBox, toolLasso, toolMove, toolUse };
const NONE: ScatterTrait[] = [];
const NOTHING = { x: [], y: [] };
const FINGERS = "(pointer: coarse)";
const hearFingers = (listener: () => void) => {
  const query = matchMedia(FINGERS);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
/** Whether there's a figure for both ways of any of them. */
const anyThere = (xs: ArrayLike<number>, ys: ArrayLike<number>) => {
  for (let index = 0; index < xs.length; index += 1) if (Number.isFinite(xs[index]) && Number.isFinite(ys[index])) return true;
  return false;
};
/** How many are further out than an axis begins and ends. */
const furtherOut = (values: ArrayLike<number>, others: ArrayLike<number>, { from = -Infinity, to = Infinity, log }: CloudAxis): [under: number, over: number] => {
  let [under, over] = [0, 0];
  if (from > -Infinity || to < Infinity) for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!Number.isFinite(value) || !Number.isFinite(others[index]) || (log && value <= 0)) continue;
    if (value < from) under += 1;
    else if (value > to) over += 1;
  }
  return [under, over];
};

/* The same forms as the points of each kind have, once they're large enough to have one. */
const FORMS = ["M6 2a4 4 0 1 0 0 8a4 4 0 1 0 0-8z", "M6 .8L11.2 6L6 11.2L.8 6z", "M6 1.2L11 10H1z", "M2.4 2.4h7.2v7.2H2.4z", "M4.4 1.6h3.2v2.8h2.8v3.2H7.6v2.8H4.4V7.6H1.6V4.4h2.8z", "M6 1.6a4.4 4.4 0 1 0 0 8.8a4.4 4.4 0 1 0 0-8.8zM6 4a2 2 0 1 1 0 4a2 2 0 1 1 0-4z", "M6 10.8L1 2H11z", "M3.1 1L6 3.9L8.9 1L11 3.1L8.1 6L11 8.9L8.9 11L6 8.1L3.1 11L1 8.9L3.9 6L1 3.1z"];
const Form = ({ kind }: { kind: number }) => <svg aria-hidden viewBox="0 0 12 12" data-kind={kindToken(kind)} className="size-3 shrink-0 fill-current" style={{ color: kindColor(kind) }}><path d={FORMS[kind] ?? FORMS[0]} fillRule="evenodd" /></svg>;

/** Something about what's filtered, worked out again when that's another. With `calm`, only once nobody's still at it. */
function useThings<Read>(things: Crossfilter, read: () => Read, calm = false): Read {
  const known = useRef<{ of: Crossfilter; key: string; read: Read } | null>(null);
  const now = () => {
    const last = known.current?.of === things ? known.current : null;
    if (last && calm && things.held) return last.read;
    const key = `${things.left}|${JSON.stringify([...things.filters], (_, value) => (value instanceof Uint8Array ? 0 : value))}`;
    if (last?.key === key) return last.read;
    return (known.current = { of: things, key, read: read() }).read;
  };
  return useSyncExternalStore(things.subscribe, now, now);
}

/** What the picked ones have in common, and beside it what the others are like. */
function InCommon({ things, traits, mine, say }: { things: Crossfilter; traits: readonly ScatterTrait[]; mine: readonly string[]; say: (value: number) => string }) {
  const { locale } = useSettings();
  const t = useWords(WORDS);
  const count = (value: number) => numberFormat(locale).format(value);
  const left = useThings(things, () => (mine.some((name) => things.filters.has(name)) ? things.left : null));
  const found = useThings(things, () => (mine.some((name) => things.filters.has(name)) ? inCommon(traits as readonly Trait[], (index) => Number(things.failed[index] === 0), things.count).slice(0, 4) : null), true);
  const percent = (share: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: share < 0.01 ? 1 : 0 }).format(share);
  const all = useMemo(() => altogether(traits as readonly Trait[], things.count).slice(0, 4), [traits, things]);
  const ends = useMemo(() => traits.map(({ values, names }) => {
    let [low, high] = [Infinity, -Infinity];
    if (!names) for (let index = 0; index < values.length; index += 1) {
      if (values[index] < low) low = values[index];
      if (values[index] > high) high = values[index];
    }
    return [low, high];
  }), [traits]);
  const row = ({ trait, kind, chosen, rest }: Common) => {
    const { name, names, format = say } = traits[trait];
    const [low, high] = ends[trait];
    const at = (value: number) => `${(kind === null ? ((value - low) / (high - low)) * 100 : value * 100).toFixed(1)}%`;
    const alone = rest !== rest;
    const words = (alone ? [rest, chosen] : [chosen, rest]).map((value) => (value !== value ? "" : kind === null ? format(value) : percent(value)));
    return (
      <tr key={trait} className="h-6">
        <th scope="row" className="max-w-0 pe-3 text-start font-normal text-ink"><span className="flex min-w-0"><span className="truncate">{name}</span>{kind !== null && <span className="max-w-2/3 shrink-0 truncate">: {names![kind]}</span>}</span></th>
        <td aria-hidden>
          <div dir="ltr" className="relative h-2.5 @max-[20rem]:hidden">
            {kind === null
              ? <><i className="absolute inset-x-0 top-1 h-0.5 rounded-full bg-line" />{!alone && <i className="absolute top-0.5 size-1.5 -translate-x-1/2 rounded-full bg-ink-3" style={{ left: at(rest) }} />}<i className={cn("absolute top-0 size-2.5 -translate-x-1/2 rounded-full", alone ? "bg-ink-3" : "bg-(--bisel-ramp-6)")} style={{ left: at(chosen) }} /></>
              : <><i className={cn("absolute start-0 top-0.5 h-1.5 rounded-mark", alone ? "bg-line-strong" : "bg-(--bisel-ramp-6)")} style={{ width: at(chosen) }} />{!alone && <i className="absolute start-0 top-2.5 h-0.5 rounded-full bg-ink-3" style={{ width: at(rest) }} />}</>}
          </div>
        </td>
        <td className="text-end font-semibold whitespace-nowrap text-ink"><bdi>{words[0]}</bdi></td>
        <td className="text-end whitespace-nowrap text-ink-2"><bdi>{words[1]}</bdi></td>
      </tr>
    );
  };
  // As high as it ever gets, so nothing under it moves while somebody picks.
  return (
    <div className="mt-2 min-h-[calc(var(--rows)*1.5rem+2.375rem)] border-t border-line pt-2 text-caption tabular-nums @max-[28.75rem]:min-h-[calc(var(--rows)*1.5rem+3.125rem)]" style={{ "--rows": Math.min(4, traits.length) } as CSSProperties}>
      <table className="w-full table-fixed">
        <colgroup><col /><col className="w-1/3 @max-[28.75rem]:w-1/6 @max-[20rem]:w-0" /><col className="w-18 @max-[28.75rem]:w-16" /><col className="w-18 @max-[28.75rem]:w-16" /></colgroup>
        <thead>
          <tr className="h-6 align-bottom text-ink-3 @max-[28.75rem]:h-9">
            <th scope="col" colSpan={left === null ? 3 : 2} aria-live="polite" className={cn("text-start", left === null ? "font-normal" : "font-semibold whitespace-nowrap text-ink")}>{left === null ? t.dragSome : t.someOf(count(left), count(things.count))}</th>
            {left !== null && <th scope="col" className="text-end font-normal">{found?.length ? t.theseOnes : ""}</th>}
            <th scope="col" className="text-end font-normal">{left === null ? t.allOfThem : found?.length ? t.theOthers : ""}</th>
          </tr>
        </thead>
        <tbody>{left === null ? all.map(row) : found?.length && left ? found.map(row) : <tr><td colSpan={4} className="h-6 text-ink-2">{left === 0 ? t.noneThere : found ? t.likeOthers : ""}</td></tr>}</tbody>
      </table>
    </div>
  );
}

/** The kinds, and which of them are shown. */
function Kinds({ things, column, names }: { things: Crossfilter; column: string; names: readonly string[] }) {
  const only = useThings(things, () => {
    const filter = things.filters.get(column);
    return filter && "only" in filter ? filter.only : null;
  });
  const press = (kind: number) => {
    const next = only ? (only.includes(kind) ? only.filter((each) => each !== kind) : [...only, kind]) : [kind];
    things.filter(column, next.length && next.length < names.length ? { only: next } : null);
  };
  return (
    <div className="mb-2 -ms-1.5 flex flex-wrap gap-x-1 text-small">
      {names.map((name, kind) => (
        <button key={name} type="button" aria-pressed={only?.includes(kind) ?? false} onClick={() => press(kind)} className="focus-ring flex h-6 min-w-0 cursor-pointer items-center gap-1.5 rounded-control px-1.5 text-ink-2 transition-opacity duration-(--bisel-duration-press) hover:text-ink aria-pressed:text-ink" style={{ opacity: only && !only.includes(kind) ? 0.45 : 1 }}>
          <Form kind={kind} />
          <span className="truncate">{name}</span>
        </button>
      ))}
    </div>
  );
}

type Past = { side: Outside; text: string };
/** Those further out than the picture goes, each side of them a button that takes you there. */
function OutThere({ works, views, past, of, style }: { works: CloudWorks | null; views: readonly View[]; past: readonly Past[]; of: string; style: CSSProperties }) {
  const subscribe = (listener: () => void) => {
    const stops = views.map((view) => view.subscribe(() => void askDraw(listener)));
    return () => stops.forEach((stop) => stop());
  };
  const shown = useSyncExternalStore(subscribe, () => past.map(({ side }) => Number(works?.ends(side) ?? true)).join(""), () => "1111".slice(0, past.length));
  if (!past.length) return null;
  return (
    <div className="bisel-outside" style={style}>
      <span aria-hidden>{of}</span>
      {past.map(({ side, text }, index) => shown[index] === "1" && <button key={side} type="button" onClick={() => works?.show(side)} className="focus-ring">{text}</button>)}
    </div>
  );
}

/**
 * Two figures of each of a lot of things: a fog where there are thousands of
 * them, and points as soon as there's room, without anything jumping on the
 * way. Draw a box or a line round some, and it says what they have in common
 * that the others haven't.
 */
export function Scatter({ label, x, y, from = null, xAxis, yAxis, kind, kinds, size, names, traits = NONE, fit = false, edges = true, labels = 10, tool: chosenTool, defaultTool = "move", onToolChange, picked, onPickedChange, height = 420, controls = true, className }: ScatterProps) {
  const { locale } = useSettings();
  const t = useWords(WORDS);
  const [across] = useState(() => createView());
  const [up] = useState(() => createView());
  // Names of columns without the things they're of: those are on their way.
  const waiting = !from && typeof x === "string";
  const own = useCrossfilter(from ? null : waiting ? NOTHING : { x: x as ArrayLike<number>, y: y as ArrayLike<number>, ...(kind && { kind: { values: kind as ArrayLike<number>, names: kinds ?? [] } }), ...(size && { size: size as ArrayLike<number> }) });
  const things = from ?? own!;
  const column = (given: unknown, mine: string) => (given === undefined || (waiting && mine.length > 1) ? null : from ? String(given) : mine);
  const [inX, inY, ofKind, ofSize] = [column(x, "x")!, column(y, "y")!, column(kind, "kind"), column(size, "size")];
  const called = (ofKind && things.column(ofKind).names) || kinds || [];
  const [mineTool, setTool] = useState<CloudTool | null>(null);
  // A line round some of them goes every way, and under a finger that's how the page is scrolled. Until somebody asks for it a finger moves, unless there's nothing to ask with.
  const fingers = useSyncExternalStore(hearFingers, () => matchMedia(FINGERS).matches, () => false);
  const tool = chosenTool ?? mineTool ?? (fingers && controls ? "move" : defaultTool);

  const sayPlain = (value: number, decimals?: number) => (decimals === undefined ? numberFormat(locale, { maximumSignificantDigits: 4 }).format(value) : Math.abs(value) >= 10_000 ? formatCompact(value, locale) : numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value));
  const axisOf = (axis: ScatterAxis = {}): CloudAxis => ({ name: axis.name ?? "", log: axis.log ?? false, from: axis.from, to: axis.to, say: axis.format ?? sayPlain });
  const [bottom, side] = [axisOf(xAxis), axisOf(yAxis)];
  const nameOf = names && (typeof names === "function" ? names : (index: number) => names[index] ?? "");

  const [xs, ys] = [things.column(inX).values, things.column(inY).values];
  const empty = useMemo(() => !anyThere(xs, ys), [xs, ys]);
  const past = useMemo(() => {
    const count = (value: number) => numberFormat(locale).format(value);
    const [[left, right], [below, over]] = [furtherOut(xs, ys, bottom), furtherOut(ys, xs, side)];
    const some = (side: Outside, many: number, text: () => string): Past[] => (many ? [{ side, text: text() }] : []);
    return {
      along: [...some("left", left, () => t.beneath(count(left), bottom.say(bottom.from!))), ...some("right", right, () => t.beyond(count(right), bottom.say(bottom.to!)))],
      up: [...some("bottom", below, () => t.beneath(count(below), side.say(side.from!))), ...some("top", over, () => t.beyond(count(over), side.say(side.to!)))],
    };
  }, [xs, ys, bottom.from, bottom.to, side.from, side.to, locale]);
  const outside = [...past.along, ...past.up].map(({ text }) => text).join(", ");
  const worded = Boolean(bottom.name || side.name || outside);

  const told: CloudOf = {
    things, x: inX, y: inY, kind: ofKind, size: ofSize, name: nameOf ?? null, across: bottom, up: side, worded, most: labels, fit, edges, tool, shares: t.shareOfEach,
    explains: (share) => t.explains(numberFormat(locale, { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share)),
    onPick() {
      if (!onPickedChange) return;
      if (![inX, inY, drawnOf(inX, inY)].some((name) => things.filters.has(name))) return onPickedChange(null);
      const { failed } = things;
      const found = new Uint32Array(things.left);
      for (let index = 0, next = 0; index < failed.length; index += 1) if (!failed[index]) found[next++] = index;
      onPickedChange(found);
    },
    onPass: () => standing.onPass(),
  };
  const standing = useWorks<CloudOf, CloudFacts, CloudWorks>((parts, latest) => createCloud(parts, latest, across, up), told, {
    life: empty,
    anew: things,
    again: JSON.stringify([inX, inY, ofKind, ofSize, bottom, side, labels, fit, edges, tool, height, locale]),
  });
  const { works } = standing;
  // Given from outside it's a list of them, drawn round by nobody.
  useEffect(() => {
    if (picked === undefined) return;
    // Nothing to lift where none were picked, and no column of that name to ask.
    if (picked === null) return things.filters.has(drawnOf(inX, inY)) ? things.filter(drawnOf(inX, inY), null) : undefined;
    const these = new Uint8Array(things.count);
    for (let index = 0; index < picked.length; index += 1) these[picked[index]] = 1;
    things.filter(drawnOf(inX, inY), { these });
  }, [picked, things]);

  const margins = marginsOf(edges, worded);
  const plot = { start: 48, end: edges ? EDGE + 5 : 0, top: margins.top, bottom: margins.bottom, height: (height === "fill" ? 420 : height) - margins.top - margins.bottom };
  // What the server can know: the two scales and what they're of.
  const [html] = useState(() => {
    if (empty) return "";
    const [one, other] = [alongOf(things.column(inX).values, bottom), alongOf(things.column(inY).values, side)];
    const along = alongLabels((bottom.log ? logScale : linear)(one.from, one.to, 0, 560), bottom.say, { y: plot.top + plot.height + 5 }).labels;
    const upright = valueLabels((side.log ? logScale : linear)(other.from, other.to, plot.height, 0), side.say, { most: Math.max(2, Math.floor(plot.height / 52)), x: 0 }).labels;
    return alongHtml(along, 560, plot, [
      ...upright.map((each) => ({ ...each, key: `u${each.key}`, left: `${plot.start - 8}px`, top: `${each.y + plot.top}px` })),
      ...(side.name ? [{ key: "up", text: side.name, kind: "axis", left: "0", top: "0" }] : []),
      ...(bottom.name ? [{ key: "across", text: bottom.name, kind: "axis", align: "end" as const, left: `calc(100% - ${plot.end}px)`, top: `${plot.top + plot.height + 20}px` }] : []),
    ]);
  });

  const count = (value: number) => numberFormat(locale).format(value);
  const line = (name: string, value: string): [string, string] => [name, value];
  const linesOf = (index: number) => [
    line(bottom.name || "x", bottom.say(xs[index])),
    line(side.name || "y", side.say(ys[index])),
    ...traits.slice(0, 4).map(({ name, values, names, format = sayPlain }) => line(name, names ? (names[values[index]] ?? "–") : format(values[index]))),
  ];
  const card = (facts: CloudFacts): ReactNode => {
    if (facts.kind === "pick") return <p className="font-semibold tabular-nums text-ink">{t.someOf(count(facts.left), count(things.count))}</p>;
    const { index } = facts;
    const what = ofKind === null ? null : things.column(ofKind).values[index];
    return (
      <div className="tabular-nums">
        {nameOf && <p className="truncate text-small font-semibold text-ink">{nameOf(index)}</p>}
        {what !== null && <p className="flex items-center gap-1.5 text-ink-2"><Form kind={what} />{called[what]}</p>}
        <dl className="grid grid-cols-[auto_auto] gap-x-3 text-ink-3">
          {linesOf(index).map(([name, value]) => <div key={name} className="contents"><dt className="truncate">{name}</dt><dd className="text-end text-ink">{value}</dd></div>)}
        </dl>
      </div>
    );
  };
  const aloud = (facts: CloudFacts) => (works?.keyed && facts.kind === "at" ? [nameOf?.(facts.index), ofKind !== null && called[things.column(ofKind).values[facts.index]], ...linesOf(facts.index).slice(0, 2).map((each) => each.join(" "))].filter(Boolean).join(", ") : "");

  const table = () => {
    const left = things.filters.size ? Array.from({ length: things.count }, (_, index) => index).filter((index) => !things.failed[index]) : null;
    const head = [...(nameOf ? [""] : []), bottom.name || "x", side.name || "y", ...(ofKind ? [""] : []), ...traits.map(({ name }) => name)];
    return <PlotTable className="mt-2" label={outside ? `${label} ${outside}.` : label} columns={head} count={left?.length ?? things.count} row={(place) => {
      const index = left ? left[place] : place;
      return [...(nameOf ? [nameOf(index)] : []), bottom.say(xs[index]), side.say(ys[index]), ...(ofKind ? [called[things.column(ofKind).values[index]] ?? ""] : []), ...traits.map(({ values, names, format = sayPlain }) => (names ? (names[values[index]] ?? "–") : format(values[index])))];
    }} />;
  };

  return (
    <Shell
      label={label}
      keys={outside ? `${outside}. ${t.cloudKeys}` : t.cloudKeys}
      standing={standing}
      height={height}
      empty={empty}
      plot={plot}
      html={html}
      card={card}
      aloud={aloud}
      onLeave={() => works?.leave()}
      className={className}
      cursor="cursor-crosshair"
      inside={<>
        <OutThere works={works} views={[across, up]} past={past.up} of={side.name} style={{ left: 0, top: 0 }} />
        <OutThere works={works} views={[across, up]} past={past.along} of={bottom.name} style={{ right: plot.end, bottom: 0, flexDirection: "row-reverse" }} />
      </>}
      head={called.length > 0 && ofKind ? <Kinds things={things} column={ofKind} names={called} /> : undefined}
      after={!from && traits.length > 0 && <InCommon things={things} traits={traits} mine={[inX, inY, drawnOf(inX, inY)]} say={sayPlain} />}
      controls={controls ? (
        <>
          <Segmented size="sm" label={t.toolUse} value={tool} onValueChange={(next) => {
            setTool(next);
            onToolChange?.(next);
          }} options={([["move", t.toolMove, <Hand key="m" />], ["box", t.toolBox, <SquareDashed key="b" />], ["lasso", t.toolLasso, <Lasso key="l" />]] as const).map(([value, name, icon]) => ({ value, name, label: icon }))} />
          <Zooms views={[across, up]} home={works?.home} />
        </>
      ) : undefined}
      table={table}
    />
  );
}
