"use client";

import { useMemo, useState, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import { numberFormat } from "../lib/intl.js";
import { Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { Figures } from "../lib/plot/flow/figures.js";
import { kindColor } from "../lib/plot/ink.js";
import { tiesOf, wayBetween, type Ties, type WebLink, type WebNode } from "../lib/plot/shapes/ties.js";
import { createWeb, type WebFacts, type WebOf, type WebWorks } from "../lib/plot/shapes/web.js";
import { inSteps, letGo, nameOfPart, noWayThere, stepsFrom, strongestTie, tiedTo, tiesHow, tiesKeys, tiesSecond, whatItIs } from "../lib/say.js";

import { Button } from "./button.js";
import { useSettings, useWords } from "./provider.js";

export type { WebLink, WebNode };

export type WebProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** Whatever is tied. The colour is its `kind` and the disc its `size`, or without one how many it's tied to. */
  nodes: readonly WebNode[];
  /** What's tied to what, by id. The more its `weight`, the thicker the line and the closer they stand. */
  links: readonly WebLink[];
  /** What the kinds are called. Up to eight have a colour of their own. Pressing one picks out all that are of it. */
  kinds?: readonly string[];
  /** Those that stay picked out, by id, in the order they were pressed. With two or more, the shortest way from one to the next is drawn, and said under it. */
  kept?: readonly string[];
  defaultKept?: readonly string[];
  /** Told when one is pressed or let go of. The last one pressed is the last. */
  onKeptChange?: (kept: string[]) => void;
  /** Where they begin before they're pulled into place. The same number is always the same picture; another may untangle a knot. */
  seed?: number;
  /** The most names that stand beside their discs at rest, the largest first. Closer there are more of them. */
  labels?: number;
  /** How strong a tie is, in words. */
  format?: (weight: number) => string;
  /** Of the web, or "fill" for as high as what it's in. */
  height?: number | "fill";
  /** The kinds over it, and under it the way between those that are kept and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: readonly never[] = [];
const nameOf = ({ nodes }: Ties, node: number) => nodes[node].name ?? nodes[node].id;

/** Through all of them, one after the other. Nothing at all as soon as there's no way from one to the next. */
function wayThrough(ties: Ties, kept: readonly string[]): { nodes: number[]; ties: number[] } {
  const stops = kept.flatMap((id) => ties.at.get(id) ?? []);
  const way = { nodes: stops.slice(0, 1), ties: [] as number[] };
  if (stops.length < 2) return { nodes: [], ties: [] };
  for (let at = 1; at < stops.length; at += 1) {
    const next = wayBetween(ties, stops[at - 1], stops[at]);
    if (!next.nodes.length) return { nodes: [], ties: [] };
    way.nodes.push(...next.nodes.slice(1));
    way.ties.push(...next.ties);
  }
  return way;
}

/**
 * What's tied to what, with no first and no last. The ties pull and everything
 * pushes, until those that belong together stand together; then it's still.
 * Point at one for whoever it's tied to. Press two, and it finds the shortest
 * way from one to the other.
 */
export function Web({ label, nodes, links, kinds = NONE, kept: chosenKept, defaultKept = NONE, onKeptChange, seed = 1, labels = 14, format, height = 440, controls = true, className }: WebProps) {
  const { locale } = useSettings();
  const t = useWords({ inSteps, letGo, nameOfPart, noWayThere, stepsFrom, strongestTie, tiedTo, tiesHow, tiesKeys, tiesSecond, whatItIs });
  const count = (value: number) => numberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  const say = format ?? count;
  const ties = useMemo(() => tiesOf(nodes, links), [nodes, links]);
  const [mineKept, setMine] = useState<readonly string[]>(defaultKept);
  const kept = chosenKept ?? mineKept;
  const way = useMemo(() => wayThrough(ties, kept), [ties, kept]);
  const [lit, setLit] = useState<number | null>(null);
  const keep = (next: string[]) => {
    setMine(next);
    onKeptChange?.(next);
  };
  const latest: WebOf = { ties, seed, kept, way, lit, names: labels, onKeep: keep, onPass: () => standing.onPass() };
  const standing = useWorks<WebOf, WebFacts, WebWorks>(createWeb, latest, { life: null, anew: locale, again: useMemo(() => ({}), [ties, seed, kept, lit, labels, label]) });
  const { works } = standing;
  const called = (node: number) => nameOf(ties, node);
  const kindOf = (node: number) => kinds[ties.nodes[node].kind ?? -1] ?? "";
  const last = (facts: WebFacts) => kept.filter((id) => id !== ties.nodes[facts.node]?.id).at(-1);
  const steps = (facts: WebFacts) => {
    const from = last(facts);
    return facts.steps === null || from === undefined || !ties.at.has(from) ? "" : t.stepsFrom(facts.steps, called(ties.at.get(from)!));
  };
  const there = ties.at.size > 0 ? kept.filter((id) => ties.at.has(id)) : [];
  const told = there.length < 2
    ? there.length ? t.tiesSecond(called(ties.at.get(there[0])!)) : t.tiesHow
    : way.nodes.length ? `${way.nodes.map(called).join(" → ")}, ${t.inSteps(way.ties.length)}` : t.noWayThere;

  return (
    <Shell
      className={className}
      plotClass="bisel-web"
      label={label}
      keys={t.tiesKeys}
      standing={standing}
      height={height}
      // On a phone it stands up, and is no taller than it needs to be for that.
      style={height === "fill" ? undefined : { height: `min(${height}px, 128cqw)` }}
      plot={{ start: 0, end: 0, top: 0, bottom: 0 }}
      empty={!nodes.length}
      html=""
      onLeave={() => works?.leave()}
      head={controls && kinds.length > 1 && (
        <div className="mb-1 -ms-1.5 flex flex-wrap gap-x-1 text-small">
          {kinds.map((name, kind) => (
            <button key={name} type="button" aria-pressed={lit === kind} onClick={() => setLit(lit === kind ? null : kind)} className="focus-ring relative flex h-6 min-w-0 cursor-pointer items-center gap-1.5 rounded-control px-1.5 text-ink-2 transition-opacity duration-(--bisel-duration-press) hover:text-ink aria-pressed:text-ink touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2.5" style={{ opacity: lit !== null && lit !== kind ? 0.45 : 1 }}>
              <span aria-hidden className="bisel-kind-dot" style={{ "--kind": kindColor(kind) } as CSSProperties} />
              <span className="truncate">{name}</span>
            </button>
          ))}
        </div>
      )}
      card={(facts) => ties.nodes[facts.node] && (
        <div className="max-w-60 min-w-32 tabular-nums">
          <p className="font-medium text-ink">{called(facts.node)}</p>
          {kindOf(facts.node) && <p className="text-ink-3">{kindOf(facts.node)}</p>}
          <p>{t.tiedTo(count(facts.many))}</p>
          {facts.beside.length > 0 && facts.beside.map(({ node, weight }) => <p key={node} className="flex justify-between gap-3 text-ink-2"><span className="truncate">{called(node)}</span><bdi className="text-ink">{say(weight)}</bdi></p>)}
          {steps(facts) && <p className="mt-0.5 text-ink-3">{steps(facts)}</p>}
        </div>
      )}
      aloud={(facts) => (works?.keyed && ties.nodes[facts.node] ? [
        [called(facts.node), kindOf(facts.node)].filter(Boolean).join(", "),
        `${t.tiedTo(count(facts.many))}${facts.beside.length ? `: ${facts.beside.map(({ node, weight }) => `${called(node)} ${say(weight)}`).join(", ")}` : ""}`,
        steps(facts),
      ].filter(Boolean).join(". ") : "")}
      table={() => (
        <Figures
          label={label}
          columns={[
            { name: t.nameOfPart, by: called },
            ...(kinds.length ? [{ name: t.whatItIs, by: kindOf, words: true }] : []),
            { name: t.tiedTo(""), by: (node) => ties.beside[node].length },
            { name: t.strongestTie, by: (node) => (ties.beside[node].length ? called(ties.beside[node][0].node) : ""), words: true },
          ]}
          sort={kinds.length ? 2 : 1}
          count={ties.nodes.length}
          row={(node) => [called(node), ...(kinds.length ? [kindOf(node)] : []), count(ties.beside[node].length), ties.beside[node].length ? called(ties.beside[node][0].node) : "–"]}
        />
      )}
      controls={controls ? (
        <>
          <Zooms views={works?.views ?? NONE} />
          <p role="status" className={cn("min-w-0 flex-1 @max-[34rem]:order-first @max-[34rem]:basis-full", there.length > 1 ? "text-ink" : "text-ink-3")}>{told}</p>
          {there.length > 0 && <Button size="sm" variant="ghost" onClick={() => keep([])}>{t.letGo}</Button>}
        </>
      ) : undefined}
    />
  );
}
