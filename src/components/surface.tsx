"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import { underLamp } from "../lib/lamp.js";
import { useMergedRefs } from "../lib/refs.js";
import type { Theme } from "../lib/theme.js";
import { lampColor, type LightTone } from "../lib/tone.js";

export type SurfaceProps = ComponentProps<"div"> & {
  /** What it's made of. Without it, whatever the theme is made of. */
  material?: Theme["material"] | "metal" | "paper";
  /** How far it stands off the page: 0 lies flat, 1 is a card, 3 a menu and 4 a dialog. Higher is a longer, softer shadow, and more blur behind it. */
  height?: 0 | 1 | 2 | 3 | 4;
  /** How its shadow falls. Without it, as the theme's do. */
  cast?: Theme["cast"];
  /** For what's clear: how much it blurs what's behind it, from 0 to 2 times its own. */
  blur?: number;
  /** A colour in the material. A name from the theme, or any colour: brass is metal with some yellow in it. */
  tint?: LightTone;
  /** How much of its colour it sheds on what's round it, from 0 to 2. */
  glow?: number;
  /** For metal. Brushed is dull across and shines along one line; polished has the room in it. */
  finish?: "brushed" | "polished";
};

/**
 * A part of the page, by what it's made of and how high it stands. Its edge and
 * its shadow follow from those two and from where the theme's light is. What it
 * holds takes the same material unless it says otherwise.
 */
export function Surface({ material, height = 1, cast, blur, tint, glow, finish = "brushed", className, style, children, ref, ...props }: SurfaceProps) {
  const root = useRef<HTMLDivElement>(null);
  const sheen = useRef<HTMLElement>(null);
  const metal = material === "metal";
  useEffect(() => {
    if (!metal) return;
    // Whatever shines in metal is somewhere else as soon as the light is. Away from the lamp it's the sun, in the styles.
    return underLamp(root.current!, ({ x, y, near, width, height }) => {
      const { style } = sheen.current!;
      const much = near * near * (3 - 2 * near);
      const [across, down] = [x / width - 0.5, y / height - 0.5].map((off) => Math.max(-1, Math.min(1, off)) * much);
      style.setProperty("--across", across.toFixed(4));
      style.setProperty("--down", down.toFixed(4));
      style.setProperty("--sunny", (1 - much).toFixed(4));
    }, { reach: 300 });
  }, [metal]);
  // Only what differs from the theme has to be worked out again here.
  const own = (material && !metal && material !== "paper") || cast || blur !== undefined || glow !== undefined;
  return (
    <div
      ref={useMergedRefs(root, ref)}
      data-material={material}
      data-height={height}
      data-cast={cast}
      className={cn("bisel-surface", own && "bisel-theme", material === "paper" ? "rounded-[3px]" : "rounded-card", className)}
      style={{ "--high": height, ...(tint && { "--stain": lampColor(tint) }), ...(blur !== undefined && { "--bisel-blur": blur }), ...(glow !== undefined && { "--bisel-glow": glow }), ...style } as CSSProperties}
      {...props}
    >
      <span aria-hidden data-finish={metal ? finish : undefined} data-glows={glow ? "" : undefined} className="bisel-stuff">{(metal || material === "paper") && <i ref={sheen} />}</span>
      {children}
    </div>
  );
}
