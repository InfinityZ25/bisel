"use client";

import { useMemo, useState, useSyncExternalStore } from "react";

import { numberFormat } from "../lib/intl.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { Shell, useWorks } from "../lib/plot/dense/shell.js";
import { Figures } from "../lib/plot/flow/figures.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { bitsIn, SETS, setsIn, type Combo, type ComboOrder } from "../lib/plot/shapes/combos.js";
import { createOverlaps, ROW, type OverlapsFacts, type OverlapsOf, type OverlapsWorks } from "../lib/plot/shapes/overlaps.js";
import { amount, bySurprise, chanceGives, chanceName, letGo, nameOfPart, ofAll, onItsOwn, orderedBy, orderSize, overlapsKeys, paleIsChance, simplestFirst, timesChance } from "../lib/say.js";

import { Button } from "./button.js";
import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type OverlapsOrder = ComboOrder;
export type OverlapsProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** What the sets are called, up to twelve. */
  sets: readonly string[];
  /** For each thing the sets it belongs to, a bit for each: 0b101 is the first and the third. With `from`, the column they're in. */
  members: ArrayLike<number> | string;
  /** Things that several charts filter, from useCrossfilter. What's picked here is then a filter for the others. */
  from?: Crossfilter | null;
  /** The order of the combinations: the largest first, those first that chance explains least, or those of the fewest sets. */
  order?: OverlapsOrder;
  defaultOrder?: OverlapsOrder;
  onOrderChange?: (order: OverlapsOrder) => void;
  /** Combinations with fewer than this aren't drawn. They're still in the figures. */
  least?: number;
  /** The combinations that are picked, each by its bits. Everything else steps back. */
  picked?: readonly number[];
  defaultPicked?: readonly number[];
  onPickedChange?: (picked: number[]) => void;
  /** How many, in words. */
  format?: (count: number) => string;
  /** Of the bars and the dots under them, or "fill" for as high as what it's in. By default as high as so many sets need. */
  height?: number | "fill";
  /** The choice of an order. Without it the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: readonly number[] = [];
const never = () => () => {};

/**
 * What belongs to several sets at once, when there are too many of them for
 * circles. A column is one combination and no other: a dot for each set it has,
 * and a bar for how many have exactly that. The pale part is what chance would
 * give if one had nothing to do with another, so what's solid is worth asking
 * about.
 */
export function Overlaps({ label, sets, members, from = null, order: chosenOrder, defaultOrder = "size", onOrderChange, least = 1, picked: chosenPick, defaultPicked = NONE, onPickedChange, format, height: given, controls = true, className }: OverlapsProps) {
  const { locale } = useSettings();
  const t = useWords({ amount, bySurprise, chanceGives, chanceName, letGo, nameOfPart, ofAll, onItsOwn, orderedBy, orderSize, overlapsKeys, paleIsChance, simplestFirst, timesChance });
  if (sets.length > SETS) throw new Error(`Overlaps shows up to ${SETS} sets, and this is ${sets.length}. Put those together that say the same.`);
  const say = format ?? ((count: number) => numberFormat(locale).format(Math.round(count)));
  const percent = (share: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share);
  const sayTimes = (times: number) => `${numberFormat(locale, { maximumFractionDigits: times < 10 ? 1 : 0 }).format(times)}×`;
  const [mineOrder, setOrder] = useState(defaultOrder);
  const order = chosenOrder ?? mineOrder;
  const [minePick, setPick] = useState<readonly number[]>(defaultPicked);
  const crossed = from && typeof members === "string" ? { from, members } : null;
  // What's filtered can change without this being drawn again, so it's looked up, and listened to for the button.
  const pickedNow = () => {
    if (chosenPick !== undefined || !crossed) return chosenPick ?? minePick;
    const filter = crossed.from.filters.get(crossed.members);
    return filter && "only" in filter ? filter.only : NONE;
  };
  const picked = useSyncExternalStore(from?.subscribe ?? never, pickedNow, () => chosenPick ?? minePick);
  const pick = (masks: number[]) => {
    if (crossed) crossed.from.filter(crossed.members, masks.length ? { only: masks } : null);
    else setPick(masks);
    onPickedChange?.(masks);
  };

  const latest: OverlapsOf = {
    names: sets, source: crossed ?? { masks: typeof members === "string" ? NONE : members }, order, least,
    get picked() { return pickedNow(); },
    say, sayTimes, onPick: pick, onPass: () => standing.onPass(),
  };
  const standing = useWorks<OverlapsOf, OverlapsFacts, OverlapsWorks>(createOverlaps, latest, { life: null, anew: `${locale}|${sets.join("\n")}`, again: useMemo(() => ({}), [members, from, order, least, chosenPick, minePick, label]) });
  const { works } = standing;
  const called = (mask: number) => setsIn(mask, sets.length).map((set) => sets[set]).join(" + ");
  const height = given ?? 216 + sets.length * ROW;
  const [html] = useState(() => (typeof height === "number" ? labelsHtml(sets.map((name, set) => ({ key: `s${set}`, text: name, kind: "combo set", left: "8px", top: `${height - (sets.length - set) * ROW + ROW / 2 - 8}px` }))) : ""));
  const by = ({ count, due }: { count: number; due: number }) => (due >= 0.5 ? t.timesChance(sayTimes(count / due)) : "");

  return (
    <Shell
      className={className}
      plotClass="bisel-overlaps"
      label={label}
      keys={t.overlapsKeys}
      standing={standing}
      height={height}
      plot={{ start: 0, end: 0, top: 0, bottom: 0 }}
      empty={!sets.length}
      html={html}
      onLeave={() => works?.leave()}
      card={(facts) => (
        <div className="max-w-64 min-w-28 tabular-nums">
          <p className="font-medium text-ink">{facts.kind === "set" ? sets[facts.set] : called(facts.mask)}</p>
          <p><bdi className="font-semibold text-ink">{say(facts.count)}</bdi><bdi className="ms-1.5 text-ink-2">{facts.all > 0 && t.ofAll(percent(facts.count / facts.all))}</bdi></p>
          {facts.kind === "set"
            ? <p className="text-ink-2">{t.onItsOwn(say(facts.alone))}</p>
            : bitsIn(facts.mask) > 1 && <p className="text-ink-2">{t.chanceGives(say(facts.due))}{by(facts) && <>, <bdi className="font-medium text-ink">{by(facts)}</bdi></>}</p>}
        </div>
      )}
      aloud={(facts) => {
        if (!works?.keyed) return "";
        const share = facts.all > 0 ? t.ofAll(percent(facts.count / facts.all)) : "";
        return facts.kind === "set"
          ? [`${sets[facts.set]}: ${say(facts.count)}`, share, t.onItsOwn(say(facts.alone))].filter(Boolean).join(", ")
          : [`${called(facts.mask)}: ${say(facts.count)}`, share, t.chanceGives(say(facts.due)), by(facts)].filter(Boolean).join(", ");
      }}
      table={() => works && <Combinations {...{ label, works, from, called, say, sayTimes }} />}
      controls={controls ? (
        <>
          <Segmented size="sm" label={t.orderedBy} value={order} onValueChange={(next) => {
            setOrder(next);
            onOrderChange?.(next);
          }} options={[{ value: "size" as const, label: t.orderSize }, { value: "surprise" as const, label: t.bySurprise }, { value: "sets" as const, label: t.simplestFirst }]} />
          <span className="ms-1 inline-flex min-w-0 items-center gap-1.5 text-ink-3"><span aria-hidden className="bisel-chance" />{t.paleIsChance}</span>
          {picked.length > 0 && <Button size="sm" variant="ghost" onClick={() => pick([])}>{t.letGo}</Button>}
        </>
      ) : undefined}
    />
  );
}

/** Every combination there is, those that had no room included. */
function Combinations({ label, works, from, called, say, sayTimes }: { label: string; works: OverlapsWorks; from: Crossfilter | null; called: (mask: number) => string; say: (count: number) => string; sayTimes: (times: number) => string }) {
  const t = useWords({ amount, chanceName, nameOfPart });
  useSyncExternalStore(from?.subscribe ?? never, () => from?.left ?? 0, () => 0);
  const { combos } = works.combos();
  const times = ({ count, due }: Combo) => (due >= 0.5 ? count / due : Number.NEGATIVE_INFINITY);
  return (
    <Figures
      label={label}
      columns={[{ name: t.nameOfPart, by: (row) => called(combos[row].mask) }, { name: t.amount, by: (row) => combos[row].count }, { name: t.chanceName, by: (row) => combos[row].due }, { name: "×", by: (row) => times(combos[row]) }]}
      sort={1}
      count={combos.length}
      row={(row) => {
        const combo = combos[row];
        return [called(combo.mask), say(combo.count), say(combo.due), times(combo) > 0 ? sayTimes(times(combo)) : "–"];
      }}
    />
  );
}
