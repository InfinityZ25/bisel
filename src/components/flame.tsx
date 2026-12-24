"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "../lib/cn.js";
import { addedUp, callsIt, callsMade, callsThat, everyCall, findCall, flameKeys, foundCalls, idle, inItself, inOrder, itCalls, nameOfCall, next, noCallFound, noFigures, ofAll, ofWhat, previous, shownFrom, shownTo, theRest, timesCalled, whatIsListed, whoCalls, withCalls } from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ChevronDown } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { aroundOf, callersOf, foundOf, mergedOf, outlineOf, profileOf, sumsOf, type Callers, type FlameCall, type FlameColumns, type Profile } from "../lib/plot/flow/calls.js";
import { Figures, type FiguresColumn } from "../lib/plot/flow/figures.js";
import { createFlame, ROW, RULER, type Flame as Works, type FlameFacts, type FlameOf } from "../lib/plot/flow/flame.js";
import { useChartLink, useRange, type ChartLink } from "../lib/plot/hooks.js";
import { KINDS, kindToken } from "../lib/plot/ink.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { decimalsOf, linear, ticksOf } from "../lib/plot/scale.js";
import { Strip } from "../lib/plot/strip.js";

import { IconButton } from "./button.js";
import { SearchInput } from "./input.js";
import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type { FlameCall, FlameColumns };
export type FlameShow = "order" | "added" | "callers";

export type FlameProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** What called what, and for how long: calls with those they made in them, or for tens of thousands a column for each figure. null while they're on their way. */
  calls: readonly FlameCall[] | FlameColumns | null;
  /** A time in words. By default the figures are milliseconds. */
  format?: (time: number) => string;
  /**
   * Each call when it was made ("order"); every way down that was gone more than once as one, the longest first
   * ("added"); or one name with everybody who calls it over it, each as wide as the time it takes on their
   * account, and what it calls itself under it ("callers").
   */
  show?: FlameShow;
  defaultShow?: FlameShow;
  onShowChange?: (show: FlameShow) => void;
  /** The name the callers are of. By default the one that was pressed or looked for last, or else the one with the most time in itself. */
  about?: string;
  defaultAbout?: string;
  onAboutChange?: (about: string) => void;
  /** Part of a name. Those that have it are lit, and it says how much they come to. */
  find?: string;
  defaultFind?: string;
  onFindChange?: (find: string) => void;
  /** Shares what's shown with other charts over the same time: give all of them the same one, from useChartLink. */
  link?: ChartLink;
  /** The most it takes. With more levels than fit, it's moved up and down by dragging, and pressing a call brings what it called into view. */
  height?: number;
  /** All of it, small, under the chart. */
  strip?: boolean;
  /** The row over the chart and the one under it. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

type Sayings = { say: (time: number) => string; percent: (share: number) => string; count: (value: number) => string };

/** In the bars' own tint, with the colour it's made of around it. */
const Swatch = ({ token }: { token?: string }) => <span aria-hidden data-none={!token || undefined} className="bisel-flame-swatch size-2.5 shrink-0 rounded-[3px]" style={token ? ({ "--swatch": `var(--bisel-${token})` } as React.CSSProperties) : undefined} />;

const NAME = "focus-ring cursor-pointer rounded-mark text-ink hover:underline";

/** What each name comes to in the stretch that's shown, or what it has to do with the one in the middle. Point at one and every call of it lights up; press it to look for it, or to have it in the middle. */
function CallFigures({ profile, callers, view, label, say, percent, count, onName, onPoint }: Sayings & { profile: Profile; callers: Callers | null; view: ChartLink["view"]; label: string; onName: (name: number) => void; onPoint: (name: number | null) => void }) {
  const t = useWords({ callsIt, inItself, itCalls, nameOfCall, timesCalled, whatIsListed, withCalls });
  const [from, to] = useRange(view);
  const [side, setSide] = useState(true);
  const sums = useMemo(() => (callers ? [] : sumsOf(profile, from, to)), [profile, callers, from, to]);
  const around = useMemo(() => (callers ? aroundOf(callers, from, to).filter(({ calls }) => calls === side) : []), [callers, side, from, to]);
  const { names } = profile;
  const name = (index: number) => <button key={index} type="button" onClick={() => onName(index)} onPointerEnter={(event) => event.pointerType === "mouse" && onPoint(index)} onPointerLeave={() => onPoint(null)} className={NAME}>{names[index]}</button>;
  if (callers) {
    const columns: FiguresColumn[] = [
      { name: t.nameOfCall, by: (row) => names[around[row].name] },
      { name: names[callers.name], by: (row) => around[row].time },
      { name: "%", by: (row) => around[row].time },
      { name: t.timesCalled, by: (row) => around[row].times },
    ];
    const whole = ((to - from) || 1) * callers.stretch;
    return (
      <>
        <div role="group" aria-label={t.whatIsListed} className="mt-2 flex flex-wrap gap-0.5 text-small">
          {([[true, t.callsIt], [false, t.itCalls]] as const).map(([which, words]) => <button key={words} type="button" aria-pressed={side === which} onClick={() => setSide(which)} className="focus-ring press relative h-control-sm cursor-pointer rounded-control px-2 text-ink-2 hover:text-ink aria-pressed:bg-surface-3 aria-pressed:text-ink touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2">{words}</button>)}
        </div>
        <Figures key={String(side)} label={`${label} ${names[callers.name]}`} columns={columns} sort={1} count={around.length} row={(row) => [name(around[row].name), say(around[row].time), percent(around[row].time / whole), count(around[row].times)]} />
      </>
    );
  }
  const whole = to - from || 1;
  const columns: FiguresColumn[] = [
    { name: t.nameOfCall, by: (row) => names[sums[row].name] },
    { name: t.inItself, by: (row) => sums[row].self },
    { name: "%", by: (row) => sums[row].self },
    { name: t.withCalls, by: (row) => sums[row].total },
    { name: "%", by: (row) => sums[row].total },
    { name: t.timesCalled, by: (row) => sums[row].times },
  ];
  return <Figures key="all" label={label} columns={columns} sort={1} count={sums.length} row={(row) => [name(sums[row].name), say(sums[row].self), percent(sums[row].self / whole), say(sums[row].total), percent(sums[row].total / whole), count(sums[row].times)]} />;
}

/** What each colour is, and how much of the time that's shown was spent in it. With nobody at work it comes to all of it. */
function Kinds({ profile, drawn, view, find, percent, onFind }: Pick<Sayings, "percent"> & { profile: Profile; /** Whose colours are to be seen, when that's more than what is counted. */ drawn: Profile; view: ChartLink["view"]; find: string; onFind: (kind: string) => void }) {
  const t = useWords({ idle, theRest });
  const [from, to] = useRange(view);
  const { kinds, kindOf } = profile;
  const [shares, others, nobody] = useMemo(() => {
    const shares = new Float64Array(kinds.length);
    let [others, all] = [0, 0];
    for (const { name, self } of sumsOf(profile, from, to)) {
      const share = self / (to - from || 1);
      all += share;
      if (kindOf[name] >= 0 && kindOf[name] < KINDS) shares[kindOf[name]] += share;
      else others += share;
    }
    return [shares, others, 1 - all];
  }, [profile, from, to]);
  const seen = useMemo(() => {
    const seen = new Uint8Array(kinds.length);
    for (let call = 0; call < drawn.name.length; call += 1) if (kindOf[drawn.name[call]] >= 0) seen[kindOf[drawn.name[call]]] = 1;
    return seen;
  }, [drawn]);
  if (!kinds.length) return null;
  // Around one name, all of one kind is no news.
  const counted = drawn === profile || !shares.some((share) => share > 0.9995);
  return (
    <div className="-mx-1.5 mt-2 flex flex-wrap items-center gap-y-1 text-caption tabular-nums">
      {kinds.slice(0, KINDS).map((name, kind) => {
        const on = find === name;
        return seen[kind] > 0 && (
          <button key={name} type="button" aria-pressed={on} onClick={() => onFind(on ? "" : name)} className="focus-ring press relative inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-mark px-1.5 text-ink-2 hover:bg-surface-3 hover:text-ink aria-pressed:bg-surface-3 aria-pressed:text-ink touch:before:absolute touch:before:-inset-y-2.5 touch:before:inset-x-0">
            <Swatch token={kindToken(kind)} />
            {name}
            {counted && (shares[kind] > 0 || drawn === profile) && <bdi className="text-ink-3">{percent(shares[kind])}</bdi>}
          </button>
        );
      })}
      {([[t.theRest, others, "chart-2"], [t.idle, nobody, undefined]] as const).map(([name, share, token]) => share > 0.0005 && (
        <span key={name} className="inline-flex h-6 items-center gap-1.5 px-1.5 text-ink-2"><Swatch token={token} />{name}<bdi className="text-ink-3">{percent(share)}</bdi></span>
      ))}
    </div>
  );
}

/**
 * Time spent inside time: a row for each level, who called over what was
 * called. Press a call and it fills the width, press it again and it goes back.
 * Look for a name and every call of it lights up, wherever it is, with what
 * they come to; have them all added up, and each slides to its place among
 * those made the same way; or ask who calls one of them, and it stands in the
 * middle with all of those over it.
 */
export function Flame({ label, calls, format, show: chosen, defaultShow = "order", onShowChange, about: middle, defaultAbout, onAboutChange, find: sought, defaultFind = "", onFindChange, link, height = 460, strip = true, controls = true, className }: FlameProps) {
  const { locale } = useSettings();
  const t = useWords({ addedUp, callsMade, callsThat, everyCall, findCall, flameKeys, foundCalls, inItself, inOrder, next, noCallFound, noFigures, ofAll, ofWhat, previous, shownFrom, shownTo, whoCalls });
  const number = (value: number, digits: number) => numberFormat(locale, { maximumSignificantDigits: digits }).format(value);
  const time = (value: number, digits = 3) => (value === 0 ? "0 ms" : Math.abs(value) >= 1000 ? `${number(value / 1000, digits)} s` : Math.abs(value) >= 1 ? `${number(value, digits)} ms` : `${number(value * 1000, digits)} µs`);
  const say = format ?? time;
  const count = (value: number) => numberFormat(locale).format(value);
  const percent = (share: number) => (share > 0 && share < 0.001 ? `<${numberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(0.001)}` : numberFormat(locale, { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share));

  const [ownShow, setShow] = useState(defaultShow);
  const [ownAbout, setAbout] = useState<string | null>(defaultAbout ?? null);
  const [ownFind, setFind] = useState(defaultFind);
  const show = chosen ?? ownShow;
  const about = middle ?? ownAbout;
  const find = sought ?? ownFind;
  /** The last one that was pressed, by number: two of different kinds may have the same name. */
  const pressed = useRef(-1);
  const seek = (text: string) => {
    pressed.current = -1;
    setAbout(null);
    setFind(text);
    onFindChange?.(text);
  };
  const profile = useMemo(() => {
    const made = calls && ("depth" in calls ? calls.name.length : calls.length) ? profileOf(calls) : null;
    return made?.name.length ? made : null;
  }, [calls]);
  // Adding up is only worth doing once somebody asks, and then it's kept.
  const merged = useMemo(() => (profile && show === "added" ? mergedOf(profile) : null), [profile, show]);
  const match = useMemo(() => {
    const text = find.trim().toLocaleLowerCase(locale);
    if (!profile || !text) return null;
    return Uint8Array.from(profile.names, (name, index) => Number(name.toLocaleLowerCase(locale).includes(text) || profile.kinds[profile.kindOf[index]]?.toLocaleLowerCase(locale) === text));
  }, [profile, find, locale]);
  const callers = useMemo(() => {
    if (!profile || show !== "callers") return null;
    const { names, from, to } = profile;
    const sums = sumsOf(profile, from, to);
    const most = (some: typeof sums, by: "self" | "total") => some.reduce<(typeof sums)[number] | null>((best, sum) => (best && best[by] >= sum[by] ? best : sum), null)?.name;
    const at = names[pressed.current] === about ? pressed.current : most(sums.filter(({ name }) => names[name] === about), "total");
    return callersOf(profile, at ?? most(sums.filter(({ name }) => match?.[name]), "total") ?? most(sums, "self") ?? 0);
  }, [profile, show, about, match]);
  const shown = callers?.profile ?? merged?.profile ?? profile;
  const found = useMemo(() => (profile && match ? foundOf(profile, match) : null), [profile, match]);

  const own = useChartLink();
  const { view } = link ?? own;
  const [owner] = useState(() => ({}));
  useIsomorphicLayoutEffect(() => {
    if (!profile) return;
    view.reach(owner, [profile.from, profile.to], (profile.to - profile.from) / 1e6);
    return () => view.reach(owner);
  }, [profile, view]);

  const turn = (next: FlameShow, name = pressed.current) => {
    if (next === "callers" && profile && name >= 0) {
      pressed.current = name;
      setAbout(profile.names[name]);
      onAboutChange?.(profile.names[name]);
    }
    if (next === show) return;
    setShow(next);
    onShowChange?.(next);
    view.home();
  };

  let pass = () => {};
  const told: FlameOf = {
    // Around one of them that's what is looked for, and the others keep their colours.
    profile, merged, callers, view, match: callers ? null : match, say,
    tick: (value, decimals) => (format ? format(value) : view.to - view.from >= 2000 ? `${numberFormat(locale, { maximumFractionDigits: 3 }).format(value / 1000)} s` : `${numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)} ms`),
    onPress: (name) => void (pressed.current = name),
    onAbout: (name) => turn("callers", name),
    onClear: () => {
      if (!find) return false;
      seek("");
      return true;
    },
    onPass: () => pass(),
  };
  const standing = useWorks<FlameOf, FlameFacts, Works>(createFlame, told, { life: view, anew: locale, again: useMemo(() => ({}), [profile, merged, callers, match]) });
  pass = standing.onPass;
  const { works } = standing;
  useEffect(() => () => works?.point(null), [works]);

  const tall = Math.min(height, RULER + Math.max(profile?.rows.length ?? 12, callers?.profile.rows.length ?? 0) * ROW + 2);
  /** What can be read before there's a browser: the names of the widest where they'll be, and a few times over them. */
  const [first] = useState(() => {
    if (!shown) return "";
    const whole = shown.to - shown.from;
    const wide: number[] = [];
    for (let call = 0; call < shown.name.length && wide.length < 80; call += 1) if (shown.end[call] - shown.start[call] > whole * 0.08 && RULER + (shown.depth[call] + 1) * ROW < tall) wide.push(call);
    const long = whole * (callers?.stretch ?? 1);
    const ticks = ticksOf(linear(0, long, 0, 600), 4);
    const over = ticks.map((at, index) => ({ key: `t${at}`, text: told.tick(at, decimalsOf(ticks)), align: index ? ("middle" as const) : ("start" as const), kind: "tick", left: `${((at / long) * 100).toFixed(2)}%`, top: "1px" }));
    return labelsHtml([...over.slice(0, 5), ...wide.filter((call) => shown.names[shown.name[call]].length * 6.2 + 8 < ((shown.end[call] - shown.start[call]) / whole) * 600).map((call) => ({ key: `c${call}`, text: shown.names[shown.name[call]], kind: "call", left: `calc(${(((shown.start[call] - shown.from) / whole) * 100).toFixed(2)}% + 5px)`, top: `${RULER + shown.depth[call] * ROW + 1}px` }))]);
  });

  const share = (time: number) => percent(profile ? time / (profile.to - profile.from) : 0);
  return (
    <Shell
      className={cn("bisel-flame", className)}
      label={label}
      keys={t.flameKeys}
      standing={standing}
      height={tall}
      plot={{ start: 0, end: 0, top: 0, bottom: 0 }}
      plain={false}
      html={first}
      onLeave={() => works?.leave()}
      card={(facts) => profile && (
        <div className="max-w-72 min-w-36 tabular-nums">
          <p className="font-medium break-words text-ink">{profile.names[facts.name]}</p>
          {profile.kindOf[facts.name] >= 0 && <p className="flex items-center gap-1.5 text-ink-2"><Swatch token={kindToken(profile.kindOf[facts.name])} />{profile.kinds[profile.kindOf[facts.name]]}</p>}
          {facts.about?.calls && <p className="mt-0.5 text-ink-2">{t.callsThat(profile.names[facts.about.name], count(facts.times))}</p>}
          <p className="mt-0.5"><bdi className="font-semibold text-ink">{say(facts.time)}</bdi><bdi className="ms-1.5 text-ink-2">{facts.about ? t.ofWhat(percent(facts.share), profile.names[facts.about.name]) : t.ofAll(callers ? share(facts.time) : percent(facts.share))}</bdi>{facts.times > 1 && !facts.about?.calls && <span className="ms-1.5 text-ink-3">{t.callsMade(count(facts.times))}</span>}</p>
          {facts.self < facts.time * 0.999 && !facts.about?.calls && <p className="flex justify-between gap-4 text-ink-2"><span>{t.inItself}</span><bdi>{say(facts.self)}</bdi></p>}
          {(facts.all.times > facts.times || facts.about?.calls) && <p className="mt-1 border-t border-line pt-1 text-ink-2">{t.everyCall(percent(facts.all.share))}<br /><bdi className="font-medium text-ink">{say(facts.all.time)}</bdi><span className="ms-1.5 text-ink-3">{t.callsMade(count(facts.all.times))}</span></p>}
        </div>
      )}
      aloud={(facts) => {
        if (!works?.keyed || !profile) return "";
        const { names } = profile;
        return [
          `${names[facts.name]}: ${facts.about?.calls ? `${t.callsThat(names[facts.about.name], count(facts.times))}, ` : ""}${say(facts.time)}`,
          facts.about ? t.ofWhat(percent(facts.share), names[facts.about.name]) : t.ofAll(callers ? share(facts.time) : percent(facts.share)),
          facts.about?.calls ? "" : `${t.inItself} ${say(facts.self)}`,
          facts.all.times > 1 ? `${t.everyCall(percent(facts.all.share))}, ${t.callsMade(count(facts.all.times))}` : "",
        ].filter(Boolean).join(", ");
      }}
      table={() => shown && (
        <CallFigures
          profile={callers ? profile! : shown}
          callers={callers}
          view={view}
          label={label}
          say={say}
          percent={percent}
          count={count}
          onName={(name) => (callers ? turn("callers", name) : seek(profile!.names[name]))}
          onPoint={(name) => works?.point(name)}
        />
      )}
      head={controls && (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-small">
          <div className="w-52 @max-lg:w-auto @max-lg:min-w-44 @max-lg:flex-1">
            <SearchInput
              size="sm"
              aria-label={t.findCall}
              placeholder={t.findCall}
              value={find}
              onValueChange={seek}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                works?.next(event.shiftKey);
              }}
            />
          </div>
          <div className="order-last flex h-6 w-full min-w-0 items-center gap-1 @max-xs:h-auto @max-xs:min-h-8 @max-lg:gap-0 @min-[56rem]:order-none @min-[56rem]:w-auto">
            {/* With nothing looked for it says what there is in all, so there's something to measure by. */}
            <p role="status" className={cn("min-w-0 truncate tabular-nums @max-xs:whitespace-normal @max-xs:leading-tight @max-xs:text-balance", found || callers ? "text-ink" : "text-ink-3")}>
              {callers && <bdi className="me-1.5 font-medium">{profile!.names[callers.name]}</bdi>}
              <bdi>{!profile ? "" : callers ? t.foundCalls(count(callers.times), say(callers.time), share(callers.time)) : !found ? `${t.callsMade(count(profile.name.length))}, ${say(profile.to - profile.from)}` : found.times ? t.foundCalls(count(found.times), say(found.time), share(found.time)) : t.noCallFound}</bdi>
            </p>
            {!callers && found !== null && found.times > 0 && (
              <>
                <IconButton size="sm" label={t.previous} onClick={() => works?.next(true)}><ChevronDown className="rotate-180" /></IconButton>
                <IconButton size="sm" label={t.next} onClick={() => works?.next()}><ChevronDown /></IconButton>
              </>
            )}
          </div>
          <Segmented
            className="ms-auto @max-[33.75rem]:ms-0"
            size="sm"
            label={label}
            options={[{ value: "order", label: t.inOrder }, { value: "added", label: t.addedUp }, { value: "callers", label: t.whoCalls }]}
            value={show}
            onValueChange={(value) => turn(value)}
          />
        </div>
      )}
      inside={!profile && calls && <p className="absolute inset-0 grid place-items-center text-small">{t.noFigures}</p>}
      after={(
        <>
          {strip && shown && (
            <Strip
              className="mt-2"
              height={36}
              view={view}
              from={t.shownFrom}
              to={t.shownTo}
              say={(at) => say((at - shown.from) * (callers?.stretch ?? 1))}
              watch={`${show}|${find}|${shown.name.length}|${callers?.name}`}
              draw={({ context, width, height: high, ink }, x) => {
                const columns = Math.max(1, Math.round(width));
                const turned = x.start > x.end;
                const level = (high - 3) / Math.max(1, shown.rows.length);
                const fill = ({ top, deep }: ReturnType<typeof outlineOf>, token: string, alpha: number) => {
                  context.globalAlpha = alpha;
                  context.fillStyle = ink(token);
                  context.beginPath();
                  deep.forEach((depth, at) => depth && context.rect(turned ? columns - 1 - at : at, top[at] * level, 1, Math.max(1, (depth - top[at]) * level)));
                  context.fill();
                  context.globalAlpha = 1;
                };
                fill(outlineOf(shown, shown.from, shown.to, columns), "ink", match && !callers ? 0.12 : 0.22);
                if (callers) fill(outlineOf(shown, shown.from, shown.to, columns, (call) => shown.name[call] === callers.name && shown.depth[call] === callers.row), "accent", 0.85);
                else if (match) fill(outlineOf(shown, shown.from, shown.to, columns, (call) => match[shown.name[call]] === 1), "accent", 0.85);
              }}
            />
          )}
          {controls && shown && <Kinds profile={callers?.under ?? shown} drawn={shown} view={view} find={find} percent={percent} onFind={seek} />}
        </>
      )}
      controls={controls ? <Zooms views={[view]} /> : undefined}
    />
  );
}
