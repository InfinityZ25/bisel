"use client";

import { Fragment, useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { widthOf, type LampTone } from "../lib/instruments.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { setNativeValue, useMergedRefs } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, type LiveSpring } from "../lib/spring.js";
import { between, detent, snap, undetent } from "../lib/steps.js";

import { useField, useFormReset } from "./field.js";

/*
 * Both are drawn in ems, twenty of them high or wide. The throttle turns about
 * an axle behind the panel: its slot runs over a drum of this radius, and its
 * grip stands so far out from that. Seen from the front, a turn is a sine.
 */
const [DRUM, STEM, TILT] = [8.2, 3.4, 48];
const REACH = DRUM + STEM;
/** The arc goes round its middle, this far to each side of the top, with its grip outside the rim. */
const TURN = 112;
/** How far to the side a grip goes to get round the gate, in ems. */
const ASIDE = 1.8;
/** How far from a notch it's drawn into it, as a part of the whole way. */
const CATCH = 0.085;

const round = (value: number) => Math.round(value * 1000) / 1000;
const sine = (angle: number) => Math.sin((angle * Math.PI) / 180);
const leaning = (at: number) => -TILT + 2 * TILT * at;
/** How high above the middle the grip of the throttle is seen, in ems. */
const heightOf = (at: number) => REACH * sine(leaning(at));
const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

type Look = "throttle" | "arc";
type Part = "stem" | "grip" | "ribs" | "cast" | "arm";
/** Where every part is when it's so far along, and so far round the gate. */
const poses: Record<Look, (at: number, aside: number) => Partial<Record<Part, string>>> = {
  throttle(at, aside) {
    const angle = leaning(at);
    const x = round(-ASIDE * aside);
    return {
      stem: `translate(${x}em, ${round(-DRUM * sine(angle))}em) scaleY(${round(-STEM * sine(angle))})`,
      grip: `translate(${x}em, ${round(-REACH * sine(angle))}em)`,
      // What's further from the panel throws its shadow further.
      cast: `translate(${x}em, ${round(-REACH * sine(angle) + 1.7 * sine(90 - angle) - 0.3)}em)`,
      ribs: `translateY(${round(angle * -0.021)}em)`,
    };
  },
  arc(at, aside) {
    const arm = `rotate(${round(-TURN + 2 * TURN * at)}deg)`;
    return { arm, cast: arm, grip: `translateY(${round(aside * -0.8)}em)` };
  },
};

export type LeverDetent = { value: number; label?: ReactNode };

export type LeverProps = Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "size" | "children"> & {
  /** "throttle" goes up and down over a drum. "arc" goes round a dial, as the telegraph on a ship's bridge does, and lights what it stands at. */
  look?: Look;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Notches it falls into, with what's written beside them. It stands between them just as well, if the step lets it. */
  detents?: readonly LeverDetent[];
  /** It stops here on the way down, and goes on only once a hand takes it round to the side; from the keyboard, with another press. A press further down doesn't get past it. For reverse, or for off. */
  gate?: number;
  /** What's written at the foot of an arc, to each side of it, when the same words stand on both: "Astern" and "Ahead". */
  ends?: readonly [ReactNode, ReactNode];
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go. */
  onValueCommit?: (value: number) => void;
  /** As it falls into a notch: for a click. */
  onDetent?: (value: number) => void;
  /** As it comes up against the gate: for a thud. */
  onGate?: () => void;
  /** Writes the value for a screen reader. In a notch it hears the notch's own words first, unless these say them too. */
  format?: (value: number) => string;
  tone?: LampTone;
  /** How high a throttle is, or how wide an arc, in pixels. */
  size?: number;
};

/**
 * A lever with some weight to it: power, speed, how much of something, with
 * notches it falls into and a gate before what's behind it. It stays where
 * it's left. For a plain amount, a Slider takes less room.
 */
export function Lever({ look = "throttle", value, defaultValue, min = 0, max = 100, step = 1, detents = [], gate, ends, onValueChange, onValueCommit, onDetent, onGate, format = String, tone = "accent", size = 260, className, style, onKeyDown, onKeyUp, ref, ...props }: LeverProps) {
  const id = useId();
  const field = useField(props);
  const [own, setOwn] = useState(defaultValue ?? between(gate ?? 0, min, max));
  const now = value ?? own;
  const span = max - min || 1;
  const share = (each: number) => (between(each, min, max) - min) / span;
  const beyond = (each: number) => gate !== undefined && each < gate;

  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [first] = useState(() => poses[look](share(now), beyond(now) ? 1 : 0));

  const at = useRef<LiveSpring>(null);
  const aside = useRef<LiveSpring>(null);
  const past = useRef<LiveSpring>(null);
  const draw = () => {
    const pose = poses[look](at.current!.value + past.current!.value, aside.current!.value);
    for (const part of root.current?.querySelectorAll<HTMLElement>("[data-part]") ?? []) part.style.transform = pose[part.dataset.part as Part] ?? "";
  };
  const latest = useRef(draw);
  useIsomorphicLayoutEffect(() => {
    latest.current = draw;
  });
  useIsomorphicLayoutEffect(() => {
    const redraw = () => at.current && aside.current && past.current && latest.current();
    const springs = [share(now), beyond(now) ? 1 : 0, 0].map((from) => createSpring(from, redraw, 0.0004));
    [at.current, aside.current, past.current] = springs;
    return () => springs.forEach((spring) => spring.stop());
  }, []);
  useIsomorphicLayoutEffect(() => latest.current(), [look]);

  const holding = useRef(false);
  const [target, side] = [share(now), beyond(now) ? 1 : 0];
  useIsomorphicLayoutEffect(() => {
    if (holding.current) return;
    for (const [spring, to] of [[at.current!, target], [aside.current!, side]] as const) {
      if (keyboardInitiated()) spring.jump(to);
      else if (spring.target !== to) spring.to(to, { response: 0.42, damping: 0.86 });
    }
  }, [target, side]);

  const say = (next: number) => {
    if (input.current && Number(input.current.value) !== next) setNativeValue(input.current, String(next));
  };
  /** From anywhere but a hand on the grip, the gate is a stop of its own: the next go takes it through. */
  const repeating = useRef(false);
  const admit = (next: number) => (gate === undefined || next >= gate || now < gate || (now === gate && !repeating.current) ? next : gate);
  const nearest = (each: number) => detents.reduce<{ value: number; off: number } | null>((best, { value }) => {
    const off = each - share(value);
    return !best || Math.abs(off) < Math.abs(best.off) ? { value, off } : best;
  }, null);
  // Close together, each holds up to half-way to the next.
  const places = detents.map((each) => share(each.value)).sort((a, b) => a - b);
  const reach = Math.min(CATCH, ...places.slice(1).map((each, index) => (each - places[index]) / 2 || CATCH));
  /** What a hand here makes of it: drawn towards a notch when it's near one. */
  const seat = (raw: number) => {
    const inside = between(raw, 0, 1);
    const near = nearest(inside);
    if (!near || Math.abs(near.off) >= reach) return { next: snap(min + inside * span, min, max, step), drawn: inside };
    const off = detent(near.off / (2 * reach)) * 2 * reach;
    return { next: Math.abs(near.off) < reach * 0.62 ? near.value : snap(min + (share(near.value) + off) * span, min, max, step), drawn: share(near.value) + off };
  };
  /** The other way round: where the hand would be for it to stand there. */
  const under = (drawn: number) => {
    const near = nearest(drawn);
    return near && Math.abs(near.off) < reach ? share(near.value) + undetent(near.off / (2 * reach)) * 2 * reach : drawn;
  };

  const release = useRelease();
  useFormReset(input, () => {
    const back = defaultValue ?? (value === undefined ? between(gate ?? 0, min, max) : now);
    if (back === now) return;
    setOwn(back);
    onValueChange?.(back);
  });
  useEffect(() => () => void (holding.current = false), []);

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    const element = root.current;
    if (!element || isOff(element) || event.button !== 0 || release.current) return;
    const box = element.querySelector(".bisel-lever-scene")!.getBoundingClientRect();
    const em = look === "arc" ? box.width / 20 : box.height / 20;
    const middle = { x: box.left + 10 * em, y: box.top + 10 * em };
    const angleAt = (point: { clientX: number; clientY: number }) => (Math.atan2(point.clientX - middle.x, middle.y - point.clientY) * 180) / Math.PI;
    const awayAt = (point: { clientX: number; clientY: number }) => Math.hypot(point.clientX - middle.x, point.clientY - middle.y);
    const onGrip = Boolean((event.target as Element).closest(".bisel-lever-grip"));
    const begun = under(at.current!.value);
    /** How far along a hand is that has gone from where it took hold. */
    let raw = begun;
    let angle = angleAt(event);
    const start = REACH * sine(leaning(begun));
    const top = heightOf(1);
    const follow = (moved: { clientX: number; clientY: number }) => {
      if (look === "arc") {
        const next = angleAt(moved);
        raw = between(raw + turnTo(angle, next) / (2 * TURN), -0.4, 1.4);
        angle = next;
        return;
      }
      const height = start + (event.clientY - moved.clientY) / em;
      const inside = between(height, -top, top);
      raw = (Math.asin(inside / REACH) * (180 / Math.PI) + TILT) / (2 * TILT) + (height - inside) / (2 * top);
    };

    if (!onGrip) {
      // Pressed anywhere else on it, it goes there. A finger that moves on was scrolling.
      const unfollow = followPress(event, () => {}, (up) => {
        done();
        if (Math.hypot(up.clientX - event.clientX, up.clientY - event.clientY) > 8) return;
        const height = (middle.y - up.clientY) / em;
        const to = look === "arc" ? (angleAt(up) + TURN) / (2 * TURN) : (Math.asin(between(height, -top, top) / REACH) * (180 / Math.PI) + TILT) / (2 * TILT);
        const { next } = seat(to);
        focusByHand(input.current);
        // A press is no hand on the grip, and the gate holds. Already there, it shows which way is round.
        repeating.current = true;
        say(next);
        repeating.current = false;
        if (beyond(next) && now === gate) {
          if (!prefersReducedMotion()) aside.current!.to(0, { response: 0.4, damping: 0.4, velocity: 6 });
          return;
        }
        onValueCommit?.(Number(input.current?.value));
      }, () => done());
      const done = () => {
        release.current = null;
        unfollow();
      };
      release.current = done;
      return;
    }

    let through = beyond(Number(input.current?.value));
    /** Where the hand came up against the gate. */
    let stopped: { x: number; away: number } | null = null;
    const letGoCursor = holdCursor("grabbing");
    holding.current = true;
    element.setAttribute("data-held", "");
    focusByHand(input.current);
    at.current!.jump(at.current!.value);
    const shut = gate === undefined ? 0 : share(gate);
    const move = (moved: globalThis.PointerEvent) => {
      follow(moved);
      let to = raw;
      if (gate !== undefined && !through && raw < shut) {
        const here = { x: moved.clientX, away: awayAt(moved) };
        if (!stopped) onGate?.();
        stopped ??= here;
        const gone = (look === "arc" ? here.away - stopped.away : stopped.x - here.x) / (ASIDE * em);
        through = gone > 0.55;
        if (through) aside.current!.to(1, { response: 0.22 });
        else {
          to = shut;
          aside.current!.jump(between(gone, 0, 1));
        }
      } else if (through && raw > shut + 0.004) {
        through = false;
        aside.current!.to(0, { response: 0.22 });
      }
      if (!through && stopped && raw >= shut) {
        stopped = null;
        aside.current!.to(0, { response: 0.22 });
      }
      const { next, drawn } = seat(to);
      at.current!.jump(drawn);
      const over = raw - to + (to - between(to, 0, 1));
      const give = over && !prefersReducedMotion() ? rubberband(over, 0.05, 0.5) : 0;
      if (give || past.current!.value) past.current!.jump(give);
      say(next);
    };
    const end = () => {
      release.current = null;
      holding.current = false;
      element.removeAttribute("data-held");
      letGoCursor();
      unfollow();
      const value = Number(input.current?.value);
      past.current!.to(0, { response: 0.3, damping: 0.6 });
      // It drops into its notch, and gives a little as it does.
      at.current!.to(share(value), { response: 0.2, damping: 0.6 });
      aside.current!.to(beyond(value) ? 1 : 0, { response: 0.24 });
      onValueCommit?.(value);
    };
    const unfollow = followPress(event, move, end);
    release.current = end;
  };

  const label = detents.find((each) => each.value === now)?.label;
  const said = format === String ? undefined : format(now);
  // "Slow" is both ways on a ship, and "Slow ahead" isn't.
  const spoken = typeof label !== "string" || said?.toLowerCase().includes(label.toLowerCase()) ? said : [label, said].filter(Boolean).join(", ");
  const part = (name: Part) => ({ "data-part": name, style: { transform: first[name] } });
  const toNotch = (by: number) => {
    const next = detents.map((each) => each.value).filter((each) => (each - now) * by > 0).sort((a, b) => (a - b) * by)[0];
    if (next !== undefined) say(next);
    return next !== undefined;
  };
  return (
    <span
      ref={root}
      data-look={look}
      data-lamp={tone}
      data-gate={gate !== undefined || undefined}
      data-disabled={field.disabled || undefined}
      onPointerDown={onPointerDown}
      onMouseDown={(event) => event.preventDefault()}
      className={cn("bisel-lever", className)}
      style={{ "--em": `${size / 20}px`, ...style } as CSSProperties}
    >
      <input
        {...field}
        ref={useMergedRefs(input, ref)}
        type="range"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={now}
        aria-orientation={look === "throttle" ? "vertical" : undefined}
        aria-valuetext={spoken}
        onChange={(event) => {
          const asked = Number(event.target.value);
          const next = holding.current ? asked : admit(asked);
          if (next !== asked) onGate?.();
          if (next === now) return;
          setOwn(next);
          onValueChange?.(next);
          if (detents.some((each) => each.value === next)) onDetent?.(next);
        }}
        onKeyDown={both(onKeyDown, (event) => {
          repeating.current = event.repeat;
          // From notch to notch, when there are any that way.
          if ((event.key === "PageUp" || event.key === "PageDown") && toNotch(event.key === "PageUp" ? 1 : -1)) event.preventDefault();
        })}
        onKeyUp={both(onKeyUp, (event) => {
          repeating.current = false;
          if (/^(Arrow|Page|Home|End)/.test(event.key)) onValueCommit?.(now);
        })}
        className="bisel-lever-input"
      />
      {look === "throttle" ? <Throttle {...{ detents, share, now, gate, part }} /> : <Arc {...{ id, detents, share, now, gate, part, ends, least: between(190 / size, 0.6, 0.9) }} />}
    </span>
  );
}

type Drawn = { detents: readonly LeverDetent[]; share: (value: number) => number; now: number; gate?: number; part: (name: Part) => { "data-part": Part; style: CSSProperties } };

/** Fine lines about as far apart as each other, that come out even between one notch and the next. */
const fine = (notches: number[]) => [...new Set([0, ...notches, 1])].sort((a, b) => a - b).flatMap((from, index, all) => {
  const gap = (all[index + 1] ?? from) - from;
  const many = Math.max(1, Math.round(gap * 20));
  return Array.from({ length: gap ? many - 1 : 0 }, (_, line) => round(from + (gap * (line + 1)) / many));
});

function Throttle({ detents, share, now, gate, part }: Drawn) {
  const wide = gate === undefined ? 6.4 : 6.4 + ASIDE;
  const lane = wide - 3.2;
  const slotAt = (at: number) => round(10 - DRUM * sine(leaning(at)));
  const slot = gate === undefined ? `M${lane} ${slotAt(1)}V${slotAt(0)}` : `M${lane} ${slotAt(1)}V${slotAt(share(gate))}H${lane - ASIDE}V${slotAt(0)}`;
  // Lines on the drum, closer together the further it turns away.
  const turns = Array.from({ length: 27 }, (_, index) => round(10 - DRUM * sine(-78 + index * 6)));
  /** Where the grip stands when it's at the gate. */
  const shut = gate === undefined ? 0 : round(10 - heightOf(share(gate)));
  return (
    <>
      <span aria-hidden className="bisel-lever-scene" style={{ width: `${wide}em` }}>
        <svg viewBox={`0 0 ${wide} 20`} className="bisel-lever-drum">
          {turns.map((y) => <path key={y} d={`${shut && Math.abs(y - shut) < 2.2 ? "" : `M0.35 ${y}h0.9`}M${wide - 1.25} ${y}h0.9`} className="bisel-lever-knurl" />)}
          {gate !== undefined && (
            <>
              {/* It begins under the grip that's at the gate, and beside that one is painted which way is round. */}
              <path d={`M0 ${round(shut + 1.6)}H${wide}V20H0Z`} className="bisel-lever-behind" />
              <path d={`M1.85 ${shut - 0.5}H1.5Q1 ${shut - 0.5} 1 ${shut}V${round(shut + 1.05)}M0.5 ${round(shut + 0.6)}l0.5 0.55l0.5 -0.55`} className="bisel-lever-round" />
            </>
          )}
          <path d={slot} className="bisel-lever-edge" />
          <path d={slot} className="bisel-lever-slot" />
        </svg>
        <span className="bisel-lever-middle" style={{ left: `${lane}em` }}>
          <span className="bisel-lever-stem" {...part("stem")} />
          <span className="bisel-lever-cast" {...part("cast")} />
          <span className="bisel-lever-grip" {...part("grip")}><span><span {...part("ribs")} /></span></span>
        </span>
      </span>
      <span aria-hidden className="bisel-lever-scale">
        {fine(detents.map((each) => share(each.value))).map((at) => <i key={at} style={{ top: `${round(10 - heightOf(at))}em` }} />)}
        <span>
          {detents.map((each) => (
            <span key={each.value} data-on={each.value === now || undefined} data-behind={(gate !== undefined && each.value < gate) || undefined} style={{ top: `calc(var(--em) * ${round(10 - heightOf(share(each.value)))})` }}>{each.label ?? each.value}</span>
          ))}
        </span>
      </span>
    </>
  );
}

function Arc({ id, detents, share, now, gate, part, ends, least }: Drawn & { id: string; ends?: LeverProps["ends"]; least: number }) {
  const places = detents.map((each) => ({ ...each, angle: -TURN + 2 * TURN * share(each.value) })).sort((a, b) => a.angle - b.angle);
  const nearest = places.reduce((best, each, index) => (Math.abs(each.value - now) < Math.abs((places[best]?.value ?? Number.POSITIVE_INFINITY) - now) ? index : best), 0);
  const edges = places.map((each, index) => [index ? (places[index - 1].angle + each.angle) / 2 : each.angle - 14, index < places.length - 1 ? (each.angle + places[index + 1].angle) / 2 : each.angle + 14]);
  /** What no notch takes, at the bottom. */
  const foot = places.length > 0 && edges.at(-1)![1] < 160 ? [edges.at(-1)![1], edges[0][0] + 360] : null;
  return (
    <span aria-hidden className="bisel-lever-scene">
      <span className="bisel-lever-housing" />
      <svg viewBox="0 0 20 20" className="bisel-lever-face">
        {foot && (
          <>
            {(ends ? [[foot[0], 180], [180, foot[1]]] : [foot]).map(([from, to]) => <path key={from} d={sector(from, to)} className="bisel-lever-plate" />)}
            {ends ? [180, foot[0]].map((from, index) => <Word key={from} id={`${id}-end-${index}`} from={from} to={index ? 180 : foot[1]} least={least}>{ends[index]}</Word>) : [8.4, 11.6].map((x) => <circle key={x} cx={x} cy="15.1" r="0.26" className="bisel-lever-pin" />)}
          </>
        )}
        {places.map((each, index) => (
          <Fragment key={each.value}>
            <path d={sector(edges[index][0], edges[index][1])} data-on={index === nearest || undefined} data-behind={(gate !== undefined && each.value < gate) || undefined} className="bisel-lever-sector" />
            <Word id={`${id}-${index}`} from={edges[index][0]} to={edges[index][1]} least={least} on={index === nearest}>{each.label ?? each.value}</Word>
          </Fragment>
        ))}
      </svg>
      <span className="bisel-lever-glass" />
      <span className="bisel-lever-under"><span className="bisel-lever-arm" {...part("cast")}><i /></span></span>
      <span className="bisel-lever-arm" {...part("arm")}><i /><span className="bisel-lever-grip" {...part("grip")} /></span>
      <span className="bisel-lever-hub" />
    </span>
  );
}

const pointAt = (radius: number, angle: number) => `${round(10 + radius * sine(angle))} ${round(10 - radius * sine(90 - angle))}`;
/** A stretch of the face, between where its words begin and the rim. */
const sector = (from: number, to: number) => `M${pointAt(6.9, from)}A6.9 6.9 0 0 1 ${pointAt(6.9, to)}L${pointAt(3, to)}A3 3 0 0 0 ${pointAt(3, from)}Z`;
/** How large words are on the face. */
const LARGE = 1.08;
type Line = { text: ReactNode; radius: number };
/**
 * How a text gets into its sector: smaller and further out, where there's more
 * room, then in two lines, and in the end without its end. `wide` is the angle
 * it has, and `least` how small it can get and still be read.
 */
function fitted(text: string, wide: number, low: boolean, least: number): { size: number; lines: Line[] } {
  // As much as there is at the feet of its letters, with a little to spare.
  const room = (radius: number) => (wide * Math.PI * (radius - 0.25)) / 180 - 0.3;
  const sizeOf = (lines: { text: string; radius: number }[]) => Math.min(LARGE, ...lines.map((line) => room(line.radius) / widthOf(line.text)));
  // Under the middle, the line that's read first is the one nearer to it.
  const pair = (first: string, second: string) => [{ text: first, radius: low ? 4.75 : 5.7 }, { text: second, radius: low ? 5.7 : 4.75 }];
  const ways = [
    [{ text, radius: low ? 5.3 : 4.75 }],
    [{ text, radius: low ? 5.7 : 5.3 }],
    ...[...text.matchAll(/\s/g)].map(({ index }) => pair(text.slice(0, index), text.slice(index + 1))),
  ];
  // The first that's as large as they come, or else the one that comes nearest.
  const best = ways.reduce((one, other) => (sizeOf(other) > sizeOf(one) + 0.001 ? other : one));
  const size = round(between(sizeOf(best), least, best.length > 1 ? 0.92 : LARGE));
  const cut = (line: { text: string; radius: number }) => {
    let { text } = line;
    if (widthOf(text) * size <= room(line.radius) + 0.01) return line;
    while (text && widthOf(`${text}…`) * size > room(line.radius)) text = text.slice(0, -1);
    return { ...line, text: `${text}…` };
  };
  return { size, lines: best.map(cut) };
}

/** Written round the face, between two angles: over the top it goes clockwise, and below the middle the other way, so that nothing is upside down. */
function Word({ id, from, to, least, on, children }: { id: string; from: number; to: number; least: number; on?: boolean; children: ReactNode }) {
  const angle = (from + to) / 2;
  const low = Math.abs(angle) > 100;
  const { size, lines } = typeof children === "string" || typeof children === "number" ? fitted(String(children), to - from, low, least) : { size: LARGE, lines: [{ text: children, radius: low ? 5.3 : 4.75 }] };
  const [begin, end] = low ? [angle + 60, angle - 60] : [angle - 60, angle + 60];
  return lines.map(({ text, radius }, index) => (
    <Fragment key={index}>
      <path id={`${id}-${index}`} d={`M${pointAt(radius, begin)}A${radius} ${radius} 0 0 ${low ? 0 : 1} ${pointAt(radius, end)}`} fill="none" />
      <text data-on={on || undefined} style={{ fontSize: `${size}px` }}><textPath href={`#${id}-${index}`} startOffset="50%">{text as string}</textPath></text>
    </Fragment>
  ));
}
