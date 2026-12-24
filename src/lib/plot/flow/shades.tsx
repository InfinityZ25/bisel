"use client";

import { useMemo, useRef, type KeyboardEvent, type PointerEvent } from "react";

import { useWords } from "../../../components/provider.js";
import { cn } from "../../cn.js";
import { scaleFrom, scaleTo } from "../../say.js";
import { between } from "../../steps.js";
import { useFacts } from "../dense/shell.js";
import type { Works } from "../dense/stand.js";

import type { ShadeRange, Tree } from "./tiles.js";

/** So many columns stand on the colours. A hand takes them whole, so what it says is the same whoever drags. */
const COLUMNS = 24;
/** Of the drawing, which is stretched: so wide a column, and so high the highest. */
const [WIDE, TALL] = [6, 20];

export type ShadesProps = {
  label: string;
  tree: Tree;
  /** What fills the frame, by number: only that is counted. */
  root: number;
  /** Where the colours begin and end, and where a figure is between them. */
  ends: readonly [number, number];
  share: (value: number) => number;
  split: boolean;
  say: (value: number) => string;
  /** The part of it that's looked at, and that in words. */
  range: ShadeRange | null;
  told: string;
  onRange: (range: ShadeRange | null) => void;
  works: Works<{ shade: number | null }> | null;
};

type Hold = { id: number; mode: "new" | "edge" | "whole"; /** The column under the hand when it took hold, and the edge that stays. */ at: number; from: number; to: number; x: number; finger: boolean; moved: boolean; before: ShadeRange | null };

/**
 * What the colours mean and how much there is of each, by size. Drag over it
 * and only those are looked at; press a column for just that one; take either
 * edge to move it, or what's between them to move both.
 */
export function Shades({ label, tree, root, ends, share, split, say, range, told, onRange, works }: ShadesProps) {
  const t = useWords({ scaleFrom, scaleTo });
  const facts = useFacts(works);
  const hold = useRef<Hold | null>(null);
  const heap = useMemo(() => {
    const bins = new Float64Array(COLUMNS);
    const add = (index: number) => {
      if (tree.kids[index].length) tree.kids[index].forEach(add);
      else if (tree.shade[index] === tree.shade[index]) bins[Math.min(COLUMNS - 1, Math.floor(between(share(tree.shade[index]), 0, 1) * COLUMNS + 1e-6))] += tree.value[index];
    };
    add(root);
    const most = Math.max(1e-12, ...bins);
    return Array.from(bins, (value, index) => (value ? `M${index * WIDE + 0.5} ${TALL}V${(TALL - Math.max(1, (value / most) * TALL)).toFixed(2)}h${WIDE - 1}V${TALL}` : ""));
  }, [tree, root, share]);

  const edge = (column: number) => ends[0] + ((ends[1] - ends[0]) * column) / COLUMNS;
  const [low, high] = range ? [between(share(range[0]), 0, 1), between(share(range[1]), 0, 1)] : [0, 1];
  const columns = [Math.round(low * COLUMNS), Math.round(high * COLUMNS)];
  /** Whatever is past the ends of the colours belongs to the first of them and the last. */
  const take = (from: number, to: number) => {
    const next: ShadeRange | null = from <= 0 && to >= COLUMNS ? null : [from <= 0 ? Number.NEGATIVE_INFINITY : edge(from), to >= COLUMNS ? Number.POSITIVE_INFINITY : edge(to)];
    if (next?.[0] !== range?.[0] || next?.[1] !== range?.[1]) onRange(next);
  };
  const where = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const along = between((event.clientX - box.left) / box.width, 0, 1);
    return { across: box.width, at: (getComputedStyle(event.currentTarget).direction === "rtl" ? 1 - along : along) * COLUMNS };
  };
  const column = (at: number) => Math.min(COLUMNS - 1, Math.floor(at));

  const move = (event: PointerEvent<HTMLElement>) => {
    const held = hold.current;
    if (held?.id !== event.pointerId) return;
    const { at } = where(event);
    if (!held.moved && Math.abs(event.clientX - held.x) < 3) return;
    held.moved = true;
    if (held.mode === "edge") {
      const to = Math.round(at);
      if (to !== held.from) take(Math.min(held.from, to), Math.max(held.from, to));
    } else if (held.mode === "whole") {
      const by = between(Math.round(at - held.at), -held.from, COLUMNS - held.to);
      take(held.from + by, held.to + by);
    } else take(Math.min(column(held.at), column(at)), Math.max(column(held.at), column(at)) + 1);
  };
  const down = (event: PointerEvent<HTMLElement>) => {
    if (event.button || hold.current) return;
    const finger = event.pointerType !== "mouse";
    const { at, across } = where(event);
    const near = ((finger ? 20 : 6) / across) * COLUMNS;
    const [from, to] = columns;
    const edges = range ? [Math.abs(at - from), Math.abs(at - to)] : [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
    const mode = Math.min(...edges) <= near ? "edge" : range && at > from && at < to ? "whole" : "new";
    hold.current = { id: event.pointerId, mode, at, from: mode === "edge" && edges[0] < edges[1] ? to : from, to, x: event.clientX, finger, moved: false, before: range };
    event.currentTarget.setPointerCapture(event.pointerId);
    // A finger may only be on its way down the page.
    if (!finger && mode === "new") take(column(at), column(at) + 1);
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    const held = hold.current;
    if (held?.id !== event.pointerId) return;
    hold.current = null;
    if (held.moved || held.mode === "edge") return;
    // The same column again lets go of it.
    const at = column(held.at);
    if (held.before && columns[1] - columns[0] === 1 && columns[0] === at && held.mode === "whole") onRange(null);
    else take(at, at + 1);
  };
  const cancel = () => {
    if (hold.current?.moved) onRange(hold.current.before);
    hold.current = null;
  };
  const key = (event: KeyboardEvent, which: 0 | 1) => {
    if (event.key === "Escape" && range) onRange(null);
    else {
      const way = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
      const by = { ArrowRight: way, ArrowLeft: -way, ArrowUp: 1, ArrowDown: -1, PageUp: 4, PageDown: -4, Home: -COLUMNS, End: COLUMNS }[event.key];
      if (!by) return;
      const [from, to] = columns;
      if (which) take(from, between(to + by, from + 1, COLUMNS));
      else take(between(from + by, 0, to - 1), to);
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="flex max-w-full shrink-0 items-end gap-x-2 text-caption whitespace-nowrap text-ink-2 tabular-nums @max-[33.75rem]:w-full @max-[33.75rem]:flex-wrap">
      <span className="me-1.5 min-w-0 truncate @max-[33.75rem]:w-full">{label}{range && <bdi className="ms-1 font-medium text-ink">{told}</bdi>}</span>
      <bdi className="text-ink-3">{say(ends[0])}</bdi>
      <span
        data-part={range ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        className="bisel-tiles-scale relative mb-1 block w-36 min-w-20 shrink-20 cursor-crosshair touch-pan-y select-none @max-[33.75rem]:w-auto @max-[33.75rem]:flex-1 touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2.5"
      >
        <svg aria-hidden viewBox={`0 0 ${WIDE * COLUMNS} ${TALL}`} preserveAspectRatio="none" className="block h-5 w-full rtl:-scale-x-100">
          <path d={heap.filter((_, index) => index >= columns[0] && index < columns[1]).join("")} className={range ? "fill-ink-2" : "fill-ink-3/55"} />
          {range && <path d={heap.filter((_, index) => index < columns[0] || index >= columns[1]).join("")} className="fill-ink-3/30" />}
        </svg>
        <span aria-hidden data-split={split || undefined} className="bisel-tiles-ramp block h-1.5 rounded-xs" />
        {range && [[0, low], [high, 1]].map(([from, to]) => to > from && <span key={from} aria-hidden className="absolute bottom-0 h-1.5 bg-surface/80" style={{ insetInlineStart: `${from * 100}%`, width: `${(to - from) * 100}%` }} />)}
        {facts?.shade != null && <span aria-hidden className="absolute -bottom-1 h-3.5 w-0.75 -translate-x-1/2 rounded-full bg-ink ring-2 ring-surface rtl:translate-x-1/2" style={{ insetInlineStart: `${between(share(facts.shade), 0, 1) * 100}%` }} />}
        {([[t.scaleFrom, low, 0], [t.scaleTo, high, 1]] as const).map(([name, share, which]) => (
          <span key={name} role="slider" tabIndex={0} aria-label={`${label}: ${name}`} aria-valuemin={ends[0]} aria-valuemax={ends[1]} aria-valuenow={edge(columns[which])} aria-valuetext={say(edge(columns[which]))} onKeyDown={(event) => key(event, which)} className={cn("bisel-tiles-grip focus-ring absolute -inset-y-0.5", range && "cursor-ew-resize")} style={{ insetInlineStart: `${share * 100}%` }} />
        ))}
      </span>
      <bdi className="text-ink-3">{say(ends[1])}</bdi>
    </div>
  );
}
