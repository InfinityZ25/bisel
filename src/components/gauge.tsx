"use client";

import { useId, useImperativeHandle, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { spring, useInstrument, widthOf, zoneAt, type LampTone, type Moving, type Zone } from "../lib/instruments.js";
import { numberFormat } from "../lib/intl.js";
import { reword } from "../lib/reword.js";
import { arcPath } from "../lib/ring.js";
import { prefersReducedMotion } from "../lib/spring.js";
import { between } from "../lib/steps.js";

import { useSettings } from "./provider.js";

export type GaugeHandle = {
  /** Moves the needle without drawing the page again, as often as you like. */
  set: (value: number) => void;
  /** Forgets how high it has been. */
  reset: () => void;
};
export type GaugeZone = Zone;

export type GaugeProps = Omit<ComponentProps<"div">, "ref" | "children" | "role"> & {
  ref?: Ref<GaugeHandle>;
  /** What's being measured. */
  label: string;
  value?: number;
  min?: number;
  max?: number;
  /** "needle" is a dial behind glass. "arc" is a band of light, and "segments" the same in pieces, with room in the middle. */
  look?: "needle" | "arc" | "segments";
  /** "half" lies flat along the bottom. "window" is for a needle that turns from below, as on a tape deck. */
  shape?: "round" | "half" | "window";
  /** Across, in pixels. In a narrower place it's drawn smaller. */
  size?: number;
  /** A number every so many units, or at these. Left out, as many as there's room for. A band of light only has numbers when it's given this. */
  ticks?: number | readonly number[];
  /** How many parts the finer lines make of the space between two numbers. */
  minor?: number;
  /** Where a value stands on the scale, from 0 to 1, when it isn't an even one: decibels, a logarithm. */
  place?: (value: number) => number;
  /** Stretches of the scale with a colour of their own. */
  zones?: readonly GaugeZone[];
  /** Leaves a mark at the highest it has been: for good, or for this many milliseconds. */
  peak?: boolean | number;
  /** How heavy the needle is. At 0 it goes straight there, and at 1 it swings past and comes back. */
  mass?: number;
  /** How much the needle shivers near the top of its scale, from 0 to 1: something under load. */
  tremble?: number;
  /** Runs to the end and back when it first comes into view, as a dashboard does when the key is turned. */
  wake?: boolean;
  tone?: LampTone;
  /** Writes the value, on the face and for screen readers. For those `aloud` is true, when they need more words than there's room for: "2.4" is "2,400 rpm". */
  format?: (value: number, aloud: boolean) => string;
  /** Writes the numbers of the scale, when they aren't the values themselves: 4000 → "4". */
  scale?: (value: number) => string;
  /** Shows the value in figures as well. */
  figure?: boolean;
  /** When it crosses into another zone, or out of them all. */
  onZoneChange?: (zone: GaugeZone | null) => void;
  /** When the needle runs against the pin at an end of its scale. */
  onPeg?: (end: "min" | "max") => void;
  /** On the face: a unit, a name. */
  children?: ReactNode;
};

const round = (value: number) => Math.round(value * 100) / 100;
/** How far past its scale a needle can go before the pin stops it, in shares of the scale. */
const PEG = 0.022;

/** The next of 1, 2, 2.5, 5 and 10 that makes no more than this many steps. */
function evenly(span: number, most: number) {
  const least = span / Math.max(1, most);
  const unit = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 2.5, 5, 10].find((each) => each * unit >= least * 0.999)! * unit;
}

/** Where everything on the face goes, in its own pixels, around where the needle turns. */
function plan(size: number, look: "needle" | "arc" | "segments", shape: "round" | "half" | "window", foot: boolean, zoned: boolean) {
  const lit = look !== "needle";
  const rim = lit ? 0 : between(size * (shape === "window" ? 0.03 : 0.042), 3, 14);
  const thick = round(lit ? between(size * (look === "arc" ? 0.062 : 0.085), 5, 26) : zoned ? between(size * 0.018, 2, 6) : 0);
  const text = round(between(size * (shape === "window" ? 0.05 : 0.058), 9, 18));
  if (shape === "window" && !lit) {
    const height = round(size * 0.6);
    const y = round(height * 1.16);
    return { height, x: size / 2, y, radius: round(y - height * 0.37), start: -45, sweep: 90, rim, thick, text, outside: true };
  }
  const half = shape !== "round";
  // A band that's open below takes no room there.
  const height = round(half ? size / 2 + size * (foot ? (lit ? 0.04 : 0.29) : lit ? 0.02 : 0.15) : lit ? size * 0.87 : size);
  return { height, x: size / 2, y: size / 2, radius: round(size / 2 - rim - thick / 2 - (lit ? 1 : size * 0.028)), start: half ? -90 : -135, sweep: half ? 180 : 270, rim, thick, text, outside: false };
}

const polar = (radius: number, angle: number) => {
  const turn = (angle * Math.PI) / 180;
  return [round(radius * Math.sin(turn)), round(-radius * Math.cos(turn))] as const;
};

const turnTo = (element: Element | null | undefined, angle: number) => {
  if (element) (element as HTMLElement).style.transform = `rotate(${angle.toFixed(2)}deg)`;
};

/**
 * A value on a scale, to be read from across the room. The needle has mass: it
 * swings, overshoots a little and rests against a pin at each end. For a value
 * that changes many times a second, give it a ref and call `set`, which draws
 * nothing again but the needle. To let someone choose a value, use Dial.
 */
export function Gauge({ ref, label, value, min = 0, max = 100, look = "needle", shape = "round", size = 240, ticks, minor, place, zones, peak = false, mass = look === "needle" ? 0.5 : 0, tremble = 0, wake = false, tone = "accent", format, scale, figure = false, onZoneChange, onPeg, className, style, children, ...props }: GaugeProps) {
  const { locale } = useSettings();
  const id = useId();
  const say = format ?? ((each: number) => numberFormat(locale, { maximumFractionDigits: 1 }).format(each));
  const write = scale ?? ((each: number) => numberFormat(locale).format(each));
  const span = max - min || 1;
  const shareOf = place ?? ((each: number) => (each - min) / span);
  const lit = look !== "needle";
  const { height, x, y, radius, start, sweep, rim, thick, text, outside } = plan(size, look, shape, figure || Boolean(children), Boolean(zones?.length));
  const around = (radius * sweep * Math.PI) / 180;

  /* ---- The scale: numbered lines where there's room for a number, finer ones where there's room for a line ---- */
  const evens = typeof ticks === "number" ? ticks : evenly(span, around / (text * 3.1));
  const numbered = Array.isArray(ticks) ? (ticks as readonly number[]) : Array.from({ length: Math.min(200, Math.floor(span / evens + 1e-6) + 1) }, (_, index) => Number((min + index * evens).toPrecision(12)));
  const gap = around / Math.max(1, numbered.length - 1);
  const parts = minor ?? [10, 5, 4, 2].find((each) => gap / each >= Math.max(4.5, size * 0.019)) ?? 1;
  const finer = numbered.slice(0, -1).flatMap((from, index) => Array.from({ length: parts - 1 }, (_, part) => ({ at: from + ((numbered[index + 1] - from) * (part + 1)) / parts, middle: (part + 1) * 2 === parts })));
  const long = round(between(size * (lit ? 0.032 : 0.05), 4, 14));
  const edge = outside ? radius : radius - thick / 2 - (thick ? between(size * (lit ? 0.022 : 0.008), 1.5, 7) : 0);
  const wide = round(between(size / 150, 1, 2.2));
/** Lines of one kind are one path: a scale has a hundred of them, and the browser would work out the styles of each. */
  const lines = (at: readonly number[], length: number, width: number, kind?: string) => {
    if (!at.length) return null;
    const reach = outside ? edge + length : edge - length;
    return <path d={at.map((each) => { const angle = start + shareOf(each) * sweep; return `M${polar(edge, angle).join(" ")}L${polar(reach, angle).join(" ")}`; }).join("")} strokeWidth={width} className="bisel-gauge-tick" data-kind={kind} />;
  };
  const figures = lit ? ticks !== undefined : size >= 104;
  /** Where a number stands: as far from its line at any angle, and however long it is. */
  const seat = (at: number) => {
    const angle = start + shareOf(at) * sweep;
    const turn = (angle * Math.PI) / 180;
    const reach = text * (0.4 + (widthOf(write(at)) / 2) * Math.abs(Math.sin(turn)) + 0.36 * Math.abs(Math.cos(turn)));
    return polar(outside ? edge + long + reach : edge - long - reach, angle);
  };
  /** Every number, or every other one where they'd run into each other. */
  const readable = [1, 2, 5, 10].map((every) => numbered.filter((_, index) => index % every === 0)).find((all) => all.every((at, index) => {
    if (!index) return true;
    const [[x1, y1], [x2, y2]] = [seat(all[index - 1]), seat(at)];
    return Math.abs(y2 - y1) > text * 0.9 || Math.abs(x2 - x1) > text * ((widthOf(write(all[index - 1])) + widthOf(write(at))) / 2 + 0.2);
  })) ?? [];

  /* ---- The band: the zones of a needle's scale, or the light itself ---- */
  const count = look === "segments" ? Math.max(8, Math.round(around / between(size * 0.036, 5, 12))) : 0;
  const stretches = (zones ?? []).map((zone, index) => ({ tone: zone.tone, from: between(shareOf(zone.from), 0, 1), to: between(shareOf(zone.to ?? zones![index + 1]?.from ?? max), 0, 1) }));
  const toneAt = (share: number) => stretches.findLast((each) => share >= each.from && share <= each.to)?.tone ?? tone;
  const band = (from: number, to: number, corner: number) => {
    const turn = (start * Math.PI * radius) / 180;
    return arcPath(turn + from * around, turn + to * around, radius, thick, corner, corner);
  };
  const corner = Math.min(2, thick * 0.12);
  const bands = new Map<string, string>();
  const paint = (each: LampTone, d: string) => bands.set(each, (bands.get(each) ?? "") + d);
  if (count) for (let index = 0; index < count; index++) paint(toneAt((index + 0.5) / count), band((index + 0.17) / count, (index + 0.83) / count, corner));
  else if (lit) {
    const cuts = [...new Set([0, 1, ...stretches.flatMap((each) => [each.from, each.to])])].sort((one, other) => one - other);
    cuts.slice(1).forEach((to, index) => paint(toneAt((cuts[index] + to) / 2), band(cuts[index], to, 0)));
  } else for (const each of stretches) paint(each.tone, band(each.from, each.to, 0));
  const whole = lit ? (count ? [...bands.values()].join("") : band(0, 1, 0)) : "";

  /* ---- What moves. Only the first render says where; after that the loop does ---- */
  const root = useRef<HTMLDivElement>(null);
  const [first] = useState(() => between(shareOf(value ?? min), 0, 1));
  const now = useRef(value ?? min);
  const needle = useRef<Moving>({ at: first, speed: 0 });
  const high = useRef<Moving & { left: number }>({ at: first, speed: 0, left: 0 });
  const draw = (at: number) => {
    const element = root.current;
    if (!element) return;
    const found = (name: string) => element.getElementsByClassName(`bisel-gauge-${name}`)[0];
    if (!lit) {
      turnTo(found("hand"), start + at * sweep);
      turnTo(found("shade"), start + at * sweep);
      return;
    }
    const share = between(at, 0, 1);
    // Whole pieces only, and the cut goes between two of them.
    const turned = (count ? Math.round(share * count) / count : share) * sweep;
    [...element.getElementsByClassName("bisel-gauge-cut")].forEach((cut, index) => {
      const from = start + 180 * (index + 1);
      const by = between(turned - index * 180, 0, 180) - 180;
      turnTo(cut, by);
      turnTo(cut.firstElementChild, -from - by);
      cut.toggleAttribute("data-empty", by <= -180);
    });
    turnTo(found("lead"), start + turned);
    found("lead")?.toggleAttribute("data-empty", turned <= 0);
  };
  /** The highest it has been: a hand of its own, or the piece that's still lit. */
  const mark = (at: number) => {
    const piece = root.current?.getElementsByClassName("bisel-gauge-peak")[0];
    const index = Math.max(0, Math.round(at * count) - 1);
    turnTo(piece, start + (count ? (index + 0.5) / count : at) * sweep);
    if (count) piece?.setAttribute("data-lamp", toneAt((index + 0.5) / count));
  };
  const waking = useRef(0);
  const zone = useRef<GaugeZone | null>(null);
  const pegged = useRef(false);
  const spoken = useRef({ at: Number.NEGATIVE_INFINITY, text: "" });
  const clock = useRef(0);
  /** Figures that change faster than this can't be read, but the last one always gets there. */
  const tell = (rested: boolean) => {
    const words = say(now.current, false);
    if (words === spoken.current.text || (!rested && clock.current - spoken.current.at < 0.09)) return;
    spoken.current = { at: clock.current, text: words };
    const shown = root.current?.getElementsByClassName("bisel-gauge-value")[0];
    if (shown) reword(shown, words);
  };
  const shaken = useRef(0);
  /** How much it shivers where it stands. It's the graphics card that shakes it: a needle at rest needs no script. */
  const shiver = (at: number) => {
    const load = tremble && !lit ? Math.round(12 * tremble * between((at - 0.35) / 0.65, 0, 1) ** 1.6) / 10 : 0;
    const hand = root.current?.getElementsByClassName("bisel-gauge-hand")[0] as HTMLElement | undefined;
    if (load === shaken.current || !hand) return;
    shaken.current = load;
    hand.style.setProperty("--shiver", `${load}deg`);
    hand.toggleAttribute("data-shiver", load > 0);
  };
  const read = useRef(0);
  const step = (seconds: number) => {
    waking.current -= seconds;
    const goal = waking.current > 0 ? 1 : between(shareOf(now.current), -PEG, 1 + PEG);
    const it = needle.current;
    clock.current += seconds;
    if (prefersReducedMotion()) Object.assign(it, { at: goal, speed: 0 });
    else spring(it, goal, seconds, 0.2 + mass * 0.42, 1 - mass * 0.52);
    const end = it.at <= -PEG ? "min" : it.at >= 1 + PEG ? "max" : null;
    if (end && !lit) {
      const speed = Math.abs(it.speed);
      it.at = end === "min" ? -PEG : 1 + PEG;
      it.speed *= -0.34;
      if (!pegged.current && speed > 0.25) onPeg?.(end);
    }
    pegged.current = Boolean(end);
    const rested = waking.current <= 0 && Math.abs(it.at - goal) < 0.0004 && Math.abs(it.speed) < 0.004;
    if (rested) {
      Object.assign(it, { at: goal, speed: 0 });
      waking.current = -1;
    }
    draw(it.at);
    shiver(it.at);
    const top = high.current;
    if (peak !== false && waking.current <= -0.8) {
      if (it.at >= top.at) Object.assign(top, { at: between(it.at, 0, 1), speed: 0, left: typeof peak === "number" ? peak / 1000 : Infinity });
      else if ((top.left -= seconds) <= 0) {
        top.speed += seconds * 0.9;
        top.at = Math.max(between(it.at, 0, 1), top.at - top.speed * seconds);
      }
      mark(top.at);
    }
    const here = zoneAt(zones, now.current);
    if (here !== zone.current) onZoneChange?.((zone.current = here));

    const falling = typeof peak === "number" && top.at > between(it.at, 0, 1);
    const more = !rested || falling;
    tell(rested);
    if (rested || clock.current - read.current > 1) {
      read.current = clock.current;
      root.current?.setAttribute("aria-valuenow", String(between(now.current, min, max)));
      root.current?.setAttribute("aria-valuetext", say(now.current, true));
    }
    return more;
  };
  const settle = () => {
    needle.current = { at: between(shareOf(now.current), -PEG, 1 + PEG), speed: 0 };
    draw(needle.current.at);
    shiver(needle.current.at);
  };
  const go = useInstrument(root, step, settle);
  useIsomorphicLayoutEffect(() => {
    waking.current = wake && !prefersReducedMotion() ? 0.62 : -1;
  }, []);
  // A new size is a new drawing, and the hand has to be put on it.
  useIsomorphicLayoutEffect(() => draw(needle.current.at), [size, look, shape, count]);
  useIsomorphicLayoutEffect(() => {
    if (value === undefined) return;
    now.current = value;
    if (still()) settle();
    go();
  }, [value, min, max, tremble]);
  useImperativeHandle(ref, () => ({
    set: (next) => {
      now.current = next;
      go();
    },
    reset: () => {
      high.current = { at: 0, speed: 0, left: 0 };
      go();
    },
  }), [go]);

  /* ---- Drawing ---- */
  const share = (each: number, of = size) => `${round((each / of) * 100)}%`;
  const box = radius + thick / 2 + size * 0.1;
  const light = (
    <svg aria-hidden viewBox={`${-box} ${-box} ${box * 2} ${box * 2}`}>
      <g className="bisel-gauge-bloom" style={{ filter: `blur(${round(thick * 0.4)}px)` }}>{[...bands].map(([each, d]) => <path key={each} data-lamp={each} d={d} />)}</g>
      <g className="bisel-gauge-light">{[...bands].map(([each, d]) => <path key={each} data-lamp={each} d={d} />)}</g>
    </svg>
  );
  const hand = round(between(size * 0.017, 2, 6));
  const tip = edge + (outside ? long * 0.55 : -long * 0.3);
  const tail = outside ? 0 : size * (shape === "half" ? 0.075 : 0.1);
  const shaft = `M${-hand / 2} 0L${-hand * 0.16} ${-tip}H${hand * 0.16}L${hand / 2} 0L${hand * 0.72} ${tail}H${-hand * 0.72}Z`;
  /** Cut along its middle, with one side of the cut to the light. */
  const facet = `M0 ${-tip}H${hand * 0.16}L${hand / 2} 0L${hand * 0.72} ${tail}H0Z`;
  const hub = round(size * 0.115);
  // The square the hands turn in, with where they turn in its middle.
  const square = { left: share(x - size), top: share(y - size, height), width: "200%", aspectRatio: 1 };
  const arm = (name: string, inside: ReactNode, turned = start + first * sweep) => <span aria-hidden className={`bisel-gauge-arm bisel-gauge-${name}`} style={{ ...square, transform: `rotate(${round(turned)}deg)` }}><svg viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`}>{inside}</svg></span>;
  const at = round((count ? Math.round(first * count) / count : first) * sweep);
  const written = (
    <span className="bisel-gauge-words" style={{ top: share(outside ? height * 0.5 : shape === "round" ? (lit ? 0 : size * 0.64) : lit ? size * 0.2 : size * 0.578, height), height: lit ? share(shape === "round" ? size : height - size * 0.2, height) : undefined, fontSize: `${lit ? 19 : shape === "half" ? 9.5 : 10.5}cqi` }}>
      {figure && <span aria-hidden className="bisel-gauge-value">{say(value ?? min, false)}</span>}
      {children && <span className="bisel-gauge-unit">{children}</span>}
    </span>
  );
  return (
    <div
      ref={root}
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={between(value ?? min, min, max)}
      aria-valuetext={say(value ?? min, true)}
      {...props}
      data-look={look}
      data-shape={shape}
      data-lamp={tone}
      className={cn("bisel-gauge", className)}
      style={style}
    >
      {/* Nothing but its size: a picture gives way in a narrow place, and a box doesn't. */}
      <svg aria-hidden width={size} height={height} viewBox={`0 0 ${size} ${height}`} className="bisel-gauge-size" />
      <span className="bisel-gauge-body" style={{ "--rim": `${round((rim / size) * 100)}cqi` } as CSSProperties}>
        {!lit && <span aria-hidden className="bisel-gauge-face" />}
        <svg aria-hidden viewBox={`${-x} ${-y} ${size} ${height}`} className="bisel-gauge-scale">
          {outside && <path d={`M${polar(radius, start).join(" ")}A${radius} ${radius} 0 0 1 ${polar(radius, start + sweep).join(" ")}`} strokeWidth={wide} className="bisel-gauge-line" />}
          {lit ? (
            <>
              <path d={whole} className="bisel-gauge-groove" />
              <path d={whole} className="bisel-gauge-track" clipPath={`url(#${id}clip)`} transform={`translate(0 ${round(Math.min(1.5, thick * 0.14))})`} />
              <clipPath id={`${id}clip`}><path d={whole} transform={`translate(0 ${-round(Math.min(1.5, thick * 0.14))})`} /></clipPath>
            </>
          ) : [...bands].map(([each, d]) => <path key={each} data-lamp={each} d={d} className="bisel-gauge-zone" />)}
          {lines(finer.filter((each) => !each.middle).map((each) => each.at), long * 0.52, round(wide * 0.6), "fine")}
          {lines(finer.filter((each) => each.middle).map((each) => each.at), long * 0.74, round(wide * 0.6), "middle")}
          {lines(numbered, long, wide)}
          {!lit && [-PEG, 1 + PEG].map((each) => { const [px, py] = polar(tip * 0.93, start + each * sweep + (each < 0 ? -1.2 : 1.2)); return <circle key={each} cx={px} cy={py} r={round(size * 0.007)} className="bisel-gauge-pin" />; })}
          {figures && readable.map((each) => { const [px, py] = seat(each); return <text key={each} x={px} y={py} fontSize={text} className="bisel-gauge-number">{write(each)}</text>; })}
        </svg>
        {(figure || children) && written}
        {lit && (
          <span aria-hidden className="bisel-gauge-ring" style={{ left: share(x - box), top: share(y - box, height), width: share(box * 2) }}>
            {[0, 1].slice(0, sweep > 180 ? 2 : 1).map((index) => {
              const from = start + 180 * (index + 1);
              const by = between(at - index * 180, 0, 180) - 180;
              // The second begins under the first, so that no hairline shows between them.
              return <span key={index} className="bisel-gauge-half" style={{ transform: `rotate(${from}deg)` }}><span className="bisel-gauge-cut" data-empty={by <= -180 || undefined} style={{ transform: `rotate(${by}deg)` }}><span style={{ transform: `rotate(${-from - by}deg)` }}>{light}</span></span></span>;
            })}
          </span>
        )}
        {lit && look === "arc" && arm("lead", <line y1={-radius - thick / 2} y2={-radius + thick / 2} strokeWidth={round(between(size * 0.009, 1.5, 3))} />, start + at)}
        {lit && peak !== false && arm("peak", count ? <path d={arcPath((-0.33 * around) / count, (0.33 * around) / count, radius, thick, corner, corner)} /> : <path d={`M-1 ${-radius - thick / 2}h2v${thick}h-2Z`} />)}
        {!lit && (
          <>
            <span aria-hidden className="bisel-gauge-hands">
              <span className="bisel-gauge-cast">{arm("shade", <><path d={shaft} />{!outside && <circle r={hub / 2} />}</>)}</span>
              {peak !== false && arm("peak", <path d={`M${-hand * 0.17} 0V${-tip}h${hand * 0.34}V0Z`} />)}
              {arm("hand", <><path d={shaft} /><path d={facet} className="bisel-gauge-facet" /></>)}
            </span>
            {outside ? <span aria-hidden className="bisel-gauge-lip"><span /></span> : <span aria-hidden className="bisel-gauge-hub" style={{ left: share(x - hub / 2), top: share(y - hub / 2, height), width: share(hub) }} />}
            <span aria-hidden className="bisel-gauge-glass" />
          </>
        )}
      </span>
    </div>
  );
}
