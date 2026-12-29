"use client";

import { useRef, type ComponentProps, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { underLamp } from "../lib/lamp.js";
import { between, createPose } from "../lib/pose.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { prefersReducedMotion } from "../lib/spring.js";

/** What moves the eye: the hand over it, the page as it scrolls, or a phone as it's tipped. */
export type SceneFollow = "hand" | "scroll" | "phone";

export type SceneProps = ComponentProps<"div"> & {
  /**
   * What it shifts with: one of them, or several. A phone made by Apple only says
   * how it's held to a page that has asked. Asking is the app's, from a press.
   */
  follow?: SceneFollow | SceneFollow[];
  /** How far it shifts. 1 is a glance, 2 is for a hero with nothing else near it. 0 holds it still. */
  travel?: number;
  /** How much air there is between the layers: 0 is none, 1 a clear morning, 2 mist. */
  haze?: number;
  /** The colour of the air. */
  air?: string;
  /** The depth that's in focus. What's nearer or further is softer. Without it everything is sharp. */
  focus?: number;
  /** Whether each layer throws a shadow on the one behind, as cut paper does. */
  shadows?: boolean;
};

export type SceneLayerProps = ComponentProps<"div"> & {
  /**
   * How far behind the page it is. 0 is the page itself and holds still, 1 is
   * the horizon, and below 0 it's in front, nearer than the page.
   */
  depth: number;
};

/** The furthest layer goes this much of the scene's width to each side, and less up and down. In a small one it would be too little to see, so there it's a rem. As it's written for the styles, below. */
const SIDEWAYS = 0.032;
const UPRIGHT = 0.6;
/** And this much more, up and down, as the page scrolls. As in the styles. */
const RISE = 1.6;
/** How many degrees a phone is tipped to see all of it. */
const TIPPED = 22;

const ALL: SceneFollow[] = ["hand", "scroll", "phone"];

/** How an eye that moves sees each layer. Their places are written straight to them: React has nothing to say about a hand. */
function watch(scene: HTMLElement, follows: SceneFollow[], travel: number) {
  // Its own, and not those of a scene inside it. They needn't be its children: in a custom element there's another between.
  const layers = () => [...scene.querySelectorAll<HTMLElement>(".bisel-scene-layer")].filter((layer) => layer.closest(".bisel-scene") === scene);
  let mine: { element: HTMLElement; depth: number; words: boolean }[] = [];
  /** How far the furthest goes, in pixels. */
  let far = 0;
  const stops: (() => void)[] = [];

  const pose = createPose({ x: 0, y: 0 }, {
    draw: ({ x, y }, resting) => {
      for (const { element, depth, words } of mine) {
        // Come to rest it's on whole pixels, or its words would be soft.
        const at = (value: number) => (resting || words ? Math.round(value * devicePixelRatio) / devicePixelRatio : value);
        element.style.transform = `translate(${at(x * depth * far)}px, ${at(y * depth * far * UPRIGHT)}px)`;
      }
    },
    precision: { x: 0.001, y: 0.001 },
  });
  const measure = (size: number) => {
    far = Math.max(size * SIDEWAYS, parseFloat(getComputedStyle(document.documentElement).fontSize)) * travel;
    mine = layers().map((element) => ({ element, depth: Number(element.dataset.depth), words: element.matches(":has(h1, h2, h3, h4, p, a, button, label)") }));
    for (const { element, depth, words } of mine) {
      if (!words) continue;
      // The page's scrolling moves it by steps of one pixel, for the same reason.
      const steps = Math.max(1, Math.round(Math.abs(depth) * far * RISE * 2 * devicePixelRatio));
      element.style.animationTimingFunction = `steps(${steps})`;
    }
    pose.wake();
  };
  stops.push(onSize([scene], () => {
    const size = scene.clientWidth;
    return () => measure(size);
  }), () => pose.stop());

  if (follows.includes("hand")) stops.push(underLamp(scene, ({ x, y, near, width: wide, height }) => {
    // An eye that goes to the right sees more of what's behind on the right: the far goes with it, and the near against it.
    pose.go(near ? { x: between((x / wide) * 2 - 1, -1, 1), y: between((y / height) * 2 - 1, -1, 1) } : { x: 0, y: 0 }, { response: near ? 0.5 : 0.9 });
  }, { hand: true, reach: 1 }));

  if (follows.includes("phone") && "DeviceOrientationEvent" in window) {
    let usual: { x: number; y: number } | null = null;
    const tip = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null) return;
      // However it's being held is straight on. It gets used to another way of holding it in a few seconds.
      usual ??= { x: gamma, y: beta };
      usual.x += (gamma - usual.x) * 0.006;
      usual.y += (beta - usual.y) * 0.006;
      const to = { x: between((gamma - usual.x) / TIPPED, -1, 1), y: between((beta - usual.y) / TIPPED, -1, 1) };
      if (Math.abs(to.x - pose.goal("x")) + Math.abs(to.y - pose.goal("y")) > 0.01) pose.go(to, { response: 0.35 });
    };
    const views = new IntersectionObserver(([entry]) => {
      removeEventListener("deviceorientation", tip);
      if (entry.isIntersecting) addEventListener("deviceorientation", tip);
    });
    views.observe(scene);
    stops.push(() => {
      views.disconnect();
      removeEventListener("deviceorientation", tip);
    });
  }

  // The browser ties it to the scrolling by itself where it can. Elsewhere it's told how far along it is.
  if (follows.includes("scroll") && !CSS.supports("animation-timeline: --scene")) {
    const along = () => {
      const box = scene.getBoundingClientRect();
      scene.style.setProperty("--along", String(between((innerHeight - box.top) / (innerHeight + box.height), 0, 1)));
    };
    const views = new IntersectionObserver(([entry]) => {
      removeEventListener("scroll", along, true);
      along();
      if (entry.isIntersecting) addEventListener("scroll", along, { capture: true, passive: true });
    });
    views.observe(scene);
    stops.push(() => {
      views.disconnect();
      removeEventListener("scroll", along, true);
    });
  }
  return () => stops.forEach((stop) => stop());
}

/**
 * A picture made of layers with distance between them. It shifts as you look
 * round it, with air and focus by depth, and what you draw on each layer is
 * yours. For a hero or a header. Give it a height, or an aspect.
 */
export function Scene({ follow = ALL, travel = 1, haze = 0, air, focus, shadows = true, className, style, ref, children, ...props }: SceneProps) {
  const scene = useRef<HTMLDivElement>(null);
  const follows = [follow].flat();
  const key = follows.join();
  useIsomorphicLayoutEffect(() => {
    if (!travel || prefersReducedMotion()) return;
    return watch(scene.current!, key.split(",") as SceneFollow[], travel);
  }, [key, travel]);
  return (
    <div
      ref={useMergedRefs(scene, ref)}
      data-moves={travel ? "" : undefined}
      data-scroll={(travel && follows.includes("scroll")) ? "" : undefined}
      data-shadows={shadows ? "" : undefined}
      data-focus={focus === undefined ? undefined : ""}
      className={cn("bisel-scene @container relative isolate overflow-clip", className)}
      style={{ "--travel": `calc(max(${SIDEWAYS * 100}cqi, 1rem) * ${travel})`, "--haze": haze, ...(air && { "--air": air }), ...(focus !== undefined && { "--focus": focus }), ...style } as CSSProperties}
      {...props}
    >
      {children}
    </div>
  );
}

/** One of its layers. The furthest comes first. It's a little larger than the scene, so that its edges never show. Its words are always sharp, whatever's in focus. */
export function SceneLayer({ depth, className, style, children, ...props }: SceneLayerProps) {
  return (
    <div data-depth={depth} className="bisel-scene-layer" style={{ "--depth": depth } as CSSProperties}>
      <span aria-hidden className="bisel-scene-air" />
      <div className={cn("bisel-scene-art", className)} style={style} {...props}>{children}</div>
    </div>
  );
}
