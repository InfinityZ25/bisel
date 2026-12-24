"use client";

import { useMemo, useRef, useState } from "react";

import { cn } from "../lib/cn.js";
import { allOfIt, amount as amountWord, andMore, before as beforeWord, closedIt, comesFrom, endsHere, endThere, everyPlace, everyWay, flowHow, flowKeys, flowTap, goesBack, goesTo, keptIt, lessThanBefore, letGoIt, moreThanBefore, nameOfPart, noFigures, ofAll, ofWhat, onlyOf, onlyThis, openedIt, openIt, otherMany, putAllBack, remove, share as shareWord, shutIt, whatIsListed, whereBegins, whereEnds, withoutRounds } from "../lib/say.js";
import { Minus, Plus, X } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { Shell, useWorks } from "../lib/plot/dense/shell.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { Figures, type FiguresColumn } from "../lib/plot/flow/figures.js";
import { endId, modelOf, nameOf, partOf, type FlowNode, type Model } from "../lib/plot/flow/model.js";
import { BAR, endNotes, formOf, namesOf, saidAfter } from "../lib/plot/flow/naming.js";
import { amountIn, beginnings, endAt, everThrough, sizeAt, type FlowLink } from "../lib/plot/flow/network.js";
import { createSankey, layOut, type Sankey as Works, type SankeyFacts, type SankeyOf, type SankeyRow } from "../lib/plot/flow/sankey.js";
import { traceOf } from "../lib/plot/flow/tracing.js";
import { KINDS, kindToken } from "../lib/plot/ink.js";

import { useSettings, useWords } from "./provider.js";

export type { FlowLink, FlowNode };

export type SankeyProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** What flows from where to where, and how much. The places are whatever these name. A link to somewhere before it goes back round the outside. null while they're on their way. */
  links: readonly FlowLink[] | null;
  /** The same for another time, to compare with: what has grown and what has shrunk is drawn on the bands. */
  before?: readonly FlowLink[];
  /** More about some of the places: a name, a group they're `in`, a layer, a tone. In this order they get their colours. */
  nodes?: readonly FlowNode[];
  /** Colours each band by where it began, or by where it ends, in proportion all the way. Grey by default, with a colour for what's traced. */
  colors?: "none" | "from" | "to";
  /** Of the plot, when it lies down. On a phone it stands up, and is as high as it has layers. */
  height?: number;
  /** A value in words. */
  format?: (value: number) => string;
  /** How much fills the height. Give it the most there will be, and one hour can be compared with another. By default it's all there is. */
  whole?: number;
  /** Places that come to less than this share of the whole are drawn together, and open in place. 0 for none. */
  gather?: number;
  /** What's written where some go no further, with how much that is: "13,400 leave". */
  ends?: (amount: string) => string;
  /** What stays traced, in the order it was pressed. A place by its id, a band as "Wind → Grid", and what ends at a place as "Grid →". */
  kept?: string[];
  defaultKept?: string[];
  onKeptChange?: (kept: string[]) => void;
  /** Only what goes through this is drawn, as if nothing else were there. Of several, the second is of what the first left. */
  only?: string[];
  defaultOnly?: string[];
  onOnlyChange?: (only: string[]) => void;
  /** The groups that are open, by name. */
  open?: string[];
  defaultOpen?: string[];
  onOpenChange?: (open: string[]) => void;
  /** The row over the chart and the one under it. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: never[] = [];
/** What goes round comes through again, and then a place has more than there is in all. That's a figure and not a share. */
const WHOLE = 1.0005;
/** Where there's no telling how wide the page is, so many pixels. And where there's none how wide a word is, so much for a letter. */
const GUESS = 860;
const LETTER = { name: 6.7, figure: 6.1 };

const Swatch = ({ token, hatch }: { token: string; hatch?: boolean }) => <span aria-hidden data-hatch={hatch || undefined} className="bisel-flow-swatch size-2 shrink-0 rounded-[2px]" style={{ "--swatch": `var(--bisel-${token})` } as React.CSSProperties} />;

/** What's been kept, or what it's been narrowed down to, with a cross to let go of it. */
const CHIP = "group focus-ring relative inline-flex h-6 min-w-0 cursor-pointer items-center gap-1.5 rounded-mark font-medium text-ink touch:before:absolute touch:before:-inset-x-1.5 touch:before:-inset-y-2";

type Sayings = { say: (value: number) => string; percent: (share: number) => string; change: (share: number) => string };

function Rows({ title, rows, say, percent, change }: Sayings & { title: string; rows: SankeyRow[] }) {
  const t = useWords({ andMore });
  if (!rows.length) return null;
  const shown = rows.length > 5 ? rows.slice(0, 4) : rows;
  return (
    <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 tabular-nums">
      <p className="col-span-3 text-ink-3">{title}</p>
      {shown.map((row) => (
        <div key={row.id} className="contents">
          <span className="truncate text-ink-2">{row.name}</span>
          <bdi className="text-end font-medium text-ink">{say(row.amount)}</bdi>
          <bdi className="min-w-8 text-end text-ink-3">{row.then === null ? percent(row.share) : row.then ? change(row.amount / row.then - 1) : ""}</bdi>
        </div>
      ))}
      {rows.length > shown.length && <p className="col-span-3 text-ink-3">{t.andMore(rows.length - shown.length)}</p>}
    </div>
  );
}

function Card({ facts, ...sayings }: Sayings & { facts: SankeyFacts }) {
  const t = useWords({ comesFrom, endsHere, goesBack, goesTo, ofAll, ofWhat, withoutRounds });
  const { say, percent, change } = sayings;
  const changed = facts.then !== null && facts.then > 0 && <bdi className="ms-1.5 text-ink-2">{change(facts.amount / facts.then - 1)}</bdi>;
  return (
    <div className="max-w-60 min-w-32">
      <p className="font-medium text-ink">{facts.kind === "place" ? facts.name : facts.kind === "end" ? endId(facts.name) : `${facts.from} → ${facts.to}`}</p>
      <p className="tabular-nums"><bdi className="font-semibold text-ink">{say(facts.amount)}</bdi>{changed}<bdi className="ms-1.5 text-ink-2">{t.ofAll(percent(facts.share))}</bdi></p>
      {facts.kind === "place" && facts.once !== null && <p className="text-ink-2 tabular-nums">{t.withoutRounds(say(facts.once))}</p>}
      {facts.ties.map((tie) => (
        <p key={tie.id} className="mt-0.5 flex items-baseline gap-1.5 tabular-nums"><Swatch token={tie.token} /><bdi className="font-medium text-ink">{say(tie.amount)}</bdi><span className="truncate text-ink-2">{t.ofWhat(percent(tie.share), tie.name)}</span></p>
      ))}
      {facts.mix.length > 0 && (
        <div className="mt-1 grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-baseline gap-x-1.5 tabular-nums">
          {facts.mix.map(({ name, token, amount, share }) => (
            <div key={name} className="contents">
              <Swatch token={token} />
              <span className="truncate text-ink-2">{name}</span>
              <bdi className="text-end font-medium text-ink">{say(amount)}</bdi>
              <bdi className="min-w-8 text-end text-ink-2">{percent(share)}</bdi>
            </div>
          ))}
        </div>
      )}
      {facts.kind === "place" && !facts.told && (
        <div className="bisel-flow-more">
          <Rows title={t.comesFrom} rows={facts.into} {...sayings} />
          <Rows title={t.goesTo} rows={facts.out} {...sayings} />
          {facts.ends > 0 && <p className="mt-1.5 flex justify-between gap-2 tabular-nums"><span className="text-ink-2">{t.endsHere}</span><span><bdi className="font-medium text-ink">{say(facts.ends)}</bdi><bdi className="ms-2 inline-block min-w-8 text-end text-ink-3">{percent(facts.ends / facts.amount)}</bdi></span></p>}
        </div>
      )}
      {facts.kind === "band" && (
        <div className="text-ink-2 tabular-nums">
          <p>{t.ofWhat(percent(facts.ofFrom), facts.from)}</p>
          <p>{t.ofWhat(percent(facts.ofTo), facts.to)}</p>
          {facts.back && <p className="text-ink-3">{t.goesBack}</p>}
        </div>
      )}
      {facts.kind === "end" && <p className="text-ink-2 tabular-nums">{t.ofWhat(percent(facts.ofPlace), facts.name)}</p>}
    </div>
  );
}

type Listed = "begins" | "ends" | "places" | "ways";
/** The figures, of whatever has been kept: where that begins, where it ends, or how much of it is in each place and each band. What has none of it is left out. */
function FlowFigures({ label, model, kept, say, percent, change }: Sayings & { label: string; model: Model; kept: readonly string[] }) {
  const t = useWords({ allOfIt, amount: amountWord, before: beforeWord, comesFrom, everyPlace, everyWay, goesTo, nameOfPart, share: shareWord, whatIsListed, whereBegins, whereEnds });
  const [chosen, setChosen] = useState<Listed | null>(null);
  const { network, now, names } = model;
  const { trace, parts } = useMemo(() => {
    const parts = kept.flatMap((id) => {
      const part = partOf(model, id);
      return part ? [{ id, token: "", part }] : [];
    });
    return { parts, trace: traceOf(model, null, null, parts) };
  }, [model, kept.join("\n")]);
  // Of something that ends there, what's asked is where it came from. Of anything else, where it went.
  const about = trace ? parts : model.only.slice(-1).flatMap(({ id }) => partOf(model, id) ?? []).map((part) => ({ part }));
  const listed = chosen ?? (!about.length ? "ways" : about.every(({ part }) => "end" in part || ("place" in part && !network.out[part.place].length)) ? "begins" : "ends");
  const rows = useMemo(() => {
    const amounts = trace?.amounts ?? now;
    const was = trace?.then ?? model.then;
    const all = beginnings(network, now).reduce((sum, each) => sum + each, 0);
    const least = (trace ? trace.of : all) * 1e-6;
    // What stops at a place on the way has ended as well.
    const endOf = (some: ArrayLike<number>, place: number) => (network.out[place].length ? Math.max(0, network.into[place].reduce((sum, band) => sum + some[band], 0) - network.out[place].reduce((sum, band) => sum + some[band], 0)) : sizeAt(network, some, place));
    const found = listed === "ways"
      ? Array.from(network.from, (from, band) => ({ name: names[from], to: names[network.to[band]], amount: amounts[band], all: now[band], then: was?.[band] ?? 0 }))
      : network.ids.flatMap((_, place) => {
        const of = (some: ArrayLike<number>) => (listed === "places" ? sizeAt(network, some, place) : listed === "begins" ? beginnings(network, some)[place] : endOf(some, place));
        if (listed === "begins" && !(beginnings(network, now)[place] > 0)) return [];
        if (listed === "ends" && network.out[place].length && !endAt(network, now, place)) return [];
        return [{ name: names[place], to: "", amount: of(amounts), all: of(now), then: was ? of(was) : 0 }];
      });
    return found.filter((row) => row.amount > least || row.then > least);
  }, [model, trace, listed]);
  const whole = trace ? trace.share * model.whole : model.whole;
  const compared = Boolean(model.then);
  const columns: FiguresColumn[] = [
    { name: listed === "ways" ? t.comesFrom : t.nameOfPart, by: (row) => rows[row].name },
    ...(listed === "ways" ? [{ name: t.goesTo, by: (row: number) => rows[row].to, words: true }] : []),
    { name: parts.length === 1 ? nameOf(model, parts[0].part) : t.amount, by: (row) => rows[row].amount },
    ...(compared ? [{ name: t.before, by: (row: number) => rows[row].then }, { name: "±", by: (row: number) => rows[row].amount - rows[row].then }] : [{ name: t.share, by: (row: number) => rows[row].amount }]),
    ...(trace ? [{ name: t.allOfIt, by: (row: number) => rows[row].all }] : []),
  ];
  return (
    <>
      <div role="group" aria-label={t.whatIsListed} className="mt-2 flex flex-wrap gap-0.5 text-small">
        {([["begins", t.whereBegins], ["ends", t.whereEnds], ["places", t.everyPlace], ["ways", t.everyWay]] as const).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={listed === id} onClick={() => setChosen(id)} className="focus-ring press relative h-control-sm cursor-pointer rounded-control px-2 text-ink-2 hover:text-ink aria-pressed:bg-surface-3 aria-pressed:text-ink touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2">{name}</button>
        ))}
      </div>
      <Figures
        key={listed}
        label={label}
        columns={columns}
        sort={listed === "ways" ? 2 : 1}
        count={rows.length}
        row={(index) => {
          const { name, to, amount, all, then } = rows[index];
          return [name, ...(listed === "ways" ? [to] : []), say(amount), ...(compared ? [say(then), then ? change(amount / then - 1) : ""] : [percent(whole ? Math.min(1, amount / whole) : 0)]), ...(trace ? [say(all)] : [])];
        }}
      />
    </>
  );
}

/**
 * Where it all goes, from where it began to where it ends up. Point at a place
 * or a band and what goes through it is followed all the way back and all the
 * way on, in proportion, with the figures of just that part. Press to keep it,
 * and go on from there; press several to compare them, or have only that drawn.
 */
export function Sankey({ label, links, before, nodes = NONE, colors = "none", height = 420, format, whole, gather = 0.012, ends, kept: chosen, defaultKept = NONE, onKeptChange, only: narrowed, defaultOnly = NONE, onOnlyChange, open: opened, defaultOpen = NONE, onOpenChange, controls = true, className }: SankeyProps) {
  const { locale } = useSettings();
  const t = useWords({ closedIt, comesFrom, endsHere, endThere, flowHow, flowKeys, flowTap, goesTo, keptIt, lessThanBefore, letGoIt, moreThanBefore, noFigures, ofAll, ofWhat, onlyOf, onlyThis, openedIt, openIt, otherMany, putAllBack, remove, shutIt, withoutRounds });
  const say = format ?? ((value: number) => numberFormat(locale, { maximumSignificantDigits: 3 }).format(value));
  const percent = (share: number) => (share > 0 && share < 0.01 ? `<${numberFormat(locale, { style: "percent" }).format(0.01)}` : numberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share));
  const change = (share: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: Math.abs(share) < 0.1 ? 1 : 0, signDisplay: "exceptZero" }).format(share).replace("-", "−");

  const [ownKept, setKept] = useState<string[]>(defaultKept);
  const [ownOnly, setOnly] = useState<string[]>(defaultOnly);
  const [ownOpen, setOpen] = useState<string[]>(defaultOpen);
  const [moved, setMoved] = useState(false);
  const kept = chosen ?? ownKept;
  const only = narrowed ?? ownOnly;
  const open = opened ?? ownOpen;
  const keep = (next: string[]) => {
    setKept(next);
    onKeptChange?.(next);
  };
  const narrow = (next: string[]) => {
    setOnly(next);
    onOnlyChange?.(next);
  };
  const toggle = (id: string) => {
    const next = open.includes(id) ? open.filter((each) => each !== id) : [...open, id];
    setOpen(next);
    onOpenChange?.(next);
  };

  // What was there before says which of the small ones are together, and which way round a loop goes.
  const last = useRef<Model | null>(null);
  const some = (list?: readonly FlowLink[] | null) => list?.some(({ value }) => value > 0 && value < Number.POSITIVE_INFINITY);
  const model = useMemo(() => (links && (some(links) || some(before)) ? modelOf({ links, before, nodes, gather, open, only, others: t.otherMany, was: last.current }) : null), [links, before, nodes, gather, open.join("\n"), only.join("\n"), t.otherMany]);
  if (typeof window !== "undefined") last.current = model;

  /** Whoever is kept has the first colour that was free, for as long as it's kept. */
  const slots = useRef(new Map<string, string>());
  const tokens = new Map([...slots.current].filter(([id]) => kept.includes(id)));
  for (const id of kept) if (!tokens.has(id)) tokens.set(id, Array.from({ length: KINDS }, (_, kind) => kindToken(kind)).find((token) => ![...tokens.values()].includes(token)) ?? kindToken(KINDS));
  if (typeof window !== "undefined") slots.current = tokens;

  const endWords = ends ?? t.endThere;
  /** What can be known before there's a browser: how high everything stands, and nearly how wide its name is. */
  const [first] = useState(() => {
    if (!model) return { html: "", layers: 3, order: undefined };
    const wide = (text: string, figure: boolean) => text.length * (figure ? LETTER.figure : LETTER.name);
    const share = (place: number) => percent(model.whole ? model.ever[place] / model.whole : 0);
    const widest = (place: number) => ({ value: say(model.network.size[place]), share: percent(1), long: t.ofAll(share(place)) });
    const form = formOf(model, widest, wide, GUESS);
    const plan = layOut(model, { room: height, upright: false, form, whole: only.length ? undefined : whole });
    const { names, margins } = namesOf({ plan, model, upright: false, form, length: GUESS, widest, wide, cut: (text) => text, opens: (layer) => model.network.ids.some((id, place) => plan.layer[place] === layer && (model.groups.has(id) || model.clusters[place] >= 0)) });
    const from = (place: number, pixels: number) => `calc(${(margins.before + pixels).toFixed(1)}px + (100% - ${Math.ceil(margins.before + margins.after + BAR)}px) * ${(plan.layer[place] / Math.max(1, plan.layers - 1)).toFixed(4)})`;
    const stopping = model.then ? [] : model.network.ids.flatMap((_, place) => {
      const amount = endAt(model.network, model.now, place);
      return amount > model.whole * 0.02 && model.network.into[place].length ? [{ place, tall: amount * plan.scale, ways: [endWords(say(amount))] }] : [];
    });
    return {
      layers: plan.layers,
      order: plan.memory,
      html: labelsHtml([
        ...names.map((name) => ({ key: model.network.ids[name.place], text: name.text, after: saidAfter(name, { value: widest(name.place).value, share: share(name.place) }, wide), align: name.align, kind: `flow${name.rows === 1 ? " row" : ""}${plan.layer[name.place] > 0 && plan.layer[name.place] < plan.layers - 1 ? " amid" : ""}`, left: from(name.place, name.along), top: `${(plan.start[name.place] + name.of * plan.size[name.place] + name.across).toFixed(1)}px` })),
        ...endNotes(plan, false, stopping, [], () => 0, wide, GUESS).map((note) => ({ key: endId(model.network.ids[note.place]), text: stopping.find(({ place }) => place === note.place)!.ways[0], align: note.align, kind: "flow leaves", left: from(note.place, BAR + note.along), top: `${(plan.start[note.place] + note.across).toFixed(1)}px` })),
      ]),
    };
  });

  const told: SankeyOf = {
    // Of what's left there may be a tenth, and that has all the room.
    model, colors, whole: only.length ? undefined : whole, kept, tokens, order: first.order, say, sayShare: (share) => (share <= WHOLE ? percent(share) : ""), sayChange: change, ofAll: t.ofAll, ends: endWords, others: t.otherMany,
    onKeep: (id) => keep(kept.includes(id) ? kept.filter((each) => each !== id) : kept.length >= KINDS ? kept : [...kept, id]),
    onOpen: toggle,
    onClear: (all) => {
      if (kept.length) keep(all ? [] : kept.slice(0, -1));
      else if (!all && only.length) narrow(only.slice(0, -1));
      else if (!all && open.length) toggle(open[open.length - 1]);
      else return false;
      return true;
    },
    onMoved: setMoved,
  };
  const standing = useWorks<SankeyOf, SankeyFacts, Works>(createSankey, told, { life: null, anew: locale, again: useMemo(() => ({}), [model, colors, whole, kept.join("\n")]) });
  const { works } = standing;

  const sayings = { say, percent, change };
  const chips = kept.flatMap((id) => {
    const part = model && partOf(model, id);
    if (!model || !part) return [];
    return [{ id, name: nameOf(model, part), amount: say(amountIn(model.network, model.now, part)), share: model.whole ? everThrough(model.network, model.now, part) / model.whole : 0, token: tokens.get(id)! }];
  });
  const groups = model ? [...model.groups].filter(([id, members]) => model.network.at.has(id) || members.some((member) => model.network.at.has(member))) : [];
  const groupName = (id: string) => (nodes.some((node) => node.in === id) ? (nodes.find((node) => node.id === id)?.name ?? id) : t.otherMany(model!.groups.get(id)!.length));

  return (
    <Shell
      className={cn("bisel-flow", className)}
      label={label}
      keys={t.flowKeys}
      standing={standing}
      height={height}
      style={{ "--tall": `${first.layers * 118 + 40}px` } as React.CSSProperties}
      plot={{ start: 0, end: 0, top: 0, bottom: 0 }}
      plain={false}
      cursor="cursor-pointer"
      html={first.html}
      onLeave={() => works?.leave()}
      card={(facts) => <Card facts={facts} {...sayings} />}
      aloud={(facts) => {
        if (!works?.keyed) return "";
        const rows = (title: string, list: SankeyRow[]) => (list.length ? `${title} ${list.slice(0, 3).map((row) => `${row.name} ${say(row.amount)}`).join(", ")}` : "");
        const { news } = facts;
        const done = news && (news.kind === "opened" ? t.openedIt(news.count) : { kept: t.keptIt, "let go": t.letGoIt, closed: t.closedIt }[news.kind]);
        const how = facts.then ? `${say(facts.amount)}, ${change(facts.amount / facts.then - 1)}` : say(facts.amount);
        const amount = `${how}, ${t.ofAll(percent(facts.share))}`;
        const about = facts.kind === "band"
          ? [`${facts.from} → ${facts.to}: ${how}, ${t.ofWhat(percent(facts.ofFrom), facts.from)}, ${t.ofWhat(percent(facts.ofTo), facts.to)}`]
          : facts.kind === "end" ? [`${facts.name}: ${t.endsHere} ${amount}`]
          : [`${facts.name}: ${amount}`, facts.once === null ? "" : t.withoutRounds(say(facts.once)), rows(t.comesFrom, facts.into), rows(t.goesTo, facts.out), facts.ends > 0 ? `${t.endsHere} ${say(facts.ends)}` : ""];
        return [done, about[0], ...facts.ties.map((tie) => `${say(tie.amount)}, ${t.ofWhat(percent(tie.share), tie.name)}`), facts.mix.map(({ name, share }) => `${name} ${percent(share)}`).join(", "), ...about.slice(1)].filter(Boolean).join(". ");
      }}
      table={() => model && <FlowFigures label={label} model={model} kept={kept} {...sayings} />}
      head={controls && (
        <div className="mb-2 flex min-h-6 flex-wrap items-center gap-x-3.5 gap-y-1.5 text-small">
          {model?.only.map(({ id, name, amount }, index) => (
            <button key={id} type="button" aria-label={t.remove(t.onlyOf(name, say(amount)))} onClick={() => narrow(only.slice(0, index))} className={CHIP}>
              <span className="truncate">{t.onlyOf(name, say(amount))}</span>
              <X aria-hidden className="size-3 shrink-0 text-ink-3 group-hover:text-ink" />
            </button>
          ))}
          {chips.map(({ id, name, amount, share, token }) => (
            <button key={id} type="button" aria-label={t.remove(`${name} ${amount}, ${t.ofAll(percent(share))}`)} onClick={() => told.onKeep(id)} onPointerEnter={(event) => event.pointerType === "mouse" && works?.point(id)} onPointerLeave={() => works?.point(null)} className={CHIP}>
              {/* Alone, it's traced in the colours of what it's made of, and has none itself. */}
              {(colors === "none" || chips.length > 1) && <Swatch token={token} />}
              <span className="truncate">{name}</span>{" "}
              <bdi className="shrink-0 font-normal text-ink-2 tabular-nums">{amount}, {t.ofAll(percent(share))}</bdi>
              <X aria-hidden className="size-3 shrink-0 text-ink-3 group-hover:text-ink" />
            </button>
          ))}
          {chips.length === 1 && chips[0].share < 0.9995 && <button type="button" onClick={() => { narrow([...only, chips[0].id]); keep([]); }} className="focus-ring press relative -mx-1.5 inline-flex h-6 cursor-pointer items-center rounded-control px-1.5 text-ink-2 hover:bg-surface-3 hover:text-ink touch:before:absolute touch:before:-inset-x-1 touch:before:-inset-y-2">{t.onlyThis}</button>}
          {!chips.length && !only.length && <p className="text-ink-3"><span className="touch:hidden">{t.flowHow}</span><span className="hidden touch:inline">{t.flowTap}</span></p>}
          {before && (
            <p className="ms-auto flex flex-wrap gap-x-3.5 text-caption text-ink-2">
              <span className="inline-flex items-center gap-1.5"><Swatch token="split-6" />{t.moreThanBefore}</span>
              <span className="inline-flex items-center gap-1.5"><Swatch token="split-2" hatch />{t.lessThanBefore}</span>
            </p>
          )}
        </div>
      )}
      inside={
        <>
          {!model && links && <p className="absolute inset-0 grid place-items-center text-small">{t.noFigures}</p>}
          {groups.map(([id]) => {
            const isOpen = model!.open.includes(id);
            return (
              <button key={id} type="button" data-group={id} aria-expanded={isOpen} aria-label={(isOpen ? t.shutIt : t.openIt)(groupName(id))} onClick={() => toggle(id)} className="bisel-flow-open raised press focus-ring absolute grid size-5 cursor-pointer place-items-center rounded-control text-ink-2 before:absolute hover:text-ink">
                {isOpen ? <Minus aria-hidden className="icon-strong size-3" /> : <Plus aria-hidden className="icon-strong size-3" />}
              </button>
            );
          })}
        </>
      }
      controls={controls ? <div className="min-w-0 flex-1">{moved && <button type="button" onClick={() => works?.arrange()} className="focus-ring press -ms-2 inline-flex h-control-sm cursor-pointer items-center rounded-control px-2 text-ink-2 hover:bg-surface-3 hover:text-ink">{t.putAllBack}</button>}</div> : undefined}
    />
  );
}
