"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type RefObject } from "react";

import { since } from "../lib/clock.js";
import { cn } from "../lib/cn.js";
import { useMergedRefs } from "../lib/refs.js";

type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

export type AuraProps = ComponentProps<"div"> & {
  /** How bright the light on the page is, from 0 to 1. */
  strength?: number;
  /** How far it's spread, in pixels. */
  spread?: number;
  /** A canvas can't say when it changes. `true` has it looked at a few times a second while it's in view. A video needs no telling. */
  live?: boolean;
  /** Which of the things in it the light comes from. Unless you say, it's the film, the canvas or the picture that fills it, and never an icon on a button. */
  source?: RefObject<Source | SVGSVGElement | null>;
};

/** Squares the light is made of, across and down. A wall shows no more of a screen than this. */
const [ACROSS, DOWN] = [32, 20];
/** Between two looks at something that moves, in milliseconds. The light changes little by little in between. */
const LOOK = 140;


/** What moves before what doesn't, and a drawing last: most drawings on a page are icons. */
const KINDS = ["video", "canvas", "img", "svg"];

/** The film or picture in something, whatever buttons and marks lie over it. One that isn't here yet has no size, and is looked for again when it loads. */
function filmIn(element: HTMLElement, wall: Element | null) {
  const size = (of: Element) => {
    const { width, height } = of.getBoundingClientRect();
    return width * height;
  };
  const least = size(element) / 4;
  for (const kind of KINDS) {
    const [largest] = [...element.querySelectorAll<Source | SVGSVGElement>(kind)].filter((each) => each !== wall && size(each) > least).sort((one, other) => size(other) - size(one));
    if (largest) return largest;
  }
  return null;
}

/**
 * What's in it lights up what's behind it. A picture, a video or a canvas falls
 * on the page in its own colours, as a screen does on a wall: live for a video,
 * a few times a second, and still for a picture. A drawing in the page counts
 * as a picture if its colours are its own and not the page's.
 */
export function Aura({ strength = 0.6, spread = 48, live = false, source: from, className, style, children, ref, ...props }: AuraProps) {
  const root = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLCanvasElement>(null);
  const look = useRef<(() => void) | null>(null);

  useEffect(() => {
    const element = root.current!;
    const light = wall.current!.getContext("2d")!;
    let seen: Element | null = null;
    let drawn = "";
    let lit = false;
    let inView = false;
    let timer = 0;
    let frame = 0;
    const paint = (source: Source, much: number) => {
      try {
        light.globalAlpha = lit ? much : 1;
        light.drawImage(source, 0, 0, ACROSS, DOWN);
        lit = true;
        wall.current?.toggleAttribute("data-lit", true);
      } catch {
        // Not there yet, or broken. The page stays as dark as it was.
      }
    };
    /** From the light there was to the light there is, over half a second. */
    const change = (source: Source) => {
      cancelAnimationFrame(frame);
      if (!lit || !inView) return paint(source, 1);
      const began = performance.now();
      let last = 0;
      const step = (now: number) => {
        const over = now - began > 450;
        // By the clock, so it's as slow a change on a screen that shows twice as many frames.
        paint(source, over ? 1 : 1 - Math.exp(-since(last, now) * 10.5));
        last = now;
        if (!over) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const again = () => {
      clearTimeout(timer);
      const moves = seen instanceof HTMLVideoElement ? !seen.paused && !seen.ended : seen instanceof HTMLCanvasElement && live;
      if (!moves || !inView || document.hidden) return;
      timer = window.setTimeout(() => {
        paint(seen as Source, 0.38);
        again();
      }, LOOK);
    };
    const see = () => {
      const source = from?.current ?? filmIn(element, wall.current);
      const changed = source !== seen;
      seen = source;
      if (source instanceof SVGSVGElement) {
        const text = new XMLSerializer().serializeToString(source);
        if (!changed && text === drawn) return;
        drawn = text;
        const picture = new Image();
        picture.onload = () => seen === source && change(picture);
        // Without a size of its own a drawing is as large as whoever draws it likes, and one browser likes nothing.
        picture.width = ACROSS * 8;
        picture.height = DOWN * 8;
        picture.src = `data:image/svg+xml,${encodeURIComponent(text)}`;
      } else if (source instanceof HTMLImageElement) {
        if (source.complete && source.naturalWidth) change(source);
      } else if (source) paint(source, 1);
      again();
    };
    look.current = see;
    const views = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      again();
    });
    views.observe(element);
    // None of these bubble, but they can all be heard on the way down.
    const heard = new AbortController();
    for (const type of ["load", "loadeddata", "seeked", "play", "playing"]) element.addEventListener(type, see, { capture: true, signal: heard.signal });
    document.addEventListener("visibilitychange", again, heard);
    see();
    return () => {
      look.current = null;
      views.disconnect();
      heard.abort();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [live, from]);
  // Another picture may have taken the place of the first.
  useEffect(() => look.current?.(), [children]);

  return (
    <div ref={useMergedRefs(root, ref)} className={cn("bisel-aura relative isolate", className)} style={{ "--much": strength, "--spread": `${spread}px`, ...style } as CSSProperties} {...props}>
      <canvas ref={wall} aria-hidden width={ACROSS} height={DOWN} className="bisel-aura-light" />
      {children}
    </div>
  );
}
