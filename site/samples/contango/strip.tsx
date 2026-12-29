import { Button, IconButton, Segmented, cn } from "@bisel/react";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { bead, hairline, onTheme, reword, words } from "./canvas.js";
import { useBeat, useSeen } from "./beat.js";
import { floor } from "./floor.js";
import { foot } from "./foot.js";
import { parts, partOf, sayDay, sayTime, SECONDS, weekdayOf } from "./model/day.js";
import { createRibbon, MINUTES, type Ribbon } from "./ribbon.js";
import { useStage, type Layer } from "./stage.js";
import { get, set, speeds, useStore } from "./store.js";

/*
 * The day, from the open to the close, along the bottom of everything. It's
 * also what drives it: stop it, speed it up, or take hold of any minute that
 * has gone, and the whole desk is as it was then.
 */

const NEWS = 11;
const AXIS = 16;

export function Strip() {
  return (
    <footer ref={foot} className="contango-day flex shrink-0 items-stretch gap-3 border-t border-line bg-surface-2 ps-2 pe-3" aria-label="The day" role="group">
      <Drive />
      <Line className="flex-1" />
    </footer>
  );
}

/** Go, stop, how fast, and what time it is there. */
export function Drive({ small = false }: { small?: boolean }) {
  const running = useStore((state) => state.running);
  const speed = useStore((state) => state.speed);
  const looking = useStore((state) => state.looking);
  const day = useStore((state) => state.day);
  const over = useSeen(() => floor.market.over, 400, [day, looking]);
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      {looking !== null
        ? <Button size="sm" variant="primary" onClick={() => floor.look(null)}>Back to now</Button>
        : over ? <Button size="sm" variant="primary" onClick={() => floor.tomorrow()}>To {weekdayOf(day + 1)}</Button>
        : <IconButton label={running ? "Stop the market" : "Let it go on"} variant="secondary" size="sm" onClick={() => floor.run(!running)}>{running ? <Pause aria-hidden className="fill-current" /> : <Play aria-hidden className="fill-current" />}</IconButton>}
      {!small && looking === null && !over && <Segmented size="sm" label="How fast" value={String(speed)} onValueChange={(value) => floor.speed(Number(value))} options={speeds.map((each) => ({ value: String(each), label: `${each}×` }))} />}
      <Clock small={small} />
    </div>
  );
}

/** What the clock says there. It's written by hand, four times a second at most. */
function Clock({ small = false }: { small?: boolean }) {
  const time = useRef<HTMLSpanElement>(null);
  const day = useStore((state) => state.day);
  const looking = useStore((state) => state.looking);
  const part = useSeen(() => (floor.market.over ? "Closed" : partOf(floor.market.time)), 500, [looking]);
  const write = () => {
    const { time: at, over, looking } = floor.market;
    const text = sayTime(at, looking === null && !over && !small);
    if (time.current && time.current.textContent !== text) reword(time.current, text);
  };
  useBeat(write, { every: 200 });
  useEffect(write, [looking]);
  return (
    <div className={cn("leading-tight", small ? "min-w-14" : "min-w-28")}>
      <p className={cn("text-title font-semibold tabular-nums", looking !== null && "text-accent-ink")}><span ref={time} /></p>
      <p className="truncate text-caption text-ink-3">{looking !== null ? (small ? "Then" : "Looking back") : small ? sayDay(day, true) : `${part}, ${sayDay(day, true)}`}</p>
    </div>
  );
}

/** The ribbon, what happened over it, and where you are in it. */
export function Line({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const ribbon = useRef<Ribbon | null>(null);
  const held = useRef(false);
  const looking = useStore((state) => state.looking);
  const account = useStore((state) => state.account);
  const day = useStore((state) => state.day);
  const [minute, setMinute] = useState(() => Math.floor(floor.market.time / 60));

  const draw = (layer: Layer) => {
    const { context, width, height, ink } = layer;
    ribbon.current ??= createRibbon();
    const { market } = floor;
    ribbon.current.fill(market, ink);
    // Lying down there's only room for the day itself.
    const bare = height < 48;
    const bottom = bare ? height - 4 : height - AXIS;
    const x = (second: number) => (second / SECONDS) * width;
    const { until, canvas } = ribbon.current;
    // What's still to come is only the hours it will come in.
    context.fillStyle = ink("surface-3");
    context.globalAlpha = 0.55;
    context.fillRect(x(until * 60), NEWS, width - x(until * 60), bottom - NEWS);
    context.globalAlpha = 1;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    if (until) context.drawImage(canvas, 0, 0, until, canvas.height, 0, NEWS, x(until * 60), bottom - NEWS);

    const wide = width > 700 && !bare;
    for (let hour = 0; !bare && hour <= 8; hour += width > 460 ? 1 : width > 330 ? 2 : 4) {
      const at = x(hour * 3600);
      if (hour) hairline(layer, "down", at, bottom, bottom + 3, ink("line-strong"));
      const last = at > width - 14;
      words(layer, sayTime(hour * 3600), last ? width : hour ? at : 0, height - 7, { size: 10.5, align: last ? "end" : hour ? "center" : "start", color: ink("ink-3") });
    }
    if (wide) for (const [at, { name, brief = name, from }] of parts.entries()) {
      if (from <= until * 60 || !from) continue;
      words(layer, brief, x(from) + 6, NEWS + (bottom - NEWS) / 2, { size: 11, color: ink("ink-3"), room: x((parts[at + 1]?.from ?? SECONDS) - from) - 10 });
      hairline(layer, "down", x(from), NEWS, bottom, ink("line-strong"));
    }

    // Over it: what was in the news, and what you did.
    for (const item of market.day.news) {
      if (item.at > market.clock) break;
      context.fillStyle = ink("ink-3");
      context.fillRect(Math.round(x(item.at)) - 0.5, 3, 1.5, NEWS - 5);
    }
    if (width > 420) for (const trip of account.trips) for (const { at, side } of trip.fills) {
      if (at[0] !== day) continue;
      const [cx, cy] = [x(at[1]), NEWS + 0.5];
      context.beginPath();
      context.moveTo(cx - 3.5, cy - (side > 0 ? 0 : 7));
      context.lineTo(cx + 3.5, cy - (side > 0 ? 0 : 7));
      context.lineTo(cx, cy - (side > 0 ? 7 : 0));
      context.fillStyle = ink("accent-ink");
      context.fill();
    }
    const at = x(market.time);
    if (market.looking !== null) {
      // What came after it hasn't happened.
      context.globalAlpha = 0.66;
      context.fillStyle = ink("surface-2");
      context.fillRect(at, NEWS, x(market.clock) - at, bottom - NEWS);
      context.globalAlpha = 1;
    }
    hairline(layer, "down", at, NEWS - 3, bottom + 2, ink(market.looking === null ? "ink" : "accent"), 1.5);
    bead(layer, at, NEWS - 3, ink(market.looking === null ? "ink" : "accent"), true, 3);
  };
  const stage = useStage(host, [draw], { sharp: 2 });
  useBeat(() => {
    stage.current?.redraw();
    const now = Math.floor(floor.market.time / 60);
    if (now !== minute) setMinute(now);
  }, { every: 250 });
  useEffect(() => stage.current?.redraw(), [looking, account]);
  useEffect(() => onTheme(host.current!, () => ribbon.current?.empty()), []);

  const secondAt = (x: number) => {
    const box = host.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (x - box.left) / box.width)) * SECONDS;
  };
  /** What's under the hand, in words: a minute, how many were up, and what was in the news. */
  const say = (x: number | null) => {
    const card = tip.current!;
    const { market } = floor;
    card.hidden = x === null || secondAt(x) > market.clock + 240;
    if (card.hidden || !ribbon.current) return;
    const second = Math.min(market.clock, secondAt(x!));
    const box = host.current!.getBoundingClientRect();
    const news = market.day.news.filter((item) => item.at <= market.clock && Math.abs(item.at - second) < (SECONDS / box.width) * 5).at(-1);
    const [up, down] = ribbon.current.count(market, Math.floor(second / 60));
    const [first, last] = card.children;
    reword(first, `${sayTime(second)}   ${up} up, ${down} down`);
    reword(last, news?.title ?? "");
    // Over the hand, and never past an edge of the window: on a phone it's wider than the day is.
    const wide = card.offsetWidth;
    card.style.transform = `translateX(${Math.max(8, Math.min(innerWidth - wide - 8, x! - wide / 2)) - box.left}px)`;
  };
  const go = (by: number) => floor.look((get().looking ?? floor.market.clock) + by * 60);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="The day. Go back to any minute of it"
      aria-valuemin={0}
      aria-valuemax={MINUTES}
      aria-valuenow={minute}
      aria-valuetext={looking === null ? `${sayTime(minute * 60)}, now` : `${sayTime(looking)}, looking back`}
      className={cn("focus-ring-inset relative min-w-0 cursor-ew-resize touch-none rounded-item select-none", className)}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        held.current = true;
        floor.look(secondAt(event.clientX));
      }}
      onPointerMove={(event) => {
        if (held.current) floor.look(secondAt(event.clientX));
        say(event.clientX);
      }}
      onPointerUp={(event) => {
        held.current = false;
        if (event.pointerType === "touch") say(null);
      }}
      onPointerCancel={() => void (held.current = false)}
      onPointerLeave={() => say(null)}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -15, PageUp: 15 }[event.key];
        if (by) go(by * (event.shiftKey ? 5 : 1));
        else if (event.key === "Home") floor.look(60);
        else if (event.key === "End" || (event.key === "Escape" && looking !== null)) floor.look(null);
        else return;
        event.preventDefault();
      }}
    >
      <div ref={host} className="contango-drawn absolute inset-x-0 inset-y-0.5" />
      <div ref={tip} hidden aria-hidden className="floating-surface pointer-events-none absolute bottom-full left-0 z-20 mb-1 max-w-72 rounded-float px-2.5 py-1.5 text-caption whitespace-pre"><p className="font-medium tabular-nums" /><p className="truncate text-ink-3" /></div>
    </div>
  );
}
/** The market has another speed by the keys. */
export const faster = (by: 1 | -1) => {
  const at = speeds.indexOf(get().speed as (typeof speeds)[number]);
  const next = speeds[Math.max(0, Math.min(speeds.length - 1, at + by))];
  set({ speed: next });
};
