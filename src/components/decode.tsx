"use client";

import { useRef, useState, useSyncExternalStore, type ComponentProps } from "react";

import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { springEasing } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

export type DecodeProps = Omit<ComponentProps<"span">, "children"> & {
  /** A short label: a word or a few, on one line. A sentence would be a wait. */
  children: string;
  /** Where the first letter comes clear. The others follow. */
  from?: "start" | "middle" | "random";
  /** Milliseconds until all of it can be read, up to 900. */
  duration?: number;
  /** Whether it also comes in this way, the first time it's in view. Without it, only when its words change. */
  arrives?: boolean;
  /** Every time the last letter has come clear. */
  onDecoded?: () => void;
};

/** How long each letter is noise before it's itself, and how long each sign of it stays. */
const NOISE = 280;
const SIGN = 45;
/* What stands in for a letter is about as wide as it, so the word keeps its texture while nobody can read it. */
const narrow = "iljtfr1";
const wide = "mwMW";
const alike: [RegExp, string][] = [[/[iljtfrI1]/, narrow], [/[mwMW]/, wide], [/\d/, "0234567890"], [/[A-Z]/, "ABCDEFGHKLNOPRSTUVXYZ"], [/[a-z]/, "abcdeghknopqsuvxyz"]];
/** Letters that join, or that sit on one another, can't be taken apart. */
const joined = /[\u0590-\u08ff\u0900-\u109f\u1780-\u17ff]/;

type Letter = { sign: string; x: number; y: number; width: number; height: number };
type Play = { began: number; settled: number[]; starts: number[]; old: string[]; text: string[]; stop: () => void };

/** Each letter and where it is, from the corner of `box`. Spaces come without a size. */
function lettersOf(words: Text, box: DOMRect, scale: number): Letter[] {
  const range = document.createRange();
  let at = 0;
  return [...words.data].map((sign) => {
    range.setStart(words, at);
    range.setEnd(words, (at += sign.length));
    const place = range.getBoundingClientRect();
    return { sign, x: (place.x - box.x) / scale, y: (place.y - box.y) / scale, width: place.width / scale, height: place.height / scale };
  });
}

const any = (list: string | string[]) => list[Math.floor(Math.random() * list.length)];

/**
 * Words that come clear a letter at a time, and become others the same way. The
 * word is there from the first moment for whoever has it read aloud, and its
 * width goes from one to the other without a jump. For something that has just
 * been worked out, unlocked or found, and not for every heading.
 */
export function Decode({ children, from = "start", duration = 700, arrives = true, onDecoded, className, ref, ...props }: DecodeProps) {
  const root = useRef<HTMLSpanElement>(null);
  const playing = useRef<Play | null>(null);
  const before = useRef<string | null>(null);
  const steady = useSteady({ done: () => onDecoded?.() });
  // One that arrived as HTML and is already being read stays as it is.
  const waking = useSyncExternalStore(() => () => {}, () => false, () => true);
  const [woken] = useState(waking);

  const play = (old: string) => {
    const element = root.current!;
    const words = element.firstElementChild!;
    const was = playing.current;
    let shown = [...old];
    let width: number | null = null;
    if (was) {
      // Changed its mind on the way: it goes on from whatever could be seen.
      const late = performance.now() - was.began;
      shown = Array.from({ length: Math.max(was.old.length, was.text.length) }, (_, at) => (late >= was.settled[at] ? was.text[at] : late < was.starts[at] ? was.old[at] : any(narrow)) ?? " ");
      width = element.offsetWidth;
      was.stop();
    }
    if (still() || joined.test(old + children)) return steady.done();

    // Both words are laid out once, and everything's read together.
    const earlier = document.createElement("span");
    earlier.className = "bisel-decode-over";
    earlier.setAttribute("aria-hidden", "true");
    earlier.textContent = shown.join("");
    element.append(earlier);
    const box = words.getBoundingClientRect();
    const scale = box.width / (words as HTMLElement).offsetWidth || 1;
    const fresh = lettersOf(words.firstChild as Text, box, scale);
    const gone = shown.length ? lettersOf(earlier.firstChild as Text, earlier.getBoundingClientRect(), scale) : [];
    const [start, end] = [width ?? (gone.length ? earlier.offsetWidth : 0), (words as HTMLElement).offsetWidth];
    earlier.remove();

    const count = Math.max(fresh.length, gone.length);
    const order = Array.from({ length: count }, (_, at) => (from === "middle" ? Math.abs(at - (count - 1) / 2) * 2 : from === "random" ? Math.random() * count : at) / Math.max(1, count - 1));
    const long = Math.min(900, duration);
    const settled = order.map((rank) => NOISE * 0.6 + (long - NOISE * 0.6) * Math.min(1, rank));
    const starts = settled.map((time) => Math.max(0, time - NOISE));
    const over = document.createElement("span");
    over.className = "bisel-decode-over";
    over.setAttribute("aria-hidden", "true");
    const animations: Animation[] = [];
    const cell = ({ x, y, width: across, height }: Letter, rows: string[]) => {
      const holder = document.createElement("span");
      holder.className = "bisel-decode-cell";
      holder.style.cssText = `left:${x}px;top:${y}px;width:${across}px;height:${height}px;line-height:${height}px`;
      const strip = holder.appendChild(document.createElement("span"));
      const noise = strip.appendChild(document.createElement("span"));
      noise.textContent = rows.slice(0, -1).map((row) => `${row}\n`).join("");
      strip.append(rows.at(-1)!);
      over.append(holder);
      return { holder, strip };
    };
    gone.forEach((letter, at) => {
      if (letter.sign.trim()) animations.push(cell(letter, [letter.sign]).holder.animate({ opacity: [1, 0] }, { duration: 1, delay: starts[at], fill: "forwards" }));
    });
    const pool = [...children].filter((sign) => /\p{L}/u.test(sign));
    fresh.forEach((letter, at) => {
      if (!letter.sign.trim()) return;
      const plain = letter.sign.normalize("NFD")[0];
      const signs = alike.find(([one]) => one.test(plain))?.[1] ?? (/\p{L}/u.test(plain) ? pool : letter.sign);
      const steps = Math.max(1, Math.round((settled[at] - starts[at]) / SIGN));
      const rows = Array.from({ length: steps }, () => any(signs));
      const { holder, strip } = cell(letter, [...rows, letter.sign]);
      animations.push(
        holder.animate([{ opacity: 0, offset: 0 }, { opacity: 0.5, offset: 0.01 }, { opacity: 0.8, offset: 0.98 }, { opacity: 1, offset: 1 }], { duration: settled[at] - starts[at], delay: starts[at], fill: "both" }),
        strip.animate({ translate: ["0 0", `0 ${-steps * letter.height}px`] }, { duration: settled[at] - starts[at], delay: starts[at], easing: `steps(${steps})`, fill: "both" }),
      );
    });
    element.append(over);
    element.setAttribute("data-decoding", "");
    // Arriving there's nothing to come from, and its room is there from the start.
    if (old && Math.abs(start - end) > 0.5) animations.push(element.animate({ width: [`${start}px`, `${end}px`] }, { duration: long, easing: springEasing }));
    const timer = setTimeout(() => {
      playing.current?.stop();
      steady.done();
    }, Math.max(...settled) + 20);
    playing.current = {
      began: performance.now(), settled, starts, old: shown, text: [...children],
      stop() {
        clearTimeout(timer);
        playing.current = null;
        for (const animation of animations) animation.cancel();
        over.remove();
        element.removeAttribute("data-decoding");
      },
    };
  };
  const latest = useSteady({ play });

  useIsomorphicLayoutEffect(() => {
    const old = before.current;
    before.current = children;
    if (old !== null) return old === children ? undefined : void latest.play(old);
    const element = root.current!;
    if (!arrives || still()) return;
    if (woken) {
      const box = element.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) return;
    }
    element.setAttribute("data-unseen", "");
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      element.removeAttribute("data-unseen");
      latest.play("");
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeAttribute("data-unseen");
    };
  }, [children]);
  useIsomorphicLayoutEffect(() => () => {
    playing.current?.stop();
    before.current = null;
  }, []);

  return (
    <span ref={useMergedRefs(root, ref)} className={cn("bisel-decode", className)} {...props}>
      <span className="bisel-decode-words">{children}</span>
    </span>
  );
}
