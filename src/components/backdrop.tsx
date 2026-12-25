"use client";

import { useEffect, useImperativeHandle, useRef, type ComponentProps, type CSSProperties, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { enliven, type Living, type BackdropKind, type Stir } from "../lib/gl.js";
import { lampColor, type LightTone } from "../lib/tone.js";

export type BackdropHandle = {
  /** Something landed there: a wave goes out from it. Where on the screen, as a pointer event says it, and how hard from 0 to 1. */
  stir: (at: Stir) => void;
};

export type BackdropProps = Omit<ComponentProps<"div">, "ref"> & {
  /** What's back there: `aurora`, `water`, `silk`, `field`, `stars`, `ember`, `rain`, `paper`, `topo` or `city`. Each is imported on its own, so a page carries only the ones it shows. */
  kind: BackdropKind;
  /** How much of it there is, from 0 to 1. The rest is the page. */
  strength?: number;
  /** How much slower than its own pace it goes, from 0 to 1. At 1 it holds still. */
  calm?: number;
  /** Where the words are: there it's almost only the page, so they can be read. In a box that's taller than wide, `start` is the top and `end` the bottom. */
  quiet?: "start" | "end" | "top" | "bottom" | "middle";
  /** Three tones or colours, instead of its own. */
  tones?: readonly [LightTone, LightTone, LightTone];
  /** Behind the whole page, and it stays where it is while the page scrolls. */
  page?: boolean;
  ref?: Ref<BackdropHandle>;
};

/** Which way each of them is: start to end, and top to bottom. */
const sides = { start: [-1, 0], end: [1, 0], top: [0, -1], bottom: [0, 1], middle: [0, 0] } as const;

/**
 * A place behind what's in it. The theme's colours are its colours, in light as
 * in dark, and the lamp in the reader's hand shines on it. With nothing in it,
 * it fills whatever holds it, which has to be `relative isolate`.
 *
 * It's drawn by the graphics card, all of them through one drawing context, and
 * only while they're in the window. It's a still for whoever asked for less
 * movement, on a battery that's running out and where the card can't keep up,
 * and it's plain CSS until it's ready or where nothing can be drawn at all.
 */
export function Backdrop({ kind, strength = 1, calm = 0, quiet, tones = kind.tones, page = false, className, style, children, ref, ...props }: BackdropProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const living = useRef<Living>(undefined);

  useEffect(() => {
    living.current = enliven(canvas.current!);
    return () => living.current?.stop();
  }, []);
  const before = useRef<HTMLCanvasElement>(undefined);
  const drawn = () => {
    // For a moment after it's gone from the page it's still being drawn.
    if (!canvas.current) return;
    if (canvas.current.dataset.drawn === undefined) {
      canvas.current.dataset.drawn = "";
      // Nothing is seen through a picture. Once it has come up the still under it goes, or it would be painted again whenever the theme moves.
      const layer = canvas.current.parentElement!;
      setTimeout(() => (layer.dataset.covered = ""), 700);
    }
    const last = before.current;
    before.current = undefined;
    if (last) last.animate({ opacity: [1, 0] }, { duration: 500, fill: "forwards" }).onfinish = () => last.remove();
  };
  // By what it says and not by which list it is, so tones can be written in place.
  const dyes = tones.join();
  useEffect(() => living.current?.look({ kind, tones, strength, calm, quiet: quiet && sides[quiet], drawn }), [kind, dyes, strength, calm, quiet]);
  // Another place comes up under the last picture of the one before, which stays until there's something under it.
  useEffect(() => {
    const now = canvas.current!;
    return () => {
      if (now.dataset.drawn === undefined || !now.isConnected || before.current) return;
      const last = (before.current = now.cloneNode() as HTMLCanvasElement);
      last.getContext("2d")!.drawImage(now, 0, 0);
      now.after(last);
    };
  }, [kind]);
  useImperativeHandle(ref, () => ({ stir: (at) => living.current?.stir(at) }), []);

  const layer = (
    <div
      aria-hidden
      data-quiet={quiet}
      data-page={page || undefined}
      {...(children ? undefined : props)}
      className={cn("bisel-backdrop pointer-events-none -z-1", page ? "fixed inset-x-0 top-0 h-lvh" : "absolute inset-0", !children && className)}
      style={{ "--a": lampColor(tones[0]), "--b": lampColor(tones[1]), "--c": lampColor(tones[2]), background: `linear-gradient(color-mix(in srgb, var(--bisel-canvas) ${100 - strength * 100}%, transparent) 0 0), ${kind.still}, var(--bisel-canvas)`, ...(children ? undefined : style) } as CSSProperties}
    >
      <canvas ref={canvas} className="block size-full" />
      {/* Behind the page is in front of the body's own colour. Said here, it's there before any script is, and only on a page that has one. */}
      {page && <style>{"body{isolation:isolate}"}</style>}
    </div>
  );
  if (!children) return layer;
  return (
    <div {...props} className={cn("relative isolate", className)} style={style}>
      {layer}
      {children}
    </div>
  );
}
