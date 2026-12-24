"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import { followPhone, mustAsk } from "../lib/carry.js";
import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { underLamp } from "../lib/lamp.js";
import { keyboardInitiated } from "../lib/modality.js";
import { between, createPose, knobs } from "../lib/pose.js";
import { useMergedRefs } from "../lib/refs.js";
import { prefersReducedMotion } from "../lib/spring.js";

export type TiltProps = ComponentProps<"div"> & {
  /** What's printed on it, edge to edge. Whatever else it holds lies on top. */
  picture?: ReactNode;
  /** A finish on the picture that shifts with the angle. Words don't go under it: they go on top, in the card itself or in a layer. */
  foil?: "holo" | "gold" | "silver" | "pearl";
  /** Where the foil is: any CSS image, and it's there where the image isn't clear. Without one it's a film over the whole picture. */
  foilMask?: string;
  /** Whether what's under the foil shows through it. Without a mask it always does, and with one it's stamped on, unless you say. */
  film?: boolean;
  /** How far it leans, in degrees. Unless you say, less the larger it is: the edge of something wide goes a long way. */
  max?: number;
  /** How bright the light that crosses it is, from 0 to 1. */
  glare?: number;
  /** How far from its edge it already turns to the hand, in pixels. For several side by side that should all look the same way. */
  reach?: number;
  /** What it turns to: the hand itself, or the lamp, which can also have been put somewhere. */
  to?: "hand" | "lamp";
  /** On a phone, leans as the phone does. Some phones ask first, and only from a tap: then the first tap on it asks. */
  motion?: boolean;
};

/** How far away whoever looks at it is, and how far it comes towards them when it's touched, in pixels. */
const EYE = 900;
const LIFT = 26;

/**
 * A card that leans towards the hand. What's on it at different heights slides
 * apart, its shadow falls the other way, and a light crosses it. Under a finger
 * it leans while it's down, and one that scrolls past leaves it alone. From the
 * keyboard the light falls on it and nothing leans. For one thing on a page, or
 * a hand of cards: a whole list that leans is a list nobody can read.
 */
export function Tilt({ picture, foil, foilMask, film = !foilMask, max, glare = 0.5, reach = 0, to = "hand", motion = false, className, children, onClick, ref, ...props }: TiltProps) {
  const root = useRef<HTMLDivElement>(null);
  const [plane, shade, step] = [useRef<HTMLDivElement>(null), useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  const asked = useRef<(() => void) | null>(null);
  // What's changed while it leans is taken from the latest render without starting again.
  const most = useRef(max);
  useEffect(() => void (most.current = max));

  // Before it's drawn, so that it also stops in time: something that waits for its data takes its parts off the page without a word.
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const [card, under, ledge] = [plane.current!, shade.current!, step.current!];
    let width = 0;
    let layers: { style: CSSStyleDeclaration; depth: number }[] = [];
    let lights: HTMLElement[] = [];
    let loose = 0;
    /** The keyboard is on something in it: it's lit and doesn't lean. */
    let keyed = false;
    const draw = ({ x, y, lift }: { x: number; y: number; lift: number }, resting: boolean) => {
      const flat = resting && !lift && !x && !y;
      if (element.hasAttribute("data-leaning") === flat) {
        element.toggleAttribute("data-leaning", !flat);
        layers = [...card.querySelectorAll<HTMLElement>("[data-depth]")].map(({ style, dataset }) => ({ style, depth: Number(dataset.depth) }));
        lights = [...element.querySelectorAll<HTMLElement>(":scope .bisel-tilt-light")];
      }
      element.toggleAttribute("data-moving", !resting);
      if (flat) {
        // Nothing is left on it, so its words are drawn as sharp as any others.
        for (const { style } of [card, under, ledge, ...layers]) style.removeProperty("transform");
        under.style.removeProperty("opacity");
      }
      for (const { style } of lights) {
        style.setProperty("--x", x.toFixed(3));
        style.setProperty("--y", y.toFixed(3));
        style.setProperty("--lift", lift.toFixed(3));
      }
      if (flat) return void element.removeAttribute("data-still");
      const still = keyed || prefersReducedMotion();
      element.toggleAttribute("data-still", still);
      const far = still ? 0 : (most.current ?? between(3600 / width, 4, 14));
      const [down, across] = [(-y * far * Math.PI) / 180, (x * far * Math.PI) / 180];
      const near = still ? 0 : lift;
      const turn = `rotateX(${down.toFixed(4)}rad) rotateY(${across.toFixed(4)}rad)`;
      card.style.transform = `perspective(${EYE}px) translateZ(${(near * LIFT).toFixed(1)}px) ${turn}`;
      /*
       * What stands at a height over a leaning plane is seen, from one point,
       * exactly where the same thing would be on the plane, moved and enlarged.
       * So nothing here is really in three dimensions but the card: the picture
       * can be clipped and the foil can mix with it, which a browser doesn't do
       * among things in space. This is the eye, seen from the card.
       */
      const away = EYE - near * LIFT;
      const eye = { x: -away * Math.cos(down) * Math.sin(across), y: away * Math.sin(down), z: away * Math.cos(down) * Math.cos(across) };
      for (const { style, depth } of layers) {
        const larger = eye.z / (eye.z - depth * near);
        style.transform = `translate(${(eye.x * (1 - larger)).toFixed(2)}px, ${(eye.y * (1 - larger)).toFixed(2)}px) scale(${larger.toFixed(4)})`;
      }
      const below = `perspective(${EYE}px) translate(${(-x * 20 * near).toFixed(1)}px, ${((14 - y * 20) * near).toFixed(1)}px) ${turn}`;
      under.style.transform = `${below} scale(${(1 - 0.03 * near).toFixed(4)})`;
      under.style.opacity = near.toFixed(3);
      ledge.style.transform = below;
    };
    const pose = createPose({ x: 0, y: 0, lift: 0 }, { draw, precision: { x: 0.002, y: 0.002, lift: 0.002 } });
    let by: "hand" | "phone" | null = null;
    const lean = (x: number, y: number, near: number) => {
      if (keyed) {
        if (!near) return;
        keyed = false;
        pose.put({ x: 0, y: 0, lift: 0 });
      }
      // Whether it goes past where it's going is the theme's to say. In the liveliest it swings back once, like a card on a pin.
      if (!element.hasAttribute("data-leaning")) loose = between(knobs(element).lively, 0, 2);
      pose.go({ x: x * near, y: y * near }, near ? { response: 0.3 + 0.03 * loose, damping: 1 - 0.14 * loose } : { response: 0.4 + 0.14 * loose, damping: 1 - 0.22 * loose });
      // It never goes under the page it lies on.
      pose.go({ lift: near }, { response: near ? 0.34 : 0.4 });
    };
    // Whoever comes by the keyboard has the light where the focus is, at once, and the words stay where they were.
    const heard = new AbortController();
    element.addEventListener("focusin", ({ target }) => {
      if (!keyboardInitiated() || by === "hand") return;
      const [on, all] = [(target as Element).getBoundingClientRect(), element.getBoundingClientRect()];
      keyed = true;
      pose.put({ x: between(((on.x + on.width / 2 - all.x) / all.width) * 2 - 1, -1, 1), y: between(((on.y + on.height / 2 - all.y) / all.height) * 2 - 1, -1, 1), lift: 1 });
    }, heard);
    element.addEventListener("focusout", ({ relatedTarget }) => {
      if (!keyed || element.contains(relatedTarget as Node | null)) return;
      keyed = false;
      pose.put({ x: 0, y: 0, lift: 0 });
    }, heard);
    const unlit = underLamp(element, (light) => {
      width = light.width;
      by = light.near ? "hand" : null;
      const from = (at: number, size: number) => between((at / size) * 2 - 1, -1, 1);
      lean(from(light.x, light.width), from(light.y, light.height), light.near);
    }, { hand: to === "hand", reach });
    let gone = false;
    let still: (() => void) | null = null;
    const follow = () => {
      asked.current = null;
      void followPhone(({ x, y }) => {
        if (by === "hand") return;
        width ||= element.offsetWidth;
        by = "phone";
        // Nobody holds a phone quite still. Held as still as they can, the card is too.
        const much = Math.hypot(x, y);
        lean(x, y, much < 0.04 ? 0.001 : 1);
      }).then((stop) => {
        if (gone) stop?.();
        else still = stop;
      });
    };
    if (motion && !mustAsk()) follow();
    else if (motion) asked.current = follow;
    return () => {
      gone = true;
      asked.current = null;
      still?.();
      heard.abort();
      unlit();
      pose.stop();
    };
  }, [reach, to, motion]);

  return (
    <div
      ref={useMergedRefs(root, ref)}
      onClick={(event) => {
        asked.current?.();
        onClick?.(event);
      }}
      className={cn("bisel-tilt relative isolate grid rounded-card", className)}
      {...props}
    >
      <span ref={shade} aria-hidden className="bisel-tilt-shade"><i /></span>
      <span ref={step} aria-hidden className="bisel-tilt-step"><i className="bisel-tilt-light" /></span>
      <div ref={plane} data-printed={picture ? "" : undefined} className="bisel-tilt-plane">
        {(picture || foil) && (
          <div className="bisel-tilt-print">
            {picture}
            {foil && <span aria-hidden data-foil={foil} data-leaf={film ? undefined : ""} className="bisel-foil bisel-tilt-light" style={foilMask ? ({ maskImage: foilMask } as CSSProperties) : undefined}><i /><i /><b /></span>}
          </div>
        )}
        {children}
        {glare > 0 && <span aria-hidden className="bisel-tilt-glare bisel-tilt-light" style={{ "--much": glare } as CSSProperties}><i /></span>}
        <span aria-hidden className="bisel-tilt-edge bisel-tilt-light"><i /></span>
      </div>
    </div>
  );
}

export type TiltLayerProps = ComponentProps<"div"> & {
  /** How high it stands over the card, in pixels, once the card leans. At rest everything lies flat. Below 0 it's sunk into it. */
  depth: number;
};

/** Something on a Tilt at a height of its own. */
export function TiltLayer({ depth, className, ...props }: TiltLayerProps) {
  return <div data-depth={depth} className={cn("relative", className)} {...props} />;
}
