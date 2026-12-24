"use client";

import { useImperativeHandle, useRef, type ComponentProps, type CSSProperties, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { both } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { spring, useInstrument, type Moving } from "../lib/instruments.js";
import { numberFormat } from "../lib/intl.js";
import { onSize } from "../lib/size.js";
import { prefersReducedMotion } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";
import { lampColor, type LightTone } from "../lib/tone.js";

import { useSettings } from "./provider.js";

export type VesselHandle = {
  /** Hits it, so what's in it slops about. Which side it's hit from, -1 or 1, and how hard, from 0 to 1. */
  knock: (from?: -1 | 1, strength?: number) => void;
};

export type VesselProps = Omit<ComponentProps<"div">, "children" | "ref"> & {
  /** What's in it, for a screen reader: "Oil", "Uploading the drawings". */
  label: string;
  /** How much there is. */
  value: number;
  max?: number;
  /** A round flask, a bar that lies down or stands up as its own proportions say, or the outline of anything, as CSS writes a clip-path. */
  shape?: "round" | "bar" | (string & {});
  /** What it's full of. */
  tone?: LightTone;
  /** A figure or a few words over it. They turn light where the liquid covers them, wave by wave, so they're drawn twice: nothing to press. */
  children?: ReactNode;
  /** Lets the app knock it: something landed beside it, the phone was shaken. */
  ref?: Ref<VesselHandle>;
};

/** How many places of the surface are worked out. Between them it's drawn as a curve. */
const COUNT = 36;
/** How long it takes to slop from one side to the other and back, in seconds, by how wide it is. */
const swing = (width: number) => Math.min(1.15, 0.5 + width / 340);

type Bubble = { x: number; y: number; size: number; speed: number; phase: number };

/**
 * How far along something is, as a liquid. Its surface tilts when the level
 * changes and when it's knocked, climbs a little where it touches the glass, and
 * comes to rest. Then nothing is drawn any more. Press it to disturb it. For
 * what's read at a glance across a page, use Progress: this is for the one worth
 * watching.
 */
export function Vessel({ label, value, max = 100, shape = "round", tone = "accent", children, className, style, ref, onPointerDown, ...props }: VesselProps) {
  const { locale } = useSettings();
  const share = Math.min(1, Math.max(0, value / max || 0));
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sunk = useRef<HTMLDivElement>(null);
  const it = useRef({
    level: { at: share, speed: 0 } as Moving,
    height: new Float32Array(COUNT),
    speed: new Float32Array(COUNT),
    bubbles: [] as Bubble[],
    width: 0, tall: 0, dense: 1, lying: false, mirrored: false,
    paint: null as { body: CanvasGradient; top: CanvasGradient | string; shine: CanvasGradient | string } | null,
    due: 0,
  });

  /** Everything's in pixels of a vessel that stands up: one that lies down is turned on its side as it's drawn. */
  const draw = () => {
    const now = it.current;
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen || !now.width) return;
    const [across, up] = now.lying ? [now.tall, now.width] : [now.width, now.tall];
    if (!now.paint) {
      const { color, outlineColor, textDecorationColor, caretColor } = getComputedStyle(element);
      const body = now.lying ? pen.createLinearGradient(across, 0, 0, 0) : pen.createLinearGradient(0, 0, 0, up);
      body.addColorStop(0, color);
      body.addColorStop(1, outlineColor);
      // Behind words the surface is as dark as what's under it, and the light along its edge is only at its ends.
      const clear = (light: string, dark: string) => {
        if (!sunk.current) return light;
        const paint = pen.createLinearGradient(0, 0, across, 0);
        for (const [at, colour] of [[0.02, light], [0.24, dark], [0.76, dark], [0.98, light]] as const) paint.addColorStop(at, colour);
        return paint;
      };
      now.paint = { body, top: clear(textDecorationColor, `color-mix(in oklab, ${color}, ${outlineColor} 40%)`), shine: clear(caretColor, `color-mix(in srgb, ${caretColor} 30%, transparent)`) };
    }
    const { body, top, shine } = now.paint;
    const { dense } = now;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, element.width, element.height);
    // Up is towards the end of the line for one that lies down.
    if (now.lying) pen.setTransform(0, -dense, now.mirrored ? -dense : dense, 0, now.mirrored ? up * dense : 0, across * dense);
    else pen.setTransform(dense, 0, 0, dense, 0, 0);
    const level = now.level.at;
    // Lying down it's measured from the start, which is the bottom of one that stands.
    const at = (depth: number) => (now.lying ? depth : up - depth);
    // Full, the surface is out of sight above the glass. Until then there's room over it to be seen, however little is missing.
    const full = Math.max(0, (level - 0.99) / 0.01);
    let deep = level * up + 6 * full - 3 * (1 - level) * Number(level < 0.02);
    if (level > 0.001) {
      // Where the surface meets the glass: the whole width, or the chord of a circle.
      const round = shape === "round" ? Math.sqrt(Math.max(0, (up / 2) ** 2 - (deep - up / 2) ** 2)) : across / 2;
      const thick = Math.min(9, round * 0.16) * Math.min(1, Math.max(0, (up - deep) / 12));
      if (!full) deep = Math.min(deep, up - 2 - thick * 0.65);
      const [from, to] = [across / 2 - round, across / 2 + round];
      const calm = Math.min(1, deep / 14, (up - deep + 8) / 14);
      const climb = Math.min(4.5, across * 0.09);
      const front: [number, number][] = [];
      const back: [number, number][] = [];
      for (let index = 0; index < COUNT; index += 1) {
        const x = (index / (COUNT - 1)) * across;
        const edge = Math.max(0, Math.min(x - from, to - x));
        const lift = climb * Math.exp(-edge / 5);
        const side = Math.min(1, edge / (round || 1));
        const bow = thick * Math.sqrt(1 - (1 - side) ** 2);
        const wave = now.height[index] * calm;
        front.push([x, at(deep + wave + lift - bow * 0.35)]);
        back.push([x, at(deep + wave * 0.45 - now.height[COUNT - 1 - index] * calm * 0.2 + lift + bow * 0.65)]);
      }
      const trace = (points: [number, number][]) => {
        for (let index = 1; index < points.length - 1; index += 1) pen.quadraticCurveTo(points[index][0], points[index][1], (points[index][0] + points[index + 1][0]) / 2, (points[index][1] + points[index + 1][1]) / 2);
        pen.lineTo(...points.at(-1)!);
      };
      const floor = at(-8);
      pen.beginPath();
      pen.moveTo(0, floor);
      pen.lineTo(...back[0]);
      trace(back);
      pen.lineTo(across, floor);
      pen.fillStyle = top;
      pen.fill();
      pen.beginPath();
      pen.moveTo(0, floor);
      pen.lineTo(...front[0]);
      trace(front);
      pen.lineTo(across, floor);
      pen.fillStyle = body;
      pen.fill();
      pen.beginPath();
      pen.moveTo(...front[0]);
      trace(front);
      pen.strokeStyle = shine;
      pen.lineWidth = 1.25;
      pen.stroke();
      for (const { x, y, size } of now.bubbles) {
        pen.beginPath();
        pen.arc(x, at(y), size, 0, 7);
        pen.stroke();
      }
      if (sunk.current) {
        const point = ([x, y]: [number, number]) => (now.lying ? `${(now.mirrored ? up - y : y).toFixed(1)}px ${(across - x).toFixed(1)}px` : `${x.toFixed(1)}px ${y.toFixed(1)}px`);
        sunk.current.style.clipPath = `polygon(${[[0, floor], ...back.filter((_, index) => index % 3 === 0 || index === COUNT - 1), [across, floor]].map((each) => point(each as [number, number])).join()})`;
      }
    } else if (sunk.current) sunk.current.style.clipPath = "inset(100% 0 0)";
  };

  const stir = (place: number, power: number, spread = 3) => {
    const { speed } = it.current;
    for (let index = 0; index < COUNT; index += 1) speed[index] += power * Math.exp(-(((index - place * (COUNT - 1)) / spread) ** 2));
  };
  const bubble = (many: number) => {
    const now = it.current;
    const [across, up] = now.lying ? [now.tall, now.width] : [now.width, now.tall];
    if (now.level.at < 0.12 || across < 24) return;
    for (let each = 0; each < many && now.bubbles.length < 9; each += 1) now.bubbles.push({ x: across * (0.25 + Math.random() * 0.5), y: up * now.level.at * Math.random() * 0.45, size: 1.2 + Math.random() * Math.min(3, across * 0.02), speed: 34 + Math.random() * 46, phase: Math.random() * 6 });
  };

  const step = (seconds: number) => {
    const now = it.current;
    const { level, height, speed } = now;
    const [across, up] = now.lying ? [now.tall, now.width] : [now.width, now.tall];
    if (!across) return false;
    const before = level.at;
    spring(level, share, seconds, 0.95);
    if (Math.abs(level.at - share) < 0.0004 && Math.abs(level.speed) < 0.004) Object.assign(level, { at: share, speed: 0 });
    // What's poured in lands in the middle, and what's let out draws it down.
    const poured = (level.at - before) * up;
    if (Math.abs(poured) > 0.05) stir(0.42 + Math.random() * 0.16, poured * 9 * (Math.random() - 0.25), 2.5);
    now.due += Math.max(0, poured) * 0.05;
    if (now.due > 1) {
      now.due = 0;
      bubble(1);
    }
    const pull = ((2 * (COUNT - 1)) / swing(across)) ** 2;
    let restless = 0;
    for (let left = Math.min(seconds, 0.05); left > 0; left -= 1 / 240) {
      const time = Math.min(left, 1 / 240);
      let mean = 0;
      for (let index = 0; index < COUNT; index += 1) {
        const [one, other] = [Math.max(0, index - 1), Math.min(COUNT - 1, index + 1)];
        speed[index] += ((height[one] + height[other] - 2 * height[index]) * pull + (speed[one] + speed[other] - 2 * speed[index]) * 26 - speed[index] * 1.7 - height[index] * 6) * time;
      }
      for (let index = 0; index < COUNT; index += 1) mean += height[index] += speed[index] * time;
      mean /= COUNT;
      restless = 0;
      for (let index = 0; index < COUNT; index += 1) {
        // There's as much of it as there was: what goes up on one side came down from the other.
        height[index] = Math.max(-up * 0.22, Math.min(up * 0.22, height[index] - mean));
        restless = Math.max(restless, Math.abs(height[index]), Math.abs(speed[index]) / 14);
      }
    }
    now.bubbles = now.bubbles.filter((each) => {
      each.phase += seconds * 5;
      each.y += each.speed * seconds;
      each.x += Math.sin(each.phase) * 9 * seconds;
      if (each.y < level.at * up - each.size) return true;
      stir(each.x / across, 16, 1.5);
      return false;
    });
    const still = restless < 0.22 && level.at === share && !now.bubbles.length;
    if (still) {
      height.fill(0);
      speed.fill(0);
    }
    draw();
    return !still;
  };
  /** Where it's going, at once. */
  const settle = () => {
    const now = it.current;
    Object.assign(now.level, { at: share, speed: 0 });
    now.height.fill(0);
    now.speed.fill(0);
    now.bubbles = [];
    draw();
  };
  const go = useInstrument(root, step, settle);
  const acts = useSteady({ settle, draw });

  const knock = (from: number, strength: number, place?: number) => {
    if (prefersReducedMotion()) return;
    const { speed, width, tall, lying } = it.current;
    const across = lying ? tall : width;
    // All of it leans away from the side it was hit on, and where it was touched it's pushed down.
    // A second wave half as long rides on the first, or it would only be a seesaw.
    const push = strength * Math.min(420, 60 + across * 3);
    for (let index = 0; index < COUNT; index += 1) {
      const turn = (Math.PI * index) / (COUNT - 1);
      speed[index] -= push * (from * Math.cos(turn) + 0.45 * Math.cos(2 * turn));
    }
    if (place !== undefined) stir(place, -Math.min(420, 75 + across * 2.5) * strength, 2.5);
    bubble(Math.round(strength * 4));
    go();
  };
  useImperativeHandle(ref, () => ({ knock: (from = -1, strength = 0.6) => knock(from, strength) }));

  useIsomorphicLayoutEffect(() => {
    const element = canvas.current!;
    const now = it.current;
    const repaint = () => {
      now.paint = null;
      acts.draw();
    };
    const stop = onSize([element], () => {
      const [width, tall] = [element.clientWidth, element.clientHeight];
      const { direction } = getComputedStyle(element);
      return () => {
        now.dense = Math.min(2, devicePixelRatio);
        Object.assign(now, { width, tall, lying: width > tall * 1.6, mirrored: direction === "rtl" });
        element.width = Math.round(width * now.dense);
        element.height = Math.round(tall * now.dense);
        repaint();
        root.current?.setAttribute("data-drawn", "");
      };
    });
    // What's on a canvas doesn't change with the theme by itself. Its colours take a millisecond to, and say so when they have.
    element.addEventListener("transitionend", repaint);
    const themed = new MutationObserver(() => requestAnimationFrame(repaint));
    themed.observe(document.documentElement, { attributeFilter: ["data-appearance", "style", "class"] });
    return () => {
      stop();
      themed.disconnect();
      element.removeEventListener("transitionend", repaint);
    };
  }, [acts]);

  const first = useRef(true);
  useIsomorphicLayoutEffect(() => {
    const now = it.current;
    now.paint = null;
    if (first.current) {
      first.current = false;
      return;
    }
    if (prefersReducedMotion()) {
      acts.settle();
      canvas.current!.animate({ opacity: [0.35, 1] }, 200);
      return;
    }
    const jump = share - now.level.at;
    // It tilts as it sets off, more for a large pour than for a drop.
    for (let index = 0; index < COUNT; index += 1) now.speed[index] += Math.cos((Math.PI * index) / (COUNT - 1)) * Math.max(-1, Math.min(1, jump * 2.4)) * Math.min(180, (now.lying ? now.tall : now.width) * 1.8);
    go();
  }, [share]);
  useIsomorphicLayoutEffect(() => {
    it.current.paint = null;
    acts.draw();
  }, [tone, shape]);

  const known = shape === "round" || shape === "bar";
  return (
    <div
      ref={root}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={numberFormat(locale, { style: "percent" }).format(share)}
      {...props}
      onPointerDown={both(onPointerDown, (event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const { lying, mirrored } = it.current;
        const place = lying ? 1 - (event.clientY - box.y) / box.height : (event.clientX - box.x) / box.width;
        knock(place < 0.5 !== (lying && mirrored) ? -1 : 1, 0.55, place);
      })}
      data-shape={known ? shape : "cut"}
      className={cn("bisel-vessel", className)}
      style={{ "--lit-c": lampColor(tone), "--vessel-level": share, ...style } as CSSProperties}
    >
      {!known && <span aria-hidden className="bisel-vessel-rim"><span style={{ clipPath: shape }} /></span>}
      <div className="bisel-vessel-glass" style={known ? undefined : { clipPath: shape }}>
        <canvas ref={canvas} aria-hidden />
        {children !== undefined && <div className="bisel-vessel-words">{children}</div>}
        {children !== undefined && <div ref={sunk} aria-hidden inert className="bisel-vessel-words bisel-vessel-sunk">{children}</div>}
      </div>
    </div>
  );
}
