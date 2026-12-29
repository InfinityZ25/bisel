import { cn, sound, touch } from "@bisel/react";
import { Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from "react";

import { AHEAD, type Stretch, type Warning } from "../model/ahead.js";
import { between } from "../model/maths.js";
import { clock, degrees, momentName, skyName, weekdayOf, type Units } from "../model/say.js";
import { goToNow, hold, onShow, pull, release, show, useShown, type Show } from "../show/clock.js";
import { drawStrip, marksOf, onStrip, warmth } from "./strip.js";

const useSafeLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;
/** Less than this and it was a tap. */
const SLOP = 5;

/** The flag keeps this far inside the ends of the strip, in pixels, or a little outside them. */
const OVER = 6;
/**
 * The hour at the cursor. It's written straight into its one text, so it can go
 * as fast as the hand without the page being looked through. Let go of anywhere
 * but now, it's the way back there.
 */
function Flag({ coarse, width }: { coarse: boolean; width: RefObject<number> }) {
  const [flag, time] = [useRef<HTMLButtonElement>(null), useRef<HTMLSpanElement>(null)];
  const stays = useShown((now) => now.held !== null && !now.pulled);
  useSafeLayoutEffect(() => {
    const element = flag.current!;
    let half = element.offsetWidth / 2;
    const place = (now: Show) => {
      const at = onStrip(now.at, now.from) * width.current;
      const inside = width.current ? between(at, half - OVER, width.current - half + OVER) : at;
      element.style.translate = `calc(-50% + ${(inside - at).toFixed(1)}px) 0`;
    };
    const watch = new ResizeObserver(() => {
      half = element.offsetWidth / 2;
      place(show);
    });
    watch.observe(element);
    const stop = onShow((now) => {
      const text = clock(now.at, coarse ? 10 : 1);
      if (time.current!.firstChild!.nodeValue !== text) time.current!.firstChild!.nodeValue = text;
      place(now);
    });
    return () => {
      watch.disconnect();
      stop();
    };
  }, [coarse, width]);
  const back = (event: MouseEvent<HTMLButtonElement>) => {
    // It's gone when they're back, so what it stood on takes the focus.
    event.currentTarget.closest(".cumulus-strip")?.querySelector("input")?.focus({ preventScroll: true });
    goToNow();
    sound("release", { volume: 0.5 });
  };
  return (
    <button ref={flag} type="button" inert={!stays} onClick={back} onPointerDown={(event) => event.stopPropagation()} className={cn("cumulus-flag focus-ring", stays && "stays raised-fill")}>
      <span ref={time}>00:00</span><span className="back"><span><Undo2 aria-hidden />Back to now</span></span>
    </button>
  );
}
/** The same rail for a keyboard, and for whoever has it read to them. */
function Slider({ units }: { units: Units }) {
  const from = useShown((now) => now.from);
  const at = useShown((now) => Math.round((now.at - now.from) * 4) / 4);
  const said = useShown((now) => `${momentName(now.at, now.now)}: ${skyName(now.here.air, now.here.light.sun.high < -0.5).toLowerCase()}, ${degrees(now.here.air.temp, units)}`);
  const press = (event: KeyboardEvent) => {
    const far = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 6, PageDown: -6 }[event.key];
    if (event.key === "Home" || event.key === "Escape") goToNow();
    else if (event.key === "End") hold(from + AHEAD);
    else if (far) hold((show.held ?? show.at) + far);
    else return;
    event.preventDefault();
  };
  return <input type="range" aria-label="The next two days" min={0} max={AHEAD} step={0.25} value={at} aria-valuetext={said} onKeyDown={press} onChange={(event) => hold(from + Number(event.currentTarget.value))} />;
}

/**
 * The next two days, to be pulled along. Let go and it's now again; tap an hour
 * and it stays there. A slide rule's cursor stands over the hour that's shown.
 */
export function Rail({ units, good, warnings }: { units: Units; /** Hours that are good for something, to be marked. */ good: Stretch | null; warnings: readonly Warning[] }) {
  const [root, strip, cursor] = [useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null)];
  const town = useShown(({ here }) => here.town.id);
  const from = useShown((now) => now.from);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const width = useRef(0);

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => {
      width.current = entry.contentRect.width;
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);
  useSafeLayoutEffect(() => {
    if (size.width) drawStrip(strip.current!, show.here.town, from, size.width, size.height);
  }, [town, from, size]);
  // The cursor's moved here and nowhere else, so that pulling it draws no page.
  useSafeLayoutEffect(() => onShow((now) => {
    const element = cursor.current;
    if (element) element.style.transform = `translate3d(${(onStrip(now.at, now.from) * width.current).toFixed(2)}px, 0, 0)`;
  }), [size]);

  const held = useRef<{ x: number; off: number; moved: boolean; hour: number } | null>(null);
  const [pulling, setPulling] = useState(false);
  const hourAt = (clientX: number, off = 0) => {
    const box = root.current!.getBoundingClientRect();
    return show.from + ((clientX - off - box.left) / box.width) * AHEAD;
  };
  const take = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    show.playing = false;
    const box = cursor.current!.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    // Taken by the cursor itself it doesn't jump to the middle of the finger.
    held.current = { x: event.clientX, off: Math.abs(event.clientX - middle) < 26 ? event.clientX - middle : 0, moved: false, hour: Math.round(show.at) };
    if (!held.current.off) pull(hourAt(event.clientX));
    setPulling(true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const hand = held.current;
    if (!hand) return;
    hand.moved ||= Math.abs(event.clientX - hand.x) > SLOP;
    if (!hand.moved) return;
    const at = hourAt(event.clientX, hand.off);
    pull(at);
    const hour = Math.round(at);
    if (hour === hand.hour || at < show.from || at > show.from + AHEAD) return;
    hand.hour = hour;
    touch("tick");
    sound("tick", { volume: hour % 24 === 0 ? 0.5 : 0.18, from: root.current });
  };
  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    const hand = held.current;
    held.current = null;
    setPulling(false);
    if (!hand) return;
    if (hand.moved || event.type === "pointercancel") {
      release();
      sound("release", { volume: 0.5 });
    } else if (!hand.off || Math.abs(hand.off) > 14) {
      hold(Math.round(hourAt(event.clientX) * 4) / 4);
      sound("detent", { volume: 0.6 });
    } else release();
  };

  const span = (hours: Stretch | Warning) => ({ left: `${onStrip(hours.from, from) * 100}%`, width: `${(onStrip(hours.to, from) - onStrip(hours.from, from)) * 100}%` });
  const elsewhere = useShown((now) => now.pulled || now.held !== null);
  const marks = useMemo(() => marksOf(from, size.width < 560 ? 12 : 6, (start) => (size.width < 420 ? weekdayOf(start).slice(0, 3) : weekdayOf(start))), [from, size.width]);
  const warm = useMemo(() => warmth(show.here.town, from, (temp) => degrees(temp, units)), [town, from, units]);

  return (
    <div className="cumulus-rail" data-pulling={pulling || undefined} data-elsewhere={elsewhere || undefined}>
      <div ref={root} className="cumulus-strip" onPointerDown={take} onPointerMove={move} onPointerUp={letGo} onPointerCancel={letGo}>
        <canvas ref={strip} aria-hidden />
        <svg aria-hidden viewBox="0 0 1000 100" preserveAspectRatio="none"><path d={warm.path} /><path d={warm.path} /></svg>
        <span aria-hidden className="contents">
          {/* None of them over the edge, or under the glass where it rests. */}
          {warm.turns.filter(({ share }) => share * size.width > 30 && (1 - share) * size.width > 17).map((turn) => <span key={turn.at} className="cumulus-turn" style={{ left: `${turn.share * 100}%`, top: `${turn.high}%` }} data-up={turn.up || undefined}>{turn.text}</span>)}
        </span>
        {warnings.map((warning) => <span key={warning.id} aria-hidden className="cumulus-alarm" data-level={warning.level} style={span(warning)} />)}
        {good && <span aria-hidden className="cumulus-good" style={span(good)} />}
        <div ref={cursor} className="cumulus-cursor">
          <span className="cumulus-glass" />
          <Flag coarse={pulling} width={width} />
        </div>
        <Slider units={units} />
      </div>
      <div aria-hidden className="cumulus-hours">
        {marks.hours.map(({ share, text }) => <span key={share} style={{ left: `${share * 100}%` }}>{text}</span>)}
        {marks.days.map(({ share, text }) => <b key={share} style={{ left: `${share * 100}%` }}>{text}</b>)}
      </div>
    </div>
  );
}
