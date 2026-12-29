/* The blow. Everything on the page is standing on the same table, so everything hops, and what's nearest hops first. */
import { feelOf, jolt, prefersReducedMotion, shakeScreen, sound, touch } from "@bisel/react";

import type { Edge, createDust } from "./dust.js";

type Point = { x: number; y: number };
/** How far the wave gets in a millisecond, and how far until it's half as high. */
const SPEED = 2.6;
const REACH = 460;

/** Everything that isn't nailed down, how far away it is, and how high it goes for that. */
const loose = (room: HTMLElement, at: Point) =>
  [...room.querySelectorAll<HTMLElement>("[data-hop], .gavel-stage [data-thing]")].map((element) => {
    const box = element.getBoundingClientRect();
    const middle = box.x + box.width / 2;
    const far = Math.hypot(middle - at.x, box.y + box.height / 2 - at.y);
    return { element, box, after: far / SPEED, near: 0.35 + 0.65 * 0.5 ** (far / REACH), light: Number(element.dataset.hop) || 1.5, side: middle < at.x ? -1 : 1 };
  });

/** Down it comes, at a place on the screen. */
export function strike(room: HTMLElement, at: Point, struck: Element | null, dust: ReturnType<typeof createDust>) {
  const from = (at.x / innerWidth) * 2 - 1;
  sound("thud", { pitch: -7, from });
  sound("thud", { pitch: 9, volume: 0.45, from, delay: 8 });
  sound("boom", { pitch: 3, volume: 0.42, from });
  // And the room answers.
  sound("thud", { pitch: -10, volume: 0.16, delay: 170, from: -from });
  touch("thud");
  const much = feelOf("shake");
  const everything = loose(room, at);
  const own = room.getBoundingClientRect();
  const edges = everything.map(({ box, after, near, light }): Edge => ({ x: box.x - own.x, y: box.bottom - own.y, wide: box.width, after, much: Math.min(1, near * (0.5 + light * 0.4)) }));
  // Nobody has ever dusted the lamp.
  const rim = room.querySelector("[data-rim]")!.getBoundingClientRect();
  edges.push({ x: rim.x - own.x, y: rim.bottom - own.y - rim.height / 2, wide: rim.width, after: Math.hypot(rim.x - at.x, rim.y - at.y) / SPEED, much: 1, hangs: true });
  dust.rise({ x: at.x - own.x, y: at.y - own.y }, edges, feelOf("sparks"));
  if (!much || prefersReducedMotion()) return;
  shakeScreen({ strength: 0.95, angle: -90, duration: 560 });
  jolt(struck, 90, { strength: 0.5 });
  for (const { element, after, near, light, side } of everything) {
    const high = 28 * light * much * near;
    const lean = side * Math.min(5, high * 0.16);
    element.animate(
      [
        { transform: "none", easing: "cubic-bezier(.12,.7,.4,1)" },
        { transform: `translateY(${-high}px) rotate(${lean}deg)`, offset: 0.34, easing: "cubic-bezier(.6,0,.9,.4)" },
        { transform: "none", offset: 0.72, easing: "cubic-bezier(.2,.6,.5,1)" },
        { transform: `translateY(${-high * 0.16}px) rotate(${-lean * 0.3}deg)`, offset: 0.85, easing: "cubic-bezier(.6,0,.9,.4)" },
        { transform: "none" },
      ],
      { duration: 460 + high * 5, delay: after, composite: "add" },
    );
  }
  sway(room, much);
}

/** The lamp hangs from the same ceiling the floor is under. It swings, and what it lights goes with it. */
function sway(room: HTMLElement, much: number) {
  const lasts = 3200;
  const tall = room.querySelector(".gavel-stage")!.clientHeight;
  const film = (move: (swing: number) => string) => Array.from({ length: 33 }, (_, index) => {
    const time = (index / 32) * lasts;
    return { transform: move(much * Math.sin(time / 190) * Math.exp(-time / 900) * Math.min(1, (1 - index / 32) * 4)) };
  });
  room.querySelector('[data-swing="lamp"]')!.animate(film((swing) => `rotate(${(swing * 4.4).toFixed(3)}deg)`), lasts);
  room.querySelector('[data-swing="pool"]')!.animate(film((swing) => `translateX(${(-swing * 0.15 * tall).toFixed(2)}px)`), lasts);
}

/** The same, held still an instant later, for a picture. */
export function struck(room: HTMLElement, at: Point) {
  for (const { element, near, light, side } of loose(room, at)) {
    const high = 24 * light * near;
    if (!element.closest(".gavel-arm")) element.style.transform = `translateY(${-high}px) rotate(${side < 0 ? -Math.min(5, high * 0.16) : 2}deg)`;
  }
}
