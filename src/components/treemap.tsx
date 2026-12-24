"use client";

import { useMemo, useState } from "react";

import { cn } from "../lib/cn.js";
import { allOfIt, amount as amountWord, breadcrumbs, inSoMany, manyIn, nameOfPart, noFigures, ofAll, ofWhat, onAverage, oneByOne, orLess, orMore, remove, share as shareWord, steppedInto, tilesHow, tilesKeys, whatIsListed, whatsInIt, whereItIs } from "../lib/say.js";
import { ChevronRight, X } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { Shell, useWorks } from "../lib/plot/dense/shell.js";
import { Figures, type FiguresColumn } from "../lib/plot/flow/figures.js";
import { Shades } from "../lib/plot/flow/shades.js";
import { amongOf, NAMED, tilesOf, treeOf, type Among, type ShadeOf, type ShadeRange, type Tree, type TreemapItem } from "../lib/plot/flow/tiles.js";
import { createTreemap, HEAD, namingOf, type Treemap as Works, type TreemapFacts, type TreemapOf } from "../lib/plot/flow/treemap.js";
import { labelsHtml } from "../lib/plot/labels.js";

import { useSettings, useWords } from "./provider.js";

export type { TreemapItem };

export type TreemapShade = {
  /** What the colour is of: "Today", "Last opened". */
  label: string;
  /**
   * What it is for something with parts. Their "average" by size, unless it's told otherwise. "change" is for
   * figures that say how each has changed, 0.02 for two per cent more: then it's how all of them have changed as
   * one, and the card says how much of that was whose. "least" and "most" are for what one of them decides: a
   * folder was last opened when the last of its files was.
   */
  of?: ShadeOf;
  /** A figure that's neither one thing nor the other. Over it the colour goes one way, and under it the other. */
  middle?: number;
  /** Where the colours begin and end. By default where nearly all of it is. Give them when the figures change, or every change would mean another colour. */
  from?: number;
  to?: number;
  /** One of its figures in words. */
  format?: (value: number) => string;
};

export type TreemapProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** Sizes, and sizes within them, as deep as they go. null while they're on their way. */
  items: readonly TreemapItem[] | null;
  /** What all of it together is called: where the path begins. */
  name?: string;
  /** The second figure, which is their colour. */
  shade?: TreemapShade;
  /** A size in words. */
  format?: (value: number) => string;
  /** What's written under a name: how large it is, or its second figure. */
  figure?: "value" | "shade";
  /** The one that fills it, by its id: the names on the way to it with a slash between, unless it has one of its own. "" is all of it. */
  path?: string;
  defaultPath?: string;
  onPathChange?: (path: string) => void;
  /** The part of the colours that's looked at, from one second figure to another. Everything else steps back. An end that's open is infinite. null for all of them. */
  range?: ShadeRange | null;
  defaultRange?: ShadeRange | null;
  onRangeChange?: (range: ShadeRange | null) => void;
  /** One was pressed that has nothing in it. */
  onPick?: (id: string) => void;
  /** Of the tiles, or "fill" for as high as what it's in, with the path over them and the row under them. The figures then take their place. */
  height?: number | "fill";
  /** The path and the colours over the chart, and the row under it. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const LETTER = { 12: 6.7, 15: 8.4, 11: 6.1, 13: 7.2 } as Record<string, number>;

/** Where nearly all of it is, by size: what a few far from the rest are doesn't take the colours away from everybody. */
function reach(tree: Tree): [number, number] {
  const all = tree.ids.flatMap((_, index) => (!tree.kids[index].length && tree.shade[index] === tree.shade[index] && tree.value[index] > 0 ? [index] : [])).sort((one, other) => tree.shade[one] - tree.shade[other]);
  const whole = all.reduce((sum, index) => sum + tree.value[index], 0);
  const at = (share: number) => {
    let sum = 0;
    return tree.shade[all.find((index) => (sum += tree.value[index]) >= whole * share) ?? all[all.length - 1]] ?? 0;
  };
  return [at(0.04), at(0.96)];
}

type Sayings = { say: (value: number) => string; percent: (share: number) => string; sayShade: (shade: number) => string };
const signed = (value: number, say: (value: number) => string) => `${value < 0 ? "−" : value > 0 ? "+" : ""}${say(Math.abs(value))}`;

function Card({ facts, shade, top, told, say, percent, sayShade }: Sayings & { facts: TreemapFacts; shade?: TreemapShade; /** What fills the frame, unless that's all there is. */ top: { name: string; all: boolean }; told: string }) {
  const { locale } = useSettings();
  const t = useWords({ manyIn, ofAll, ofWhat, onAverage });
  const { way } = facts;
  const nearest = way[way.length - 1];
  const count = (many: number) => t.manyIn(numberFormat(locale).format(many));
  return (
    <div className="max-w-64 min-w-28 tabular-nums">
      {nearest && <p className="text-ink-3">{way.map(({ name }) => name).join(" / ")}</p>}
      <p className="font-medium text-ink">{facts.name}</p>
      <p><bdi className="font-semibold text-ink">{say(facts.value)}</bdi><bdi className="ms-1.5 text-ink-2">{top.all ? t.ofAll(percent(facts.share)) : t.ofWhat(percent(facts.share), top.name)}</bdi></p>
      {nearest && <p className="text-ink-2">{t.ofWhat(percent(nearest.share), nearest.name)}</p>}
      {facts.among && <p className="text-ink-2">{told}: <bdi className="font-medium text-ink">{say(facts.among.value)}</bdi></p>}
      {shade && facts.shade !== null && (shade.of === "change"
        ? (
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3">
            <p className="col-span-3 text-ink-3">{shade.label}</p>
            {[{ name: facts.name, shade: facts.shade, gained: facts.gained }, ...(nearest ? [nearest] : []), { name: top.name, ...facts.whole }].map((each, index) => each.shade !== null && (
              <div key={index} className={cn("contents", index ? "text-ink-2" : "font-medium text-ink")}>
                <span className="truncate">{each.name}</span>
                <bdi className="text-end">{sayShade(each.shade)}</bdi>
                <bdi className="text-end">{each.gained !== null && signed(each.gained, say)}</bdi>
              </div>
            ))}
          </div>
        )
        : <p className="text-ink-2">{facts.inside && (shade.of ?? "average") === "average" ? t.onAverage(shade.label) : shade.label} <bdi className="font-medium text-ink">{sayShade(facts.shade)}</bdi></p>)}
      {facts.inside > 0 && <p className="text-ink-3">{count(facts.inside)}</p>}
    </div>
  );
}

/** The figures of what's in the frame: its parts, or every single one in it whatever it's in. Of some of the colours, only those. */
function TileFigures({ label, tree, root, shade, among, told, say, percent, sayShade }: Sayings & { label: string; tree: Tree; root: number; shade?: TreemapShade; among: Among | null; told: string }) {
  const t = useWords({ amount: amountWord, nameOfPart, onAverage, oneByOne, share: shareWord, whatIsListed, whatsInIt, whereItIs });
  const [chosen, setChosen] = useState<"parts" | "each" | null>(null);
  const { kids, names, value, parent, gained } = tree;
  const deep = kids[root].some((kid) => kids[kid].length);
  const listed = deep ? (chosen ?? (among ? "each" : "parts")) : "parts";
  const rows = useMemo(() => {
    const all: number[] = [];
    const add = (index: number) => (kids[index].length ? kids[index].forEach(add) : all.push(index));
    if (listed === "each") add(root);
    return (listed === "each" ? all : kids[root]).filter((index) => value[index] > 0 && (!among || among.value[index] > 0));
  }, [tree, root, among, listed]);
  const where = useMemo(() => {
    const said = new Map<number, string>();
    const way = (index: number): string => {
      if (index === root || index < 0) return "";
      let words = said.get(index);
      if (words === undefined) said.set(index, (words = `${parent[index] === root ? "" : `${way(parent[index])} / `}${names[index]}`));
      return words;
    };
    return way;
  }, [tree, root]);
  const amount = (index: number) => (among ? among.value[index] : value[index]);
  const whole = among ? among.value[root] : value[root];
  const color = (index: number) => (tree.shade[index] === tree.shade[index] ? tree.shade[index] : Number.NEGATIVE_INFINITY);
  const average = (shade?.of ?? "average") === "average" && rows.some((index) => kids[index].length);
  const columns: FiguresColumn[] = [
    { name: t.nameOfPart, by: (row) => names[rows[row]] },
    ...(listed === "each" ? [{ name: t.whereItIs, by: (row: number) => where(parent[rows[row]]), words: true }] : []),
    { name: among && listed === "parts" ? told : t.amount, by: (row) => amount(rows[row]) },
    { name: t.share, by: (row) => amount(rows[row]) },
    ...(shade ? [{ name: average ? t.onAverage(shade.label) : shade.label, by: (row: number) => color(rows[row]) }] : []),
    ...(gained ? [{ name: "±", by: (row: number) => gained[rows[row]] }] : []),
  ];
  return (
    <>
      {deep && (
        <div role="group" aria-label={t.whatIsListed} className="mt-2 flex flex-wrap gap-0.5 text-small">
          {([["parts", t.whatsInIt], ["each", t.oneByOne]] as const).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={listed === id} onClick={() => setChosen(id)} className="focus-ring press relative h-control-sm cursor-pointer rounded-control px-2 text-ink-2 hover:text-ink aria-pressed:bg-surface-3 aria-pressed:text-ink touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2">{name}</button>
          ))}
        </div>
      )}
      <Figures
        key={listed}
        label={`${label} ${names[root]}${among ? `, ${told}` : ""}`}
        columns={columns}
        sort={listed === "each" ? 2 : 1}
        count={rows.length}
        row={(row) => {
          const index = rows[row];
          return [names[index], ...(listed === "each" ? [where(parent[index])] : []), say(amount(index)), percent(whole ? amount(index) / whole : 0), ...(shade ? [tree.shade[index] === tree.shade[index] ? sayShade(tree.shade[index]) : "–"] : []), ...(gained ? [signed(gained[index], say)] : [])];
        }}
      />
    </>
  );
}

/**
 * Sizes within sizes, each as large as it is, thousands of them at once. Press
 * one and it grows until it fills the frame, with everything that's in it; the
 * path over it goes back. Drag over the colours to look at only some of them,
 * and the path says how much that is. When the figures change the tiles stay
 * where they are and only grow or shrink.
 */
export function Treemap({ label, items, name, shade, format, figure = "value", path: chosen, defaultPath = "", onPathChange, range: chosenRange, defaultRange = null, onRangeChange, onPick, height = 420, controls = true, className }: TreemapProps) {
  const { locale } = useSettings();
  const t = useWords({ allOfIt, breadcrumbs, inSoMany, manyIn, noFigures, ofAll, ofWhat, onAverage, orLess, orMore, remove, steppedInto, tilesHow, tilesKeys });
  const say = format ?? ((value: number) => numberFormat(locale, { maximumSignificantDigits: 3 }).format(value));
  const sayShade = shade?.format ?? ((value: number) => numberFormat(locale, { maximumSignificantDigits: 3 }).format(value).replace("-", "−"));
  const percent = (share: number) => (share > 0 && share < 0.01 ? `<${numberFormat(locale, { style: "percent" }).format(0.01)}` : numberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share));
  const [ownPath, setPath] = useState(defaultPath);
  const [ownRange, setRange] = useState<ShadeRange | null>(defaultRange);
  const tree = useMemo(() => {
    const made = items?.length ? treeOf(name ?? t.allOfIt, items, shade?.of) : null;
    return made?.value[0] ? made : null;
  }, [items, name, shade?.of, t.allOfIt]);
  // What's no longer there is whatever it was in.
  let asked = chosen ?? ownPath;
  while (asked && tree && !tree.at.has(asked)) asked = asked.includes("/") ? asked.slice(0, asked.lastIndexOf("/")) : "";
  const root = tree?.at.get(asked) ?? 0;
  const go = (id: string) => {
    setPath(id);
    onPathChange?.(id);
  };
  const range = shade ? (chosenRange === undefined ? ownRange : chosenRange) : null;
  const look = (next: ShadeRange | null) => {
    setRange(next);
    onRangeChange?.(next);
  };
  const [least, most] = range ?? [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  const among = useMemo(() => (tree && range ? amongOf(tree, [least, most]) : null), [tree, range === null, least, most]);
  const told = !range ? "" : most === Number.POSITIVE_INFINITY ? t.orMore(sayShade(least)) : least === Number.NEGATIVE_INFINITY ? t.orLess(sayShade(most)) : `${sayShade(least)} – ${sayShade(most)}`;

  const ends = useMemo((): readonly [number, number] => {
    if (!shade || !tree) return [0, 1];
    const [low, high] = shade.from === undefined || shade.to === undefined ? reach(tree) : [0, 1];
    const [from, to] = [shade.from ?? low, shade.to ?? high];
    if (shade.middle === undefined) return [from, to > from ? to : from + 1];
    // As far one way as the other, or a small loss would look like a large gain.
    const far = Math.max(Math.abs(from - shade.middle), Math.abs(to - shade.middle)) || 1;
    return [shade.middle - far, shade.middle + far];
  }, [tree, shade?.from, shade?.to, shade?.middle]);
  const shading = useMemo(() => (shade ? { split: shade.middle !== undefined, share: (value: number) => (value - ends[0]) / (ends[1] - ends[0]) } : null), [shade === undefined, shade?.middle, ends[0], ends[1]]);
  const under = (index: number) => (figure === "value" || !tree ? (tree ? say(tree.value[index]) : "") : tree.shade[index] === tree.shade[index] ? sayShade(tree.shade[index]) : "");

  const latest: TreemapOf = {
    tree, root: asked, shade: shading, among, figure: under, onRoot: go, onPick,
    onClear() {
      if (range) look(null);
      return range !== null;
    },
  };
  const standing = useWorks<TreemapOf, TreemapFacts, Works>(createTreemap, latest, { life: null, anew: `${locale} ${figure}`, again: useMemo(() => ({}), [tree, asked, shading, among]) });
  const { works } = standing;

  /** Before there's a browser it's drawn as if it were 640 wide, and its names are in per cents of that. How high it'll be is only known when it's told. */
  const [first] = useState(() => {
    if (!tree || height === "fill") return "";
    const wide = (text: string, font: string) => text.length * (LETTER[/ (\d+)px/.exec(font)![1]] ?? 7);
    const cut = (text: string, font: string, room: number) => (wide(text, font) <= room ? text : room < 40 ? "" : `${text.slice(0, Math.floor(room / wide("n", font)) - 2).trimEnd()}…`);
    const tiles = tilesOf({ tree, root, width: 640, height, head: HEAD });
    return labelsHtml(namingOf(tree, root, tiles, under, { wide, cut }).slice(0, 60).map(({ index, text, after, size, head }) => ({ key: tree.ids[index], text, after, kind: `tile ${head ? "head" : size}`, left: `calc(${((tiles.boxes[index * 4] / 640) * 100).toFixed(2)}% + ${tiles.state[index] === NAMED ? 5 : 6}px)`, top: `${(tiles.boxes[index * 4 + 1] + (head ? 2 : 3)).toFixed(1)}px` })));
  });

  const sayings = { say, percent, sayShade };
  const whole = (count: number) => numberFormat(locale).format(count);
  const way: number[] = [];
  if (tree) for (let at = root; at >= 0; at = tree.parent[at]) way.unshift(at);

  return (
    <Shell
      className={cn("bisel-tiles", className)}
      label={label}
      keys={t.tilesKeys}
      standing={standing}
      height={height}
      plot={{ start: 0, end: 0, top: 0, bottom: 0 }}
      plain={false}
      html={first}
      onLeave={() => works?.leave()}
      card={(facts) => <Card facts={facts} shade={shade} top={{ name: tree?.names[root] ?? "", all: root === 0 }} told={told} {...sayings} />}
      aloud={(facts) => {
        if (!works?.keyed) return "";
        const gain = facts.gained === null ? "" : `, ${signed(facts.gained, say)}`;
        return [
          `${facts.name}: ${say(facts.value)}`,
          root ? t.ofWhat(percent(facts.share), tree?.names[root] ?? "") : t.ofAll(percent(facts.share)),
          shade && facts.shade !== null ? `${facts.inside && (shade.of ?? "average") === "average" ? t.onAverage(shade.label) : shade.label} ${sayShade(facts.shade)}${gain}` : "",
          facts.among ? `${told} ${say(facts.among.value)}` : "",
          facts.inside ? t.manyIn(whole(facts.inside)) : "",
        ].filter(Boolean).join(", ");
      }}
      table={() => tree && <TileFigures label={label} tree={tree} root={root} shade={shade} among={among} told={told} {...sayings} />}
      head={controls && tree && (
        <div className="mb-2 flex min-h-7 items-end justify-between gap-x-4 gap-y-1.5 text-small @max-[40rem]:flex-wrap">
          <div role="group" aria-label={t.breadcrumbs} className="-ms-1.5 flex min-w-0 items-center @max-[40rem]:w-full @max-[40rem]:flex-wrap">
            {way.map((index, order) => {
              const here = order === way.length - 1;
              return (
                <span key={tree.ids[index]} className="inline-flex min-w-0 items-center">
                  {order > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-ink-3 rtl:-scale-x-100" />}
                  <button type="button" aria-current={here || undefined} disabled={here} onClick={() => go(tree.ids[index])} className={cn("focus-ring relative inline-flex h-6 min-w-0 items-center rounded-mark px-1.5 touch:before:absolute touch:before:-inset-y-2.5 touch:before:inset-x-0", here ? "font-medium text-ink" : "press cursor-pointer text-ink-2 hover:bg-surface-3 hover:text-ink")}><span className="truncate">{tree.names[index]}</span></button>
                </span>
              );
            })}
            {among
              ? (
                <button type="button" aria-label={t.remove(told)} onClick={() => look(null)} className="group focus-ring relative inline-flex h-6 shrink-0 cursor-pointer items-center gap-x-1 rounded-mark px-1 whitespace-nowrap text-ink-2 tabular-nums touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2">
                  <bdi className="font-medium text-ink">{t.ofWhat(say(among.value[root]), say(tree.value[root]))}</bdi>
                  <bdi className="hidden @min-[52rem]:inline">{t.inSoMany(whole(among.inside[root]), whole(tree.inside[root]))}</bdi>
                  <X aria-hidden className="size-3 shrink-0 text-ink-3 group-hover:text-ink" />
                </button>
              )
              : <bdi className="ms-0.5 shrink-0 text-ink-3 tabular-nums">{say(tree.value[root])}{figure === "shade" && under(root) && <span className="ms-1.5 text-ink-2">{under(root)}</span>}</bdi>}
          </div>
          {shade && shading && <Shades label={shade.label} tree={tree} root={root} split={shading.split} share={shading.share} works={works} say={sayShade} ends={ends} range={range} told={told} onRange={look} />}
        </div>
      )}
      inside={
        <>
          {!tree && items && <p className="absolute inset-0 grid place-items-center text-small">{t.noFigures}</p>}
          <p role="status" className="sr-only">{asked && tree ? t.steppedInto(tree.names[root]) : ""}</p>
        </>
      }
      controls={controls ? <p className="min-w-0 flex-1 text-ink-3">{way.length === 1 && tree?.kids[0].some((kid) => tree.kids[kid].length) ? t.tilesHow : ""}</p> : undefined}
    />
  );
}
