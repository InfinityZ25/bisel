import { IconButton, Menu, MenuItem, MenuLabel, cn } from "@bisel/react";
import { ArrowDownUp, Star } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { useBeat, useSeen } from "./beat.js";
import { reword } from "./canvas.js";
import { floor } from "./floor.js";
import { sayShare } from "./model/account.js";
import { families, instruments, sayPrice, type Instrument } from "./model/names.js";
import { focus, get, set, useStore, type Sort } from "./store.js";
import { useStage, type Layer } from "./stage.js";
import { useTall } from "./tall.js";

/*
 * Everything there is, with its day as a small line. The figures are written
 * by hand, a few times a second and only those in view; what lights up behind
 * them when they change is a canvas, and so are the lines.
 */

const orders: Record<Sort, string> = { family: "By family", up: "Up the most", down: "Down the most", traded: "Traded the most", name: "By name" };
type Row = { kind: "head"; name: string } | { kind: "one"; one: Instrument };

/** Each of them once. By family yours are first; in order of what changes they're in their place among all the others, and have their star. */
function rowsOf(sort: Sort, starred: readonly string[]): Row[] {
  if (sort === "family") {
    const group = (name: string, all: Instrument[]): Row[] => (all.length ? [{ kind: "head", name }, ...all.map((one): Row => ({ kind: "one", one }))] : []);
    const is = ({ code }: Instrument) => starred.includes(code);
    return [...group("Yours", instruments.filter(is)), ...families.flatMap((name, family) => group(name, instruments.filter((one) => one.family === family && !is(one))))];
  }
  const { market } = floor;
  const worth = (one: Instrument) => (sort === "traded" ? market.dayBar(one.index)[4] * one.price : market.change(one.index) * (sort === "up" ? 1 : -1));
  const known = instruments.map((one) => ({ one, worth: sort === "name" ? 0 : worth(one) }));
  known.sort((a, b) => (sort === "name" ? a.one.name.localeCompare(b.one.name) : b.worth - a.worth));
  return known.map(({ one }): Row => ({ kind: "one", one }));
}
/** The order they stand in on the screen, for the keys that go from one to the next. */
let standing: string[] | null = null;
export function goBy(steps: number) {
  const { focus: code, sort, starred } = get();
  const all = standing ?? rowsOf(sort, starred).flatMap((row) => (row.kind === "one" ? row.one.code : []));
  focus(all[(all.indexOf(code) + steps + all.length) % all.length]);
}

/** How wide a line is where there is room, and when it's so short that there had better be none. In less than the last of them there's a price, and not how far it has come. */
const LINE = 72;
const SHORT = 36;
const TIGHT = 212;
/** `tall` is how high one is: more under a thumb. */
export function Watch({ tall = 30, onPick }: { tall?: number; onPick?: (code: string) => void }) {
  const sort = useStore((state) => state.sort);
  const starred = useStore((state) => state.starred);
  const chosen = useStore((state) => state.focus);
  const looking = useStore((state) => state.looking);
  // A list in order of what changes is put in order again now and then, and never under a hand.
  const over = useRef(false);
  const turn = useRef(0);
  const which = useSeen(() => (sort === "family" || sort === "name" || over.current ? turn.current : (turn.current = Math.floor(floor.market.time / 60))), 3000, [looking, sort]);
  const rows = useMemo(() => rowsOf(sort, starred), [sort, starred, which]);
  const pick = useCallback((code: string) => {
    focus(code);
    onPick?.(code);
  }, [onPick]);
  const list = useRef<HTMLDivElement>(null);
  const across = useTall(list, 0, "clientWidth");
  // What the name and the figures leave of it.
  const spare = across ? across - (tall > 40 ? 262 : 218) : LINE;
  const line = spare < SHORT ? 0 : Math.min(tall > 40 ? LINE + 20 : LINE, Math.floor(spare / 4) * 4);
  const tight = across > 0 && across < TIGHT;
  const figures = useFigures(list, rows, tall, line, tight);
  useEffect(() => {
    standing = rows.flatMap((row) => (row.kind === "one" ? row.one.code : []));
    return () => void (standing = null);
  }, [rows]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-7 shrink-0 items-center border-b border-line ps-3 pe-1 text-caption text-ink-3">
        <span className="flex-1">{orders[sort]}</span>
        <Menu label="In what order" trigger={<IconButton label="In what order" size="sm" className="size-6"><ArrowDownUp aria-hidden /></IconButton>}>
          <MenuLabel>In what order</MenuLabel>
          {(Object.keys(orders) as Sort[]).map((each) => <MenuItem key={each} checked={each === sort} onSelect={() => set({ sort: each })}>{orders[each]}</MenuItem>)}
        </Menu>
      </div>
      <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]" onPointerEnter={() => void (over.current = true)} onPointerLeave={() => void (over.current = false)}>
        <div className="relative isolate" style={{ height: figures.height }}>
          {rows.map((row, at) => row.kind === "one" && row.one.code === chosen && <i key={at} aria-hidden className="absolute inset-x-0 -z-2 bg-accent-soft" style={{ top: figures.tops[at], height: tall }} />)}
          <div aria-hidden className="sticky top-0 -z-1 h-0"><div ref={figures.glow} className="contango-drawn absolute end-0 top-0" style={{ width: figures.wide, height: figures.room }} /></div>
          <div ref={figures.host} aria-hidden className="contango-drawn absolute inset-y-0 end-0 -z-1" style={{ width: figures.wide }} />
          <ul
            aria-label="Watchlist"
            onKeyDown={(event) => {
              const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
              if (!by) return;
              event.preventDefault();
              const all = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-pick]")];
              const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(document.activeElement as HTMLElement) + by))];
              next?.focus();
              next?.click();
            }}
          >
            {rows.map((row, at) => (row.kind === "head"
              ? <li key={`head-${row.name}`} className="flex items-end ps-3 pb-1 text-caption font-medium text-ink-3" style={{ height: 26 }}>{row.name}</li>
              : <One key={row.one.code} one={row.one} tall={tall} line={line} tight={tight} chosen={row.one.code === chosen} starred={starred.includes(row.one.code)} pick={pick} at={at} />))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const One = memo(function One({ one, tall, line, tight, chosen, starred, pick, at }: { one: Instrument; tall: number; line: number; tight: boolean; chosen: boolean; starred: boolean; pick: (code: string) => void; at: number }) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Chosen elsewhere, it comes into view here.
    if (chosen && !row.current?.contains(document.activeElement)) row.current?.scrollIntoView({ block: "nearest" });
  }, [chosen]);
  const big = tall > 40;
  // Tab stops at the one that's chosen and goes on: from one to another it's the arrows, or it would be sixty stops.
  return (
    <li ref={row} className="group relative flex items-center" style={{ height: tall }}>
      <button type="button" data-pick={one.code} tabIndex={chosen ? 0 : -1} aria-pressed={chosen} onClick={() => pick(one.code)} className="focus-ring-inset flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 ps-3 pe-2.5 text-start hover:bg-ink/4">
        <span className={cn("flex-1 leading-tight", big ? "min-w-0" : "min-w-15")}>
          <span className={cn("contango-word block font-medium tracking-tight text-ink", big ? "text-body" : "text-small")}>{one.code}</span>
          {big && <span className="contango-word block truncate text-small text-ink-3">{one.name}</span>}
        </span>
        {line > 0 && <span aria-hidden className="shrink-0" style={{ width: line }} />}
        <span data-price={at} className={cn("contango-word shrink-0 text-end tabular-nums text-ink", big ? "w-20 text-body" : "w-15 text-small")} />
        <span data-share={at} className={cn("contango-word shrink-0 text-end tabular-nums", big ? "w-16 text-small" : "w-13 text-caption", tight && "hidden")} />
      </button>
      <button type="button" tabIndex={chosen ? 0 : -1} aria-pressed={starred} aria-label={`${one.name}, one of yours`} onClick={() => set((now) => ({ starred: starred ? now.starred.filter((code) => code !== one.code) : [...now.starred, one.code] }))} className={cn("focus-ring-inset absolute start-12 flex size-5 cursor-pointer items-center justify-center rounded-item text-ink-3 [&_svg]:size-3", starred ? "text-accent-ink opacity-70 group-hover:opacity-100 focus-visible:opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100", big && "hidden")}><Star aria-hidden className={cn(starred && "fill-current")} /></button>
    </li>
  );
});

/** Writes the figures and draws the lines and the light. */
function useFigures(list: React.RefObject<HTMLDivElement | null>, rows: readonly Row[], tall: number, wide: number, tight: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const looking = useStore((state) => state.looking);
  /** What part of the list is in view. It's asked for sixty times a second, and the page only when it's another. */
  const room = useTall(list, 0);
  const view = useRef({ top: 0, room });
  useLayoutEffect(() => {
    view.current = { top: list.current!.scrollTop, room };
  }, [room]);
  /** Where each row begins. */
  const tops = useMemo(() => {
    let sum = 0;
    return rows.map((row) => (sum += row.kind === "head" ? 26 : tall) - (row.kind === "head" ? 26 : tall));
  }, [rows, tall]);
  const height = tops.length ? tops[tops.length - 1] + tall : 0;
  /** What each said last, and how much of its light is left: above zero for up. */
  const said = useRef({ last: new Float64Array(rows.length), light: new Float32Array(rows.length), rows });
  const cells = useRef<{ price: (HTMLElement | null)[]; share: (HTMLElement | null)[] }>({ price: [], share: [] });
  useEffect(() => {
    said.current = { last: new Float64Array(rows.length), light: new Float32Array(rows.length), rows };
    const all = (name: string) => rows.map((_, at) => host.current!.parentElement!.querySelector<HTMLElement>(`[data-${name}="${at}"]`));
    cells.current = { price: all("price"), share: all("share") };
    write(true);
  }, [rows, tall, tight]);

  const inView = (): [number, number] => {
    const { top, room } = view.current;
    let [from, to] = [0, rows.length];
    while (from < rows.length && tops[from] + tall < top) from += 1;
    while (to > from && tops[to - 1] > top + room) to -= 1;
    // A few more either way, for whoever flicks through it.
    return [Math.max(0, from - 5), Math.min(rows.length, to + 5)];
  };
  /** A few of them at a time, those in view: every one of them gets its turn four times a second. Once the market stands still there's no next turn, so then it's all sixty. */
  const turn = useRef(0);
  const write = (all = false) => {
    const { last, light, rows } = said.current;
    const { market } = floor;
    const still = !get().running || market.looking !== null || market.over;
    const [from, to] = all || still ? [0, rows.length] : inView();
    turn.current += 1;
    for (let at = from; at < to; at += 1) {
      const row = rows[at];
      if (row.kind === "head" || (!all && !still && (at + turn.current) % 3)) continue;
      const { index, tick, decimals, wild } = row.one;
      const now = market.last(index);
      if (now === last[at]) continue;
      const lane = market.lanes[index];
      // A step is a glimmer. Half a day's worth of them at once is a lamp.
      if (last[at] && !all) light[at] = Math.max(-1, Math.min(1, light[at] + Math.sign(now - last[at]) * Math.min(1, 0.1 + (Math.abs(now - last[at]) / lane.before / wild) * 7)));
      last[at] = now;
      const [price, share] = [cells.current.price[at], cells.current.share[at]];
      const change = now / lane.before - 1;
      if (price) reword(price, sayPrice(now * tick, decimals));
      if (share) {
        reword(share, sayShare(change));
        share.style.color = `var(--bisel-${change > 0 ? "up-ink" : change < 0 ? "down-ink" : "ink-3"})`;
      }
    }
  };

  /** What's at the end of a row is as wide as its figures. */
  const figures = tall > 40 ? 10 + 80 + 64 + 16 : tight ? 10 + 60 + 8 : 10 + 60 + 52 + 16;
  const last = useRef(0);
  /** What has just changed, going out again. */
  const glimmer = ({ context, width, ink }: Layer, _elapsed: number, now: number) => {
    const { light } = said.current;
    const fade = Math.exp(-Math.min(100, now - last.current) / 380);
    last.current = now;
    const [from, to] = inView();
    let lit = false;
    for (let at = from; at < to; at += 1) {
      if (Math.abs(light[at]) < 0.02) {
        light[at] = 0;
        continue;
      }
      lit = true;
      context.globalAlpha = Math.abs(light[at]) * 0.34;
      context.fillStyle = ink(light[at] > 0 ? "up" : "down");
      context.beginPath();
      context.roundRect(width - figures + 10, tops[at] - view.current.top + 4, figures - 16, tall - 8, 5);
      context.fill();
      light[at] *= fade;
    }
    return lit;
  };
  /** The day so far, five minutes at a time, against where it closed yesterday. */
  const lines = (layer: Layer) => {
    if (!wide) return;
    const { context, width, ratio, ink } = layer;
    const { market } = floor;
    const [from, to] = inView();
    const slots = Math.max(1, Math.floor(market.time / 300));
    // The whole width is the day so far, once there's half a day of it.
    const step = wide / Math.max(54, market.time / 300);
    const left = width - figures - wide;
    const height = tall - (tall > 40 ? 22 : 12);
    context.lineWidth = 1.25;
    context.lineJoin = "round";
    for (let at = from; at < to; at += 1) {
      const row = rows[at];
      if (row.kind === "head") continue;
      const lane = market.lanes[row.one.index];
      const { close, open } = lane.bars;
      const now = market.last(row.one.index);
      let [most, least] = [Math.max(lane.before, now), Math.min(lane.before, now)];
      for (let slot = 1; slot <= slots; slot += 1) {
        const value = close[slot * 30 - 1] || now;
        if (value > most) most = value;
        if (value < least) least = value;
      }
      const span = Math.max(most - least, lane.before * row.one.wild * 0.5);
      const middle = (most + least) / 2;
      const base = tops[at] + tall / 2;
      const y = (value: number) => base - ((value - middle) / span) * height;
      context.fillStyle = ink("line-strong");
      context.fillRect(left, Math.round(y(lane.before) * ratio) / ratio, wide, 1 / ratio);
      context.strokeStyle = ink(now >= lane.before ? "up" : "down");
      context.beginPath();
      context.moveTo(left, y(open[0] || lane.before));
      for (let slot = 1; slot <= slots; slot += 1) context.lineTo(left + slot * step, y(close[slot * 30 - 1] || now));
      context.lineTo(left + (market.time / 300) * step, y(now));
      context.stroke();
    }
  };
  const stage = useStage(host, [lines], { sharp: 2 });
  const lamp = useStage(glow, [glimmer], { sharp: 1 });
  useBeat(() => {
    write();
    lamp.current?.redraw();
  }, { every: 90, within: list });
  useBeat(() => stage.current?.redraw(), { every: 700, heavy: true, within: list });
  useEffect(() => {
    write(true);
    stage.current?.redraw();
  }, [looking]);
  useEffect(() => {
    const scroller = list.current!;
    const seen = () => {
      view.current.top = scroller.scrollTop;
      write(true);
      stage.current?.redraw();
      lamp.current?.redraw();
    };
    scroller.addEventListener("scroll", seen, { passive: true });
    return () => scroller.removeEventListener("scroll", seen);
  }, []);
  return { host, glow, room, height, tops, wide: figures + wide + 4 };
}
