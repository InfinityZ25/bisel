"use client";

import { useMemo, useState, useSyncExternalStore } from "react";

import { numberFormat } from "../lib/intl.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { Figures, type FiguresColumn } from "../lib/plot/flow/figures.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { createAtlas, mapOf, SCALE, type AtlasArea, type AtlasFacts, type AtlasOf, type AtlasPoint, type AtlasWorks } from "../lib/plot/shapes/atlas.js";
import { roomAt } from "../lib/plot/shapes/outline.js";
import { amount as amountWord, atlasKeys, besideIt, drawnAlike, drawnAs, drawnTrue, inSoMany, listedAreas, listedPoints, nameOfPart, noFigures, numberOf, onAverage, whatIsListed, whatItIs, whereItIs } from "../lib/say.js";

import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type { AtlasArea, AtlasPoint };

export type AtlasProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** Each place by its outline, on a flat plan of your own: any measure will do, with y counted downwards. Those with corners in common touch. */
  areas: readonly AtlasArea[];
  /** A figure for each place, in the same order. null and NaN are left without a colour. */
  values?: ArrayLike<number | null>;
  /** Things that several charts filter, from useCrossfilter. What's in a place is then how many of them are, and what's picked here is a filter for the others. */
  from?: Crossfilter | null;
  /** With `from`, the column that says which place each is in: its names are the areas' ids, or its figures their places in the list. */
  by?: string;
  /** How many there could be in each place: people, homes, days. The colour is then how many of those, and not how large the place is. */
  per?: ArrayLike<number>;
  /** What the figure is: "Cases for every thousand". Said in the card. */
  measure?: string;
  /** What's neither much nor little. There are two colours then, one for each side of it. */
  middle?: number;
  /** The figure that has the last colour. By default the most there is; give it when the figures change, or every change would mean another colour. With `middle`, how far from it. */
  most?: number;
  /** Single things where they are, on the same plan: a disc each, as large as its `size`. */
  points?: readonly AtlasPoint[];
  /** What the kinds of the points are called. Up to eight have a colour of their own. */
  kinds?: readonly string[];
  /** The point that's settled on, by its place in the list. It has its name beside it, and the others step back. */
  marked?: number | null;
  /** A point was pressed. */
  onPick?: (point: number) => void;
  /** Every place as it is, or all of them squares of one size, near to where they were: then a large empty one says no more than a small full one. */
  form?: "true" | "even";
  defaultForm?: "true" | "even";
  onFormChange?: (form: "true" | "even") => void;
  /** Where a change of the figures comes from. The colours then change there first, and outwards until the last of them has. */
  origin?: { x: number; y: number } | null;
  /** The places that are picked, by id. Everything else steps back. */
  picked?: readonly string[];
  defaultPicked?: readonly string[];
  onPickedChange?: (picked: string[]) => void;
  /** A figure in words. */
  format?: (value: number) => string;
  /** Of the map and the scale of its colours, or "fill" for as high as what it's in. */
  height?: number | "fill";
  /** The choice between the two forms, and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: readonly never[] = [];
const never = () => () => {};

type Say = (value: number) => string;
/** Every place with what it comes to, and every point with where it is. */
function AtlasFigures({ label, works, from, areas, points, kinds, measure, per, say, count }: { label: string; works: AtlasWorks; from: Crossfilter | null; areas: readonly AtlasArea[]; points: readonly AtlasPoint[]; kinds: readonly string[]; measure?: string; per: boolean; say: Say; count: Say }) {
  const t = useWords({ amount: amountWord, listedAreas, listedPoints, nameOfPart, whatIsListed, whatItIs, whereItIs });
  const [listed, setListed] = useState<"areas" | "points">("areas");
  useSyncExternalStore(from?.subscribe ?? never, () => from?.left ?? 0, () => 0);
  const { values, counts } = works.figures();
  const known = (value: number | null) => value ?? Number.NEGATIVE_INFINITY;
  const columns: FiguresColumn[] = listed === "areas"
    ? [{ name: t.nameOfPart, by: (row) => areas[row].name }, { name: measure ?? t.amount, by: (row) => known(values[row]) }, ...(per ? [{ name: t.amount, by: (row: number) => known(counts[row]) }] : [])]
    : [{ name: t.nameOfPart, by: (row) => points[row].name }, { name: t.whereItIs, by: (row) => works.areaOf(row) ?? "", words: true }, ...(kinds.length ? [{ name: t.whatItIs, by: (row: number) => kinds[points[row].kind ?? -1] ?? "", words: true }] : []), { name: t.amount, by: (row) => points[row].size ?? 0 }];
  return (
    <>
      {points.length > 0 && <Segmented size="sm" className="mt-2" label={t.whatIsListed} value={listed} onValueChange={setListed} options={[{ value: "areas" as const, label: t.listedAreas }, { value: "points" as const, label: t.listedPoints }]} />}
      <Figures
        key={listed}
        label={label}
        columns={columns}
        sort={listed === "areas" ? 1 : columns.length - 1}
        count={listed === "areas" ? areas.length : points.length}
        row={(row) => {
          if (listed === "areas") return [areas[row].name, values[row] === null ? "–" : say(values[row]), ...(per ? [counts[row] === null ? "–" : count(counts[row])] : [])];
          const { name, kind, size } = points[row];
          return [name, works.areaOf(row) ?? "–", ...(kinds.length ? [kinds[kind ?? -1] ?? "–"] : []), size === undefined ? "–" : count(size)];
        }}
      />
    </>
  );
}

/**
 * A figure for every place, where the place is. Point at one and it says how
 * much, and what those beside it come to; press it to pick it. Points stand on
 * it as discs. A large place shouts louder than a small one that has more, so
 * the same map can be drawn with all of them alike.
 */
export function Atlas({ label, areas, values, from = null, by, per, measure, middle, most, points = NONE, kinds = NONE, marked = null, onPick, form: chosenForm, defaultForm = "true", onFormChange, origin = null, picked: chosenPick, defaultPicked = NONE, onPickedChange, format, height = 420, controls = true, className }: AtlasProps) {
  const { locale } = useSettings();
  const t = useWords({ atlasKeys, besideIt, drawnAlike, drawnAs, drawnTrue, inSoMany, noFigures, numberOf, onAverage });
  const say = format ?? ((value: number) => numberFormat(locale, { maximumSignificantDigits: 3 }).format(value).replace("-", "−"));
  const count = (value: number) => numberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  const map = useMemo(() => mapOf(areas), [areas]);
  const [mineForm, setForm] = useState(defaultForm);
  const form = chosenForm ?? mineForm;
  const [minePick, setPick] = useState<readonly string[]>(defaultPicked);
  const crossed = from && by !== undefined ? { from, by } : null;
  // The things may know the places by name, or by where they are in the list.
  const names = crossed?.from.column(crossed.by).names;
  const placed = useMemo(() => (names ? names.map((name) => map.at.get(name) ?? -1) : null), [names, map]);

  const latest: AtlasOf = {
    map, even: form === "even",
    source: crossed ? { ...crossed, placed } : { values: values ?? NONE },
    per: per ?? null, most: most ?? null, middle: middle ?? null,
    points, kinds, marked, origin,
    // What's filtered can change without this being drawn again, so it's looked up.
    get picked() {
      if (chosenPick !== undefined || !crossed) return chosenPick ?? minePick;
      const filter = crossed.from.filters.get(crossed.by);
      return filter && "only" in filter ? filter.only.flatMap((kind) => areas[placed ? placed[kind] : kind]?.id ?? []) : NONE;
    },
    say,
    onPick(ids) {
      if (crossed) crossed.from.filter(crossed.by, ids.length ? { only: ids.map((id) => (placed ? placed.indexOf(map.at.get(id)!) : map.at.get(id)!)) } : null);
      else setPick(ids);
      onPickedChange?.(ids);
    },
    onPoint: onPick,
    onPass: () => standing.onPass(),
  };
  const standing = useWorks<AtlasOf, AtlasFacts, AtlasWorks>(createAtlas, latest, { life: null, anew: locale, again: useMemo(() => ({}), [map, values, from, by, per, most, middle, points, marked, form, origin, label, chosenPick, minePick]) });
  const { works } = standing;

  /** Names where they'll be: how large the map comes out is up to whichever is short, the width or the height, and a style can work that out. */
  const [html] = useState(() => {
    if (height === "fill" || !areas.length) return "";
    const { left, top, right, bottom } = map.box;
    const tall = height - SCALE;
    const scale = Math.min(640 / (right - left), tall / (bottom - top));
    const out = (by: number) => `${by < 0 ? "max" : "min"}(${((by / (right - left)) * 100).toFixed(2)}cqw, ${((by / (bottom - top)) * tall).toFixed(1)}px)`;
    return labelsHtml(map.shapes.flatMap(({ id, name, rings, middle }) => {
      const at = form === "even" ? map.even.cells[map.at.get(id)!] : middle;
      const room = form === "even" ? map.even.size * 0.9 : roomAt(rings, middle.x, middle.y);
      if (name.length * 6.7 > room * scale - 6) return [];
      return [{ key: `a${id}`, text: name, align: "middle" as const, kind: "tile small", left: `calc(50% + ${out(at.x - (left + right) / 2)})`, top: `calc(${-SCALE / 2 - 8}px + 50% + ${out(at.y - (top + bottom) / 2)})` }];
    }));
  });

  // No higher than it is when it's as wide as it can be: there'd be nothing over it and under it but room.
  const { left, top, right, bottom } = map.box;
  const style = height === "fill" ? undefined : { height: `min(${height}px, calc(${(((bottom - top) / (right - left)) * 100).toFixed(1)}cqw + ${SCALE + 6}px))` };
  const share = (facts: Extract<AtlasFacts, { kind: "area" }>) => (facts.count !== null && facts.per !== null ? t.inSoMany(count(facts.count), count(facts.per)) : "");
  const card = (facts: AtlasFacts) => (
    <div className="max-w-60 min-w-28 tabular-nums">
      <p className="font-medium text-ink">{facts.name}</p>
      {facts.kind === "point"
        ? (
          <>
            {facts.size !== null && <p><bdi className="font-semibold text-ink">{count(facts.size)}</bdi></p>}
            <p className="text-ink-3">{[facts.group === null ? "" : kinds[facts.group], facts.area].filter(Boolean).join(", ")}</p>
          </>
        )
        : (
          <>
            {facts.value === null ? <p>{t.noFigures}</p> : <p><bdi className="font-semibold text-ink">{say(facts.value)}</bdi>{measure && <span className="ms-1.5">{measure}</span>}</p>}
            {share(facts) && <p className="text-ink-2">{share(facts)}</p>}
            {facts.value !== null && facts.beside.value !== null && <p className="text-ink-2">{t.onAverage(t.besideIt)} <bdi className="font-medium text-ink">{say(facts.beside.value)}</bdi></p>}
            {facts.value !== null && <p className="text-ink-3">{t.numberOf(String(facts.rank), String(facts.of))}</p>}
          </>
        )}
    </div>
  );
  const aloud = (facts: AtlasFacts) => {
    if (!works?.keyed) return "";
    if (facts.kind === "point") return [facts.name, facts.size === null ? "" : count(facts.size), facts.group === null ? "" : kinds[facts.group], facts.area].filter(Boolean).join(", ");
    return [
      `${facts.name}: ${facts.value === null ? t.noFigures : say(facts.value)}${measure ? ` ${measure}` : ""}`,
      share(facts),
      facts.value === null ? "" : t.numberOf(String(facts.rank), String(facts.of)),
      facts.beside.names.length ? `${t.besideIt}: ${facts.beside.names.join(", ")}` : "",
    ].filter(Boolean).join(". ");
  };

  return (
    <Shell
      className={className}
      plotClass="bisel-atlas"
      label={label}
      keys={t.atlasKeys}
      standing={standing}
      height={height}
      style={style}
      plot={{ start: 0, end: 0, top: 0, bottom: SCALE }}
      empty={!areas.length || (form === "true" && areas.every(({ outline }) => !outline.length))}
      html={html}
      onLeave={() => works?.leave()}
      card={card}
      aloud={aloud}
      table={() => works && <AtlasFigures {...{ label, works, from, areas, points, kinds, measure, per: per !== undefined, say, count }} />}
      controls={controls ? (
        <>
          <Segmented size="sm" label={t.drawnAs} value={form} onValueChange={(next) => {
            setForm(next);
            onFormChange?.(next);
          }} options={[{ value: "true" as const, label: t.drawnTrue }, { value: "even" as const, label: t.drawnAlike }]} />
          {works && <Zooms views={works.views} />}
        </>
      ) : undefined}
    />
  );
}
