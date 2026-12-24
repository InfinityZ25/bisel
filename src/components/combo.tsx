"use client";

import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ComponentProps, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { reword } from "../lib/reword.js";
import { createSpring, prefersReducedMotion, type LiveSpring } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";
import { lampColor, type LightTone } from "../lib/tone.js";

import { LitText } from "./lit-text.js";
import { useWords } from "./provider.js";

/** Cold to hot. */
const tones: LightTone[] = ["ink", "accent", "highlight", "warn", "bad"];

export type ComboProps = Omit<ComponentProps<"div">, "children"> & {
  /** How many in a row. One more is a hit: it jumps, leans the other way, and the ring is full again. */
  count: number;
  /** Milliseconds without a hit until it's lost. */
  time?: number;
  /** Once, when the ring has run out. Set the count back to 0 here. */
  onLost?: (count: number) => void;
  /** Where it gets hotter: four counts, for the four colours after ink. */
  heats?: [number, number, number, number];
  /** When a hit makes it hotter, from 1 to 4. The moment for a sound, or sparks. One that's hot when it appears doesn't call. */
  onHeat?: (heat: number) => void;
  /** Stops the ring: the game is paused, or something else is on. */
  paused?: boolean;
  /** Under it, in a word or two: what's being counted. It's read after the figure, "8 nails in a row". */
  label?: ReactNode;
  /** The ring, across, in pixels. The figure grows until it's as wide, and then past it. */
  size?: number;
};

const comboWords = { comboOf: say.comboOf, comboLost: say.comboLost };

/** How wide it is with so many digits and a small × before them, in its own letters, and so how much smaller it has to be to pass its ring by only a little. */
const fit = (count: number) => Math.min(1, 1.02 / (0.66 * (0.62 * String(count).length + 0.43)));

/**
 * How many in a row, for as long as they keep coming. Each hit throws it to the
 * other side, so with a steady hand it swings in time. Below two there's only the
 * empty ring, and it's marked data-lost: hide it there if it's in the way. A
 * screen reader can always read how many there are, and is told when it gets
 * hotter and when it's lost, but not at every hit.
 */
export function Combo({ count, time = 2000, onLost, heats = [5, 12, 25, 50], onHeat, paused = false, label, size = 112, className, style, ...props }: ComboProps) {
  const t = useWords(comboWords);
  const figure = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const fuse = useRef<Animation[]>([]);
  const fall = useRef<Animation | null>(null);
  const springs = useRef<{ lean: LiveSpring; jump: LiveSpring; big: LiveSpring } | null>(null);
  const heatOf = (many: number) => heats.filter((each) => many >= each).length;
  const last = useRef({ count: 0, at: 0, way: 1, heat: heatOf(count), fresh: true });
  /** What's drawn: the last there was, while it falls. */
  const [drawn, setDrawn] = useState({ count, lost: count < 2 });
  const [said, say] = useState("");
  const heat = heatOf(drawn.count);
  const acts = useSteady({ lost: () => onLost?.(last.current.count), hotter: (to: number) => onHeat?.(to) });

  useIsomorphicLayoutEffect(() => {
    const draw = () => {
      if (!springs.current || !figure.current) return;
      const { lean, jump, big } = springs.current;
      figure.current.style.transform = `rotate(${lean.value.toFixed(2)}deg) scale(${(big.value + jump.value).toFixed(3)})`;
    };
    springs.current = { lean: createSpring(0, draw, 0.02), jump: createSpring(0, draw, 0.002), big: createSpring(0.72, draw, 0.002) };
    return () => {
      Object.values(springs.current!).forEach((spring) => spring.stop());
      fuse.current.forEach((each) => each.cancel());
      fall.current?.cancel();
      Object.assign(last.current, { count: 0, fresh: true });
    };
  }, []);
  // Said once, and gone: left there it would go on being read when it's no longer so.
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => say(""), 1500);
    return () => clearTimeout(timer);
  }, [said]);

  const drop = (from: number) => {
    // Burnt out it stays so, and fades.
    fuse.current.forEach((each) => each.pause());
    setDrawn({ count: from, lost: true });
    say(from >= heats[0] ? t.comboLost(from) : "");
    const less = prefersReducedMotion();
    const way = last.current.way;
    fall.current = figure.current!.animate(
      less ? { opacity: [1, 0] } : [{ translate: "0 0", rotate: "0deg", opacity: 1, easing: "cubic-bezier(0.3, 0, 0.9, 0.6)" }, { opacity: 1, offset: 0.5 }, { translate: `${way * 12}% 130%`, rotate: `${way * 38}deg`, opacity: 0 }],
      { duration: less ? 200 : 460, fill: "forwards" },
    );
    springs.current!.lean.to(0);
  };

  useIsomorphicLayoutEffect(() => {
    const was = last.current;
    const { fresh } = was;
    was.fresh = false;
    if (count === was.count) return;
    if (count < 2) {
      const seen = was.count >= 2 && !drawn.lost;
      last.current = { ...was, count, heat: 0 };
      if (seen) drop(was.count);
      return;
    }
    const now = performance.now();
    const hit = count > was.count;
    const hotter = heatOf(count);
    const less = prefersReducedMotion();
    fall.current?.cancel();
    const { lean, jump, big } = springs.current!;
    if (drawn.lost) lean.jump(0);
    const large = (0.72 + 0.34 * Math.min(1, count / heats[3]) ** 0.6) * fit(count);
    if (fresh) {
      // It was like this before anyone looked, so it doesn't arrive with a jump.
      big.jump(large);
      if (!less) lean.jump(-was.way * 6);
    } else big.to(large, { response: 0.4 });
    if (less) figure.current!.animate({ opacity: [0.6, 1] }, 160);
    else if (hit && !fresh) {
      // The quicker they come the further it swings, and it's still on its way back when the next one lands.
      const pace = Math.min(1, 260 / Math.max(120, now - was.at));
      lean.to(-was.way * (3 + 7 * pace), { response: 0.34, damping: 0.5 });
      jump.to(0, { velocity: 5.5 + 2.5 * pace, response: 0.26, damping: 0.6 });
    }
    last.current = { count, at: now, way: hit ? -was.way : was.way, heat: hotter, fresh: false };
    if (!fresh) setDrawn({ count, lost: false });
    if (hotter > was.heat) {
      say(t.comboOf(count));
      acts.hotter(hotter);
    }

    fuse.current.forEach((each) => each.cancel());
    const [first, second, ember] = ring.current!.querySelectorAll<HTMLElement>("[data-turns]");
    fuse.current = [
      first.animate({ rotate: ["0deg", "180deg", "180deg"] }, { duration: time, fill: "forwards" }),
      second.animate({ rotate: ["0deg", "0deg", "180deg"] }, { duration: time, fill: "forwards" }),
      ember.animate({ rotate: ["0deg", "360deg"] }, { duration: time, fill: "forwards" }),
    ];
    if (paused) fuse.current.forEach((each) => each.pause());
    fuse.current[2].finished.then(() => {
      const lost = last.current.count;
      drop(lost);
      acts.lost();
      // Unless the count goes back to nothing the next hit goes on from here.
      last.current.at = 0;
    }, () => {});
  }, [count]);
  useIsomorphicLayoutEffect(() => fuse.current.forEach((each) => (paused ? each.pause() : !drawn.lost && each.playState === "paused" && each.play())), [paused]);

  return (
    <div className={cn("bisel-combo", className)} data-heat={heat} data-lost={drawn.lost || undefined} style={{ "--combo-size": `${size}px`, "--combo-tone": heat ? lampColor(tones[heat]) : "var(--bisel-ink-3)", "--combo-hot": heat / 4, ...style } as CSSProperties} {...props}>
      <span ref={ring} aria-hidden className="bisel-combo-ring">
        <span className="bisel-combo-half"><span data-turns /></span>
        <span className="bisel-combo-half"><span data-turns /></span>
        <span data-turns className="bisel-combo-ember" />
      </span>
      <span ref={figure} aria-hidden className="bisel-combo-figure" style={{ visibility: drawn.count < 2 ? "hidden" : undefined }}>
        <LitText look="embossed" tone={tones[heat]}>×</LitText>
        <LitText look="embossed" tone={tones[heat]}>{String(drawn.count)}</LitText>
      </span>
      {label && <span aria-hidden className="bisel-combo-label text-small font-medium text-ink-2">{label}</span>}
      <span className="sr-only">{!drawn.lost && (label ? <>{drawn.count} {label}</> : t.comboOf(drawn.count))}</span>
      <span role="status" className="sr-only">{said}</span>
    </div>
  );
}

export type PopOptions = {
  /** What it leaps off: an element, or a point on the screen. Without it, whatever the Pops is in. */
  at?: Element | { x: number; y: number } | null;
  tone?: LightTone;
  /** From 0 to 1. Light ones fly up and drift. From 0.7 they're large, land with a slam, hang for a moment and drop. */
  weight?: number;
};

export type PopsHandle = { pop: (text: string | number, options?: PopOptions) => void };

export type PopsProps = {
  /** What to call: pop("+25", { at, tone, weight }). at is what it leaps off, an element or a point on the screen. tone is its colour. weight goes from 0 to 1: light ones fly up and drift, and from 0.7 they land with a slam, hang for a moment and drop. */
  ref?: Ref<PopsHandle>;
  /** How many can be in the air. Past that the oldest makes room. */
  most?: number;
  className?: string;
};

const G = 1700;
/** A throw, as places on the way: the graphics card can go through them by itself. */
function thrown(x: number, y: number, weight: number): Keyframe[] {
  const slam = weight >= 0.7;
  const wait = slam ? 0.24 : 0;
  // To one side or the other and never straight up, or it would come down over what it left.
  const way = Math.random() < 0.5 ? -1 : 1;
  const [across, up] = [way * (0.3 + 0.7 * Math.random()) * (130 - 30 * weight), 470 - 230 * weight];
  const turn = way * (0.3 + 0.7 * Math.random()) * (26 - 8 * weight);
  const long = 0.95 + wait;
  return Array.from({ length: 21 }, (_, step) => {
    const time = (step / 20) * long;
    const fly = Math.max(0, time - wait);
    const size = slam ? 1 + 1.3 * Math.max(0, 1 - time / 0.13) ** 2 - 0.1 * Math.max(0, 1 - Math.abs(time - 0.17) / 0.05) : Math.min(1, 0.35 + time * 7) + 0.14 * Math.max(0, 1 - Math.abs(time - 0.12) / 0.07);
    return {
      transform: `translate(${(x + across * fly).toFixed(1)}px, ${(y - up * fly + (G / 2) * fly * fly).toFixed(1)}px) translate(-50%, -50%) rotate(${(turn * (fly + 0.15)).toFixed(1)}deg) scale(${size.toFixed(3)})`,
      opacity: Math.min(1, Math.max(0, (long - time) / 0.28)) * (step ? 1 : slam ? 0 : 0.6),
    };
  });
}

/**
 * Small figures that leap off a place and fall: points, damage, "critical". One
 * to a page is enough. Take its ref and call pop as often as things happen.
 * They're drawn over everything, they take no room, and nobody has to read them:
 * say it somewhere else too, as in the figure they add to.
 */
export function Pops({ ref, most = 24, className }: PopsProps) {
  const layer = useRef<HTMLDivElement>(null);
  const flying = useRef<{ element: HTMLSpanElement; motion: Animation }[]>([]);
  const spare = useRef<HTMLSpanElement[]>([]);
  useImperativeHandle(ref, () => ({
    pop(text, { at, tone = "accent", weight = 0.3 } = {}) {
      const root = layer.current;
      if (!root || document.hidden) return;
      const spot = at ?? root.parentElement!;
      const box = spot instanceof Element ? spot.getBoundingClientRect() : { x: spot.x, y: spot.y, width: 0, height: 0 };
      if (!root.matches(":popover-open")) root.showPopover();
      const land = (flight: { element: HTMLSpanElement; motion: Animation }) => {
        flight.element.style.visibility = "hidden";
        spare.current.push(flight.element);
        flying.current = flying.current.filter((each) => each !== flight);
      };
      if (flying.current.length >= most) {
        flying.current[0].motion.cancel();
        land(flying.current[0]);
      }
      const element = spare.current.pop() ?? root.appendChild(document.createElement("span"));
      element.className = "bisel-pop";
      reword(element, String(text));
      element.style.cssText = `--lit-c:${lampColor(tone)};--pop-weight:${weight};visibility:visible`;
      // From somewhere over it, so that several at once don't hide one another.
      const x = box.x + box.width * (0.5 + (at instanceof Element || !at ? (Math.random() - 0.5) * 0.5 : 0));
      // A heavy one hangs over it, clear of the lighter ones that leave at the same time.
      const y = weight >= 0.7 ? box.y - 26 : box.y + box.height * 0.3;
      const motion = prefersReducedMotion()
        ? element.animate({ transform: Array(2).fill(`translate(${x}px, ${y - 20}px) translate(-50%, -50%)`), opacity: [1, 1, 0] }, 900)
        : element.animate(thrown(x, y, weight), weight >= 0.7 ? 1190 : 950);
      const flight = { element, motion };
      flying.current.push(flight);
      motion.onfinish = () => {
        land(flight);
        if (!flying.current.length) root.hidePopover();
      };
    },
  }), [most]);
  return <div ref={layer} popover="manual" aria-hidden className={cn("bisel-pops", className)} />;
}
