"use client";

import { useRef, useState, type ComponentProps, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { underLamp } from "../lib/lamp.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { lampColor, type LightTone } from "../lib/tone.js";

export type LitTextLook = "neon" | "engraved" | "embossed" | "chrome" | "marquee";

export type LitTextProps = Omit<ComponentProps<"span">, "children"> & {
  /** The words, and nothing else: they're drawn more than once. */
  children: string;
  /** What they're made of: glass with gas in it, a cut in the surface, something standing on it, polished metal, or bulbs. */
  look?: LitTextLook;
  /** Its colour, by its light. Neon takes the highlight, letters that stand or hold bulbs the accent. A cut and a mirror take the colour of what's there. */
  tone?: LightTone;
  /** Whether neon and bulbs are on. Turned on later, they take a moment to catch. */
  lit?: boolean;
};

/**
 * Big words made of something. They're real text, so they wrap, can be selected
 * and are read as they're written. Give it a size and a line height with a class;
 * from 24 pixels up it has room to look like what it is, and bulbs want twice
 * that. One to a screen: beside another, neither is special.
 */
export function LitText({ children, look = "neon", tone, lit = true, className, style, ref, ...props }: LitTextProps) {
  const root = useRef<HTMLSpanElement>(null);
  // It only catches when it's turned on, not when the page arrives with it on.
  const [state, setState] = useState({ lit, struck: false });
  if (state.lit !== lit) setState({ lit, struck: lit });

  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    if (look === "chrome") {
      // This paints the words again as the light moves, which nothing else may. What's in a mirror is cut to the letters, and only a background can be. It's one element, only while the light is near, and only when there's something to see.
      let last = "";
      return underLamp(element, ({ x, y, near, width, height }) => {
        const [across, down] = [(x / width - 0.5) * near, (Math.min(1.5, Math.max(-0.5, y / height)) - 0.5) * near].map((each) => each.toFixed(2));
        if (`${across} ${down}` === last) return;
        last = `${across} ${down}`;
        element.style.setProperty("--lamp-x", across);
        element.style.setProperty("--lamp-y", down);
      });
    }
    if (look !== "marquee") return;
    let gone = false;
    let stop = () => {};
    void Promise.all([import("../lib/bulbs.js"), document.fonts.ready]).then(([{ bulbsOf }]) => {
      if (gone) return;
      stop = onSize([element], () => {
        const { fontSize, fontWeight, fontFamily } = getComputedStyle(element);
        const size = parseFloat(fontSize);
        const pen = document.createElement("canvas").getContext("2d")!;
        pen.font = `${fontWeight} ${size}px ${fontFamily}`;
        const rise = pen.measureText("x").fontBoundingBoxAscent;
        const box = element.getBoundingClientRect();
        const scale = box.width / element.offsetWidth || 1;
        const words = element.firstChild as Text;
        const range = document.createRange();
        const dots = ["", "", ""];
        let count = 0;
        let at = 0;
        for (const letter of children) {
          range.setStart(words, at);
          range.setEnd(words, (at += letter.length));
          if (!letter.trim()) continue;
          const place = range.getBoundingClientRect();
          for (const [x, y] of bulbsOf(letter, fontWeight, fontFamily)) dots[count++ % 3] += `M${((place.x - box.x) / scale / size + x).toFixed(3)} ${(((place.y - box.y) / scale + rise) / size + y).toFixed(3)}h.001`;
        }
        return () => element.querySelectorAll("svg").forEach((svg, layer) => svg.childNodes.forEach((path) => (path as Element).setAttribute("d", layer ? dots[layer - 1] : dots.join(""))));
      });
    });
    return () => {
      gone = true;
      stop();
    };
  }, [look, children]);

  return (
    <span
      ref={useMergedRefs(root, ref)}
      data-look={look}
      data-lit={lit || undefined}
      data-struck={state.struck || undefined}
      data-words={children}
      className={cn("bisel-lettering", className)}
      style={{ ...(tone && { "--lit-tone": lampColor(tone) }), ...style } as CSSProperties}
      {...props}
    >
      {children}
      {/* The glass of all of them, then the light of every third: a layer each, so the light can run along them. */}
      {look === "marquee" && [null, 0, 1, 2].map((phase) => (
        <svg key={phase} aria-hidden viewBox="0 0 1 1" className="bisel-lettering-bulbs" data-phase={phase ?? undefined}>
          {(phase === null ? ["bisel-lettering-socket", "bisel-lettering-glass"] : ["bisel-lettering-halo", "bisel-lettering-bulb", "bisel-lettering-core"]).map((part) => <path key={part} className={part} />)}
        </svg>
      ))}
    </span>
  );
}
