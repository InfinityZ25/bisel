"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";

import { IconButton } from "../../../components/button.js";
import { useWords } from "../../../components/provider.js";
import { cn } from "../../cn.js";
import { closer, figures as figuresWord, further, noFigures, wholeView, zoomHow } from "../../say.js";
import { useIsomorphicLayoutEffect } from "../../floating.js";
import { ChevronDown, ChevronsLeftRight, Minus, Plus } from "../../icons.js";
import { askDraw } from "../frame.js";
import { useSaid } from "../hooks.js";
import { labelsHtml, type Label } from "../labels.js";
import type { View } from "../view.js";

import type { Parts, Works } from "./stand.js";

type Refs = { [Part in keyof Parts]: RefObject<HTMLDivElement | null> };
export type Standing<Facts, Its extends Works<Facts> = Works<Facts>> = { refs: Refs; works: Its | null; hint: { words: string; open: boolean }; onPass: () => void };

let hinted = false;

/**
 * The works of a chart, made once its places are on the page and told what it
 * shows ever after. `anew` is what makes it another chart, so that nothing is to
 * be followed there, and `again` is whatever else it's drawn from.
 */
export function useWorks<Told, Facts, Its extends Works<Facts> = Works<Facts>>(make: (parts: Parts, latest: () => Told) => Its & Works<Facts>, told: Told, { life, anew, again }: { life: unknown; anew: unknown; again: unknown }): Standing<Facts, Its> {
  const t = useWords({ zoomHow });
  const [root, picture, frame, words, card] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [works, setWorks] = useState<Its | null>(null);
  const [hint, setHint] = useState({ words: "", open: false });
  // What's in the state is one behind when they're made anew, and works that have stopped mustn't be asked to draw again.
  const alive = useRef<Its | null>(null);
  const latest = useRef(told);
  useIsomorphicLayoutEffect(() => {
    latest.current = told;
  });
  useEffect(() => {
    const made = make({ root: root.current!, picture: picture.current!, frame: frame.current!, words: words.current!, card: card.current! }, () => latest.current);
    setWorks((alive.current = made));
    return () => {
      made.stop();
      setWorks((alive.current = null));
    };
  }, [life]);
  const first = useRef(true);
  useEffect(() => {
    if (!works || works !== alive.current) return;
    if (!first.current) works.redraw(true);
    first.current = false;
  }, [works, anew]);
  useEffect(() => {
    if (works === alive.current) works?.redraw();
  }, [works, again]);
  useEffect(() => {
    if (!hint.open) return;
    const timer = setTimeout(() => setHint({ ...hint, open: false }), 2600);
    return () => clearTimeout(timer);
  }, [hint]);
  return {
    refs: { root, picture, frame, words, card },
    works,
    hint,
    // Once on a page is enough, however many charts there are.
    onPass() {
      if (!hinted) setHint({ words: t.zoomHow(/Mac|iP(?:hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl"), open: true });
      hinted = true;
    },
  };
}

const never = () => () => {};
/** Words along the bottom for the server, which knows how wide none of it is: over a plot of so many pixels, in per cents of what's left between its sides. */
export const alongHtml = (labels: readonly Label[], room: number, { start, end }: { start: number; end: number }, others: Parameters<typeof labelsHtml>[0] = []) =>
  labelsHtml([...labels.map((label) => ({ ...label, left: `calc(${start}px + (100% - ${start + end}px) * ${(label.x / room).toFixed(4)})`, top: `${label.y}px` })), ...others]);

/** What's being read, drawn again each time it's something else. */
export const useFacts = <Facts,>(works: Works<Facts> | null): Facts | null => useSyncExternalStore(works?.subscribe ?? never, () => works?.facts ?? null, () => null);

/** The card's words. On its way out it still says what it said. */
export function Told<Facts>({ works, children }: { works: Works<Facts> | null; children: (facts: Facts) => ReactNode }) {
  const facts = useFacts(works);
  const [last, setLast] = useState(facts);
  if (facts && facts !== last) setLast(facts);
  const now = facts ?? last;
  return now ? children(now) : null;
}

/** What the keys are reading, aloud. `say` gives nothing for what a hand reads. */
function Aloud<Facts>({ works, say }: { works: Works<Facts> | null; say: (facts: Facts) => string }) {
  const [said, speak] = useSaid();
  const facts = useFacts(works);
  useEffect(() => speak(facts ? say(facts) : ""), [facts]);
  return <p role="status" className="sr-only">{said}</p>;
}

/** Closer, further and all of it, for a view or two that move together. `home` is where they begin, for a chart that begins with a part: pressed once it goes back there, and again to all of it. */
export function Zooms({ views, home }: { views: readonly View[]; home?: { is: () => boolean; go: () => void } }) {
  const t = useWords({ closer, further, wholeView });
  const subscribe = (listener: () => void) => {
    const stops = views.map((view) => view.subscribe(() => void askDraw(listener)));
    return () => stops.forEach((stop) => stop());
  };
  const whole = useSyncExternalStore(subscribe, () => views.every((view) => view.isWhole), () => true);
  const there = useSyncExternalStore(subscribe, () => home?.is() ?? true, () => true);
  const zoom = (times: number) => views.forEach((view) => view.zoom(times, undefined, true));
  return (
    <div className="flex">
      <IconButton size="sm" label={t.further} disabled={whole} onClick={() => zoom(2)}><Minus /></IconButton>
      <IconButton size="sm" label={t.closer} onClick={() => zoom(0.5)}><Plus /></IconButton>
      <IconButton size="sm" label={t.wholeView} disabled={whole && there} onClick={() => (home && !there ? home.go() : views.forEach((view) => view.home()))}><ChevronsLeftRight /></IconButton>
    </div>
  );
}

export type ShellProps<Facts> = {
  label: string;
  /** What the keys do, for a screen reader. */
  keys: string;
  standing: Standing<Facts>;
  /** Of all of it, words along the edges included. With "fill" it's as high as what it's in, what stands under the plot goes off that, and the figures take the plot's place. */
  height: number | "fill";
  /** And in less than 460 pixels, when that's another. */
  narrow?: number;
  /** Where the plot is before anybody has measured, from the sides, the top and the bottom. */
  plot: { start: number; end: number; top: number; bottom: number };
  /** There's nothing to show, or not yet: that's said in its place, and nothing is drawn, scaled or offered. */
  empty?: boolean;
  /** The words as the server writes them. */
  html: string;
  card: (facts: Facts) => ReactNode;
  aloud: (facts: Facts) => string;
  /** Every figure, once somebody opens it. */
  table: () => ReactNode;
  /** Stands over the plot and can be pressed. */
  inside?: ReactNode;
  head?: ReactNode;
  /** What's beside the button for the figures. Without any there's no such row, and the figures are there for the keyboard. */
  controls?: ReactNode;
  after?: ReactNode;
  /** Numbers run to the right wherever people read from. */
  plain?: boolean;
  onLeave?: () => void;
  /** The cursor over the plot. */
  cursor?: string;
  /** Anything else a stylesheet wants to know of the plot: how high it is on a phone. */
  style?: CSSProperties;
  /** A class for the plot, when a stylesheet settles how high it is. */
  plotClass?: string;
  className?: string;
};

/** Around every chart for a crowd: what it's called, where its works draw, the card, the keys, what's said aloud and the figures under it. */
export function Shell<Facts>({ label, keys, standing, height, narrow, plot, empty = false, html, card, aloud, table, inside, head, controls, after, plain = true, onLeave, cursor = "cursor-default", style, plotClass, className }: ShellProps<Facts>) {
  const t = useWords({ figures: figuresWord, noFigures });
  const id = useId();
  const { refs, works, hint } = standing;
  const [open, setOpen] = useState(false);
  const fill = height === "fill";
  // Where there's no room under it, the figures are there in its place. The next stop after the button is still them.
  const instead = fill && open && !empty;
  const sized = fill ? style : narrow === undefined ? { height, ...style } : ({ "--height": `${height}px`, "--narrow": `${narrow}px`, ...style } as CSSProperties);
  return (
    <figure data-empty={empty || undefined} className={cn("bisel-chart @container relative min-w-0", fill && "flex h-full min-h-0 flex-col", className)}>
      {head}
      <div
        ref={refs.root}
        role={empty ? "group" : "application"}
        aria-label={label}
        aria-describedby={empty ? undefined : `${id}keys`}
        tabIndex={empty ? undefined : 0}
        dir={plain ? "ltr" : undefined}
        onKeyDown={(event) => event.target === event.currentTarget && works?.key(event)}
        onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && onLeave?.()}
        className={cn("focus-ring relative touch-pan-y rounded-item text-micro text-ink-3 tabular-nums select-none", fill ? cn("min-h-24 flex-1", instead && "hidden") : narrow !== undefined && "h-(--height) @max-[28.75rem]:h-(--narrow)", !empty && cursor, plotClass)}
        style={sized}
      >
        <div ref={refs.picture} aria-hidden hidden={empty} className="pointer-events-none absolute -inset-2" />
        <div ref={refs.words} aria-hidden hidden={empty} className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
        {!empty && inside}
        <div ref={refs.frame} className="pointer-events-none absolute" style={{ insetInlineStart: plot.start, insetInlineEnd: plot.end, top: plot.top, bottom: plot.bottom }}>
          <div ref={refs.card} aria-hidden className="bisel-plot-card floating-surface absolute z-2 w-max max-w-[min(22rem,calc(100%-0.75rem))] rounded-item px-2.5 py-1.5 text-caption">
            <Told works={works}>{card}</Told>
          </div>
          <p aria-hidden data-open={hint.open || undefined} className="bisel-plot-hint floating-surface absolute top-1/2 left-1/2 w-max max-w-full rounded-full px-3 py-1.5 text-caption text-ink">{hint.words}</p>
        </div>
      </div>
      {/* What stands under the plot stays there. */}
      {fill ? <div className={instead ? "order-1" : undefined}>{after}</div> : after}
      {controls === undefined
        ? <button type="button" aria-expanded={open} aria-controls={`${id}figures`} onClick={() => setOpen(!open)} className="focus-ring sr-only rounded-control text-small focus-visible:not-sr-only">{t.figures}</button>
        : (
          <div className={cn("mt-1.5 -me-1.5 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-small text-ink-2", instead && "order-1")}>
            {controls}
            <button type="button" aria-expanded={open} aria-controls={`${id}figures`} onClick={() => setOpen(!open)} className="focus-ring press order-1 ms-auto inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-control px-2 text-ink-2 hover:bg-surface-3 hover:text-ink">
              {t.figures}
              <ChevronDown aria-hidden className={cn("size-3.5 transition-[rotate] duration-(--bisel-duration-press)", open && "rotate-180")} />
            </button>
          </div>
        )}
      <div id={`${id}figures`} className={instead ? "bisel-figures-instead" : undefined}>{open && !empty && table()}</div>
      <p id={`${id}keys`} hidden>{keys}</p>
      {/* Over all of it, with what's under the plot kept unseen: once the figures are there nothing has to move for them. */}
      {empty && <p role="status" className="bisel-none">{t.noFigures}</p>}
      {!empty && <Aloud works={works} say={aloud} />}
    </figure>
  );
}
