"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type ReactNode, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import { cornersOf } from "../lib/corners.js";
import { underLamp, type LampLight } from "../lib/lamp.js";
import { between, knobs } from "../lib/pose.js";
import { useMergedRefs } from "../lib/refs.js";
import { lampColor, type LightTone } from "../lib/tone.js";

import { Surface, type SurfaceProps } from "./surface.js";

const slide = (light: Element | null, x: number, y: number) => light && ((light as HTMLElement).style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
/** How far the light goes unless someone says, in pixels. The same in the styles. */
const SPREAD = 300;

/** Reads where the light is, for as long as the element is there. What it does with it can change without starting again. */
function useLamp(root: RefObject<HTMLElement | null>, read: (light: LampLight) => void, reach: number) {
  const latest = useRef(read);
  useEffect(() => void (latest.current = read));
  useEffect(() => underLamp(root.current!, (light) => latest.current(light), { reach }), [root, reach]);
}

/** As far past the end as a lamp ever counts, in pixels. */
const PAST = 250;
/** Where the lamp is from the middle of something. What's past the end counts for less and less: a shadow that went as far as the light is would never stop. */
const fromMiddle = (at: number, size: number) => {
  const off = at - size / 2;
  const over = between(off, -size / 2, size / 2);
  const past = off - over;
  return over + past / (1 + Math.abs(past) / PAST);
};
/** How high the lamp hangs. What's at a height throws its shadow away from it by that share of the way there, and as much larger. */
const HANGS = 106;

export type LitProps = SurfaceProps & {
  /** Something printed on it, across its whole width. The lamp falls on that as well, over the picture and under whatever else the card holds. A picture that's a child covers the light. */
  picture?: ReactNode;
  /** How much of the card is left round the picture, in pixels. The picture's corners follow. */
  frame?: number;
  /** The colour of the light. A name from the theme, or any colour. */
  tone?: LightTone;
  /** How far from its edge the lamp already reaches it, in pixels. */
  reach?: number;
  /** How far from the middle of its light it still shines, in pixels. */
  spread?: number;
  /** How bright it is, from 0 to 1. */
  strength?: number;
};

/**
 * A card with a lamp over it. The light falls on its face and, brighter, on the
 * line round its edge, and as it comes near, the shadow the sun gives the card
 * swings round to fall away from it. For the few things on a page that are
 * worth it: a list of forty isn't.
 */
export function Lit({ picture, frame = 0, tone = "accent", reach = 220, spread, strength = 1, height = 1, className, style, children, ref, ...props }: LitProps) {
  const root = useRef<HTMLDivElement>(null);
  const [cast, face, edge, print] = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLDivElement>(null)];
  const last = useRef<LampLight>(null);
  /** What the shadow is made of, as the styles say. */
  const sheets = useRef<{ style: CSSStyleDeclaration; fall: number; swell: number }[]>([]);
  const lean = useRef(0);
  /** Reads that, and how far past the card it can all come. Nothing else is asked until the light has gone and comes back. */
  const cut = () => {
    const look = getComputedStyle(root.current!);
    const held = cast.current!.firstElementChild as HTMLElement;
    const { width, height } = last.current!;
    const half = Math.max(width, height) / 2;
    let out = 0;
    lean.current = -knobs(root.current!).sun;
    sheets.current = Array.from(held.children as HTMLCollectionOf<HTMLElement>, (sheet) => {
      const own = getComputedStyle(sheet.firstElementChild!);
      const [fall, swell] = ["--bisel-fall", "--bisel-swell"].map((name) => Number(own.getPropertyValue(name)) || 0);
      // Past three times its blur there's nothing left of it.
      out = Math.max(out, Math.ceil(fall * Math.max(1, (half + PAST) / HANGS) + (swell * half) / HANGS + 3 * (parseFloat(own.filter.slice(5)) || 0)));
      return { style: sheet.style, fall, swell };
    });
    cast.current!.style.setProperty("--out", `${out}px`);
    const corners = cornersOf(look, width, height);
    held.style.setProperty("--round", corners.map((corner) => `${corner}px`).join(" "));
    // Under something clear the shadow has to be cut out, and what's cut has the card's corners.
    const { material } = root.current!.dataset;
    const clear = material !== "metal" && material !== "paper" && Number(look.getPropertyValue("--bisel-clear")) > 0;
    cast.current!.toggleAttribute("data-clear", clear);
    held.style.borderRadius = clear ? corners.map((corner) => `${corner + out}px`).join(" ") : "";
  };
  /** Turns the shadow from where the sun has it to where the lamp puts it. That's long before the card is bright: next to the sun a lamp is weak, and very near. */
  const swing = () => {
    const { x, y, near, width, height } = last.current!;
    const turned = (1 - (1 - near) ** 3) * strength;
    const [across, down] = [fromMiddle(x, width) / HANGS, fromMiddle(y, height) / HANGS];
    for (const { style, fall, swell } of sheets.current)
      style.transform = `translate(${(fall * (lean.current * (1 - turned) - across * turned)).toFixed(2)}px, ${(fall * (1 - turned - down * turned)).toFixed(2)}px) scale(${(1 + (swell * turned) / HANGS).toFixed(4)})`;
  };
  useLamp(root, (light) => {
    const { x, y, near, width, height } = (last.current = light);
    const lit = near > 0;
    if (root.current!.hasAttribute("data-lit") !== lit) {
      if (lit) cut();
      root.current!.toggleAttribute("data-lit", lit);
    }
    if (!lit) return;
    const much = (near * strength).toFixed(3);
    for (const each of [face.current!, edge.current!]) {
      each.style.opacity = much;
      slide(each.firstElementChild, x, y);
    }
    swing();
    if (!print.current) return;
    const far = spread ?? SPREAD;
    for (const over of print.current.querySelectorAll<HTMLElement>(":scope > .bisel-lamp-over")) {
      over.style.opacity = much;
      slide(over.firstElementChild, between(x, -far, width + far), between(y, -far, height + far));
    }
  }, reach);
  // Another material or height, other corners: while the light's on it they're seen at once.
  useEffect(() => {
    if (!root.current!.hasAttribute("data-lit")) return;
    cut();
    swing();
  });
  return (
    <Surface ref={useMergedRefs(root, ref)} height={height} className={cn("bisel-lit", className)} style={{ "--lamp": lampColor(tone), ...(spread && { "--shines": `${spread}px` }), ...style } as CSSProperties} {...props}>
      <span ref={cast} aria-hidden className="bisel-lamp-cast"><span>{[0, 1, 2, 3].map((sheet) => <i key={sheet} className="bisel-lamp-shadow"><b /></i>)}</span></span>
      <span ref={face} aria-hidden className="bisel-lamp-face"><i className="bisel-lamp-light" /></span>
      {picture && (
        <div ref={print} className="bisel-lit-print" style={{ "--frame": `${frame}px` } as CSSProperties}>
          {picture}
          <span aria-hidden className="bisel-lamp-over"><i className="bisel-lamp-light" /></span>
          <span aria-hidden className="bisel-lamp-over"><i className="bisel-lamp-light" /></span>
        </div>
      )}
      {children}
      <span ref={edge} aria-hidden className="bisel-lamp-edge"><i className="bisel-lamp-light" /></span>
    </Surface>
  );
}

export type LitGroupProps = ComponentProps<"div"> & Pick<LitProps, "tone" | "reach" | "spread" | "strength">;

/**
 * What lit cards lie on. The same light falls on it, between them and under
 * them, so it's seen to go from one to the next, and their shadows have
 * something to fall on.
 */
export function LitGroup({ tone = "accent", reach = 220, spread, strength = 1, className, style, children, ref, ...props }: LitGroupProps) {
  const root = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLSpanElement>(null);
  useLamp(root, ({ x, y, near }) => {
    root.current!.toggleAttribute("data-lit", near > 0);
    if (!near) return;
    ground.current!.style.opacity = (near * strength).toFixed(3);
    slide(ground.current!.querySelector(".bisel-lamp-light"), x, y);
  }, reach);
  return (
    <div ref={useMergedRefs(root, ref)} className={cn("bisel-lit-group", className)} style={{ "--lamp": lampColor(tone), ...(spread && { "--shines": `${spread}px` }), ...style } as CSSProperties} {...props}>
      <span ref={ground} aria-hidden className="bisel-lamp-ground"><span><i className="bisel-lamp-light" /></span></span>
      {children}
    </div>
  );
}
