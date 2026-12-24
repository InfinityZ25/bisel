"use client";

import { useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { barWidth, beyond, drawnAs, drawnBars, drawnBoxes, drawnCurves, fromTo, halfAre, halfShort, halfUnder, orMore, quarterOver, quarterUnder, shareLower, someOf, spreadKeys, underOnly } from "../lib/say.js";
import { numberFormat } from "../lib/intl.js";
import { formatCompact } from "../lib/numbers.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { bottomOf, createPiles, rowsOf, topOf, worthSeeing, type Form, type PileFacts, type PilesOf, type PilesWorks } from "../lib/plot/dense/piles.js";
import { alongHtml, Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { goodWidth, spreadOf, widthsFor } from "../lib/plot/dense/spread.js";
import { alongLabels, ticksBy } from "../lib/plot/dense/stand.js";
import { linear } from "../lib/plot/scale.js";
import { PlotTable } from "../lib/plot/table.js";
import { createView } from "../lib/plot/view.js";

import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type DistributionGroup = { name: string; values: ArrayLike<number | null> };
/** From one value up to another, which isn't in it any more. An end that's left open is infinite. */
export type DistributionStretch = { from: number; to: number };

export type DistributionProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** The figures, in any order, plain or typed. null and NaN are left out. With `from`, the name of the column they're in. */
  values?: ArrayLike<number | null> | string;
  /** Up to twenty groups to compare, on one scale. Two in bars are drawn over each other. */
  groups?: DistributionGroup[];
  /** Things that several charts filter, from useCrossfilter. What's picked here is then a filter for the others. */
  from?: Crossfilter | null;
  /** With `from`, the column whose kinds are the groups. */
  by?: string;
  /** Bars count, curves are easier to compare between many, and boxes show where the middle half is, with a point for each when there's room. */
  form?: "bars" | "ridges" | "boxes";
  defaultForm?: "bars" | "ridges" | "boxes";
  onFormChange?: (form: "bars" | "ridges" | "boxes") => void;
  /** How much each bar takes in. Without it, as little as there are figures enough for; and whoever looks can pull it wider. */
  width?: number;
  defaultWidth?: number;
  onWidthChange?: (width: number) => void;
  /** The widths a bar may have, for what doesn't go by tens: minutes, hours, days. The scale is marked by them too. */
  widths?: number[];
  /** A value in words. For the scale it's given how many decimals tell one line from the next. */
  format?: (value: number, decimals?: number) => string;
  /** The stretch that's picked. */
  picked?: { from: number; to: number } | null;
  defaultPicked?: { from: number; to: number } | null;
  onPickedChange?: (picked: { from: number; to: number } | null) => void;
  /** Of all of it but the row of buttons. By default as high as so many groups need. With "fill" it's as high as what it's in. */
  height?: number | "fill";
  /** The choice between bars, curves and boxes, and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: DistributionGroup[] = [];
const nothing = () => () => {};

/** A short piece of its colour, for one of two. */
const Mark = ({ second }: { second: boolean }) => <span aria-hidden data-kind={second ? "kind-2" : "kind-1"} className="bisel-plot-key h-2 w-2 shrink-0 rounded-mark" style={{ background: `var(--bisel-${second ? "kind-2" : "kind-1"})` }} />;

/**
 * How something is spread, for one group or twenty: where most of it is, what's
 * rare, and whether there's one heap or two. Drag across it to see how many are
 * in a stretch, and pull the edge under the scale for wider or narrower bars.
 */
export function Distribution({ label, values, groups = NONE, from = null, by, form: chosenForm, defaultForm, onFormChange, width: chosenWidth, defaultWidth, onWidthChange, widths, format, picked: chosenPick, defaultPicked = null, onPickedChange, height: given, controls = true, className }: DistributionProps) {
  const { locale } = useSettings();
  const t = useWords({ barWidth, beyond, drawnAs, drawnBars, drawnBoxes, drawnCurves, fromTo, halfAre, halfShort, halfUnder, orMore, quarterOver, quarterUnder, shareLower, someOf, spreadKeys, underOnly });
  const pull = useRef<HTMLDivElement>(null);
  const [view] = useState(() => createView());

  const column = typeof values === "string" ? values : null;
  const own = useMemo(() => (from ? [] : groups.length ? groups.map((group) => spreadOf(group.values)) : values && typeof values !== "string" ? [spreadOf(values)] : []), [from, groups, values]);
  const names = from ? (by ? (from.column(by).names ?? []) : [""]) : groups.length ? groups.map(({ name }) => name) : [""];
  const many = names.length > 1;

  const empty = useMemo(() => {
    if (!from) return !own.some(({ count }) => count);
    const { values } = from.column(column!);
    for (let index = 0; index < values.length; index += 1) if (Number.isFinite(values[index])) return false;
    return true;
  }, [from, column, own]);

  const [mineForm, setForm] = useState<Form>(defaultForm ?? (names.length > 2 ? "ridges" : "bars"));
  const form = chosenForm ?? mineForm;
  const [mineWidth, setWidth] = useState(defaultWidth);
  const width = chosenWidth ?? mineWidth ?? null;
  const [minePick, setPick] = useState(defaultPicked);
  const together = names.length === 2;
  const rows = rowsOf({ names, together, form });
  const [top, bottom] = [topOf(rows), bottomOf(form, controls)];
  // Names stand over their rows where it's narrow, which takes a line more each.
  const height = typeof given === "number" ? given : (rows > 1 ? Math.max(3, rows) * (rows > 12 ? 30 : rows > 6 ? 38 : 48) + 42 : 250);

  const say = (value: number, decimals?: number) => (format ? format(value, decimals) : numberFormat(locale, decimals === undefined ? { maximumSignificantDigits: 4 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value));
  const sayTick = (value: number, decimals: number) => (!format && Math.abs(value) >= 10_000 ? formatCompact(value, locale) : say(value, decimals));
  const sayShare = (share: number, decimals?: number) => numberFormat(locale, { style: "percent", ...(decimals === undefined ? { maximumSignificantDigits: share < 0.1 ? 1 : 2, maximumFractionDigits: 1 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) }).format(share);
  const sayCount = (count: number) => numberFormat(locale).format(count);
  const sayStretch = (low: number, high: number) => (low === -Infinity ? t.underOnly(say(high)) : high === Infinity ? t.orMore(say(low)) : t.fromTo(say(low), say(high)));

  const told: PilesOf = {
    source: from && column ? { from, column, by: by ?? null } : { own },
    names, form, together, width, widths: widths ?? null,
    // What's filtered can change without this being drawn again, so it's looked up.
    get picked() {
      if (chosenPick !== undefined) return chosenPick;
      const filter = from && column ? from.filters.get(column) : null;
      return from ? (filter && "from" in filter ? filter : null) : minePick;
    },
    say, sayTick, sayShare, sayStretch,
    quarterUnder: t.quarterUnder, halfUnder: t.halfUnder, halfShort: t.halfShort, quarterOver: t.quarterOver, half: t.halfAre,
    someOf: (some, all) => t.someOf(sayCount(some), sayCount(all)),
    beyond: (count, value) => t.beyond(sayCount(count), value),
    onPick(next) {
      if (from && column) from.filter(column, next);
      else setPick(next);
      onPickedChange?.(next);
    },
    onWidth(next) {
      setWidth(next);
      onWidthChange?.(next);
    },
    onPass: () => standing.onPass(),
  };
  const standing = useWorks<PilesOf, PileFacts, PilesWorks>((parts, latest) => createPiles({ ...parts, pull: pull.current }, latest, view), told, {
    life: `${controls}|${empty}`,
    anew: `${from ? column : ""}|${by}|${names.join("\n")}|${locale}`,
    again: JSON.stringify([form, width, widths, chosenPick, minePick, label, height]) + (own.length ? own.map(({ count, low, high }) => `${count} ${low} ${high}`).join() : ""),
  });
  const { works } = standing;

  // What the server can know: the words along the bottom, and the names of the rows.
  const [html] = useState(() => {
    if (empty || from) return "";
    const all = widths?.length ? widths : widthsFor(Math.max(...own.map(({ high }) => high || 0)) - Math.min(...own.map(({ low }) => low || 0)));
    const [, shown] = worthSeeing(own, width ?? goodWidth(own, all, 120));
    const room = 560;
    const y = height - bottom;
    const along = alongLabels(linear(shown[0], shown[1], 0, room), sayTick, { y: y + 5, ticks: widths?.length ? ticksBy(widths, shown[0], shown[1], 9) : undefined }).labels;
    const row = (y - top) / rows;
    const named = rows > 1 ? names.map((name, index) => ({ key: `n${index}`, text: name, kind: "row", left: "0", top: `${top + (index + 1) * row - (form === "boxes" ? row / 2 + 10 : 20)}px` })) : [];
    return alongHtml(along, room, { start: 0, end: 0 }, named);
  });

  const card = (facts: PileFacts) => {
    const shown = facts.rows.length > 2 ? facts.rows.filter(({ index }) => index === facts.focus) : facts.rows;
    const single = shown.length === 1 ? shown[0] : null;
    return (
      <div className="tabular-nums">
        <p className="text-ink-3">{sayStretch(facts.from, facts.to)}</p>
        {shown.map((row) => (
          <p key={row.index} className="flex items-center gap-2">
            {together && rows === 1 && <Mark second={row.index === 1} />}
            <bdi className="text-small font-semibold text-ink">{sayShare(row.share)}</bdi>
            {many && <span className="truncate text-ink-2">{names[row.index]}</span>}
            <bdi className="text-ink-3">{sayCount(row.count)}</bdi>
          </p>
        ))}
        {single && facts.kind === "at" && single.under > 0 && <p className="text-ink-3">{t.shareLower(sayShare(single.under))}</p>}
      </div>
    );
  };
  const aloud = (facts: PileFacts) => {
    if (!works?.keyed) return "";
    const row = facts.rows.find(({ index }) => index === facts.focus) ?? facts.rows[0];
    if (!row) return "";
    return [sayStretch(facts.from, facts.to), ...(many && facts.rows.length < 3 ? facts.rows : [row]).map((each) => `${many ? `${names[each.index]} ` : ""}${sayShare(each.share)}, ${sayCount(each.count)}`), facts.kind === "at" && t.shareLower(sayShare(row.under))].filter(Boolean).join(": ");
  };

  const buttons: ReactNode = controls ? (
    <>
      <Segmented size="sm" label={t.drawnAs} value={form} onValueChange={(next) => {
        setForm(next);
        onFormChange?.(next);
      }} options={[{ value: "bars" as const, label: t.drawnBars }, { value: "ridges" as const, label: t.drawnCurves }, { value: "boxes" as const, label: t.drawnBoxes }]} />
      <Zooms views={[view]} />
    </>
  ) : undefined;
  return (
    <Shell
      label={label}
      keys={t.spreadKeys}
      standing={standing}
      height={given === "fill" ? given : height}
      narrow={given === "fill" ? undefined : (given ?? (rows > 1 ? rows * 48 + 42 : 220))}
      empty={empty}
      plot={{ start: 0, end: 0, top, bottom }}
      html={html}
      card={card}
      aloud={aloud}
      onLeave={() => works?.leave()}
      controls={buttons}
      className={className}
      inside={
        controls && (
          <div ref={pull} hidden role="slider" tabIndex={0} data-own-hands aria-label={t.barWidth} aria-valuemin={0} aria-valuemax={1} aria-valuenow={0} className="bisel-bar-width focus-ring absolute start-0 top-0 z-1 rounded-mark">
            <span className="absolute -inset-2.5 hidden touch:block" />
            <span data-says className="bisel-bar-says" />
          </div>
        )
      }
      table={() => <Bins label={label} works={works} from={from} names={names} many={many} say={say} stretch={sayStretch} count={sayCount} share={sayShare} />}
    />
  );
}

/** Every bar in figures, as wide as they're drawn. */
function Bins({ label, works, from, names, many, stretch, count, share }: { label: string; works: PilesWorks | null; from: Crossfilter | null; names: readonly string[]; many: boolean; say: (value: number) => string; stretch: (from: number, to: number) => string; count: (count: number) => string; share: (share: number) => string }) {
  useSyncExternalStore(from?.subscribe ?? nothing, () => from?.left ?? 0, () => 0);
  const bins = works?.bins();
  if (!bins) return null;
  const { width, start, counts, all } = bins;
  return (
    <PlotTable
      className="mt-2"
      label={label}
      columns={[label, ...(many ? names : [count(all[0])])]}
      count={counts[0]?.length ?? 0}
      row={(index) => [stretch(start + index * width, start + (index + 1) * width), ...counts.map((each, group) => `${count(each[index])}  ${all[group] ? share(each[index] / all[group]) : "–"}`)]}
    />
  );
}
