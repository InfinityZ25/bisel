/*
 * The light along the bottom of the glass. It lies in a groove, runs out over
 * the shelf, and moves with whatever is playing: the low notes swell from the
 * middle, up both sides of the glass and under the pedals, the high ones
 * shimmer at the ends. Held, it opens into every colour there is, and the one
 * it's let go on is the car's.
 */
import { cn, prefersReducedMotion, sound } from "@bisel/react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { getCar, onCar } from "./garage.js";
import { light } from "./look.js";
import { player } from "./music/player.js";
import { world } from "./world.js";

const [ACROSS, DOWN] = [192, 22];
/** The colour as three numbers: there's no other way to ask for them. */
function rgbOf(colour: string): [number, number, number] {
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
}
const hueAt = (share: number) => Math.round(share * 359);
/** How bright it lies there with nothing playing. */
const REST = 0.5;

/** Whatever else has the lamp behind it, and how bright that gets at the loudest. All each of them needs is an opacity. */
const others = new Map<HTMLElement, number>();
export function useSwell(element: RefObject<HTMLElement | null>, most: number) {
  useEffect(() => {
    const { current } = element;
    if (current) others.set(current, most);
    return () => void (current && others.delete(current));
  }, [element, most]);
}
/** The light going on from the ends of the strip, up the sides of the glass. */
export function Rise() {
  const [left, right] = [useRef<HTMLElement>(null), useRef<HTMLElement>(null)];
  useSwell(left, 1);
  useSwell(right, 1);
  return <><i ref={left} aria-hidden className="volta-rise" /><i ref={right} aria-hidden className="volta-rise" data-right="" /></>;
}

export function Strip({ className }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const spill = useRef<HTMLCanvasElement>(null);
  const tube = useRef<HTMLCanvasElement>(null);
  const [held, setHeld] = useState(false);
  const holding = useRef(false);
  /** Where it was taken hold of, until it's slid: a hand that only rests there changes nothing. */
  const from = useRef<number | null>(null);

  useEffect(() => {
    const element = root.current!;
    const pens = [spill, tube].map(({ current }) => current!.getContext("2d")!);
    const images = [new ImageData(ACROSS, DOWN), new ImageData(ACROSS, 1)];
    let colour: [number, number, number] = [0, 0, 0];
    let every: [number, number, number][] = [];
    /** How bright it was along the way, so it rises at once and goes down slowly. */
    const was = new Float32Array(ACROSS);
    let time = 0;
    /** The low notes by themselves, for whatever goes along with them. */
    let swell = 0;
    const read = () => void (colour = rgbOf(getComputedStyle(element).color));
    const draw = (seconds: number) => {
      time += seconds;
      const { strength, dances } = getCar().light;
      const calm = prefersReducedMotion();
      const levels = dances && !calm ? player.levels() : null;
      const open = holding.current;
      for (let index = 0; index < ACROSS; index++) {
        const x = Math.abs((index + 0.5) / ACROSS - 0.5) * 2;
        let want = REST;
        if (open) want = 0.85;
        else if (levels) {
          const low = levels.low * Math.exp(-((x / 0.55) ** 2));
          const mid = levels.mid * (0.5 + 0.5 * Math.sin(x * 9 - time * 3)) * (1 - x * 0.4);
          // It shimmers and never flashes: each place takes a good second over it.
          const high = levels.high * (0.6 + 0.4 * Math.sin(index * 1.7 + time * 2.4)) * x * x;
          want = 0.42 + low * 0.55 + mid * 0.22 + high * 0.34;
        }
        was[index] = seconds === 0 || want > was[index] ? want : was[index] + (want - was[index]) * Math.min(1, seconds * 3.2);
        const much = Math.min(1, was[index]) * (open ? 1 : strength);
        const [red, green, blue] = open ? every[index] : colour;
        const hot = Math.max(0, much - 0.35) * 0.9;
        const core = [red + (255 - red) * hot, green + (255 - green) * hot, blue + (255 - blue) * hot, 255 * Math.min(1, much * 1.7)];
        images[1].data.set(core, index * 4);
        for (let row = 0; row < DOWN; row++) {
          // The groove is a third of the way down: it lights a little of the glass and more of the shelf.
          const away = (row + 0.5) / DOWN - 0.3;
          const left = away < 0 ? Math.max(0, 1 + away / 0.3) ** 3 * 0.5 : Math.max(0, 1 - away / 0.7) ** 2.6;
          images[0].data.set([red, green, blue, 255 * much * left * 0.8], (row * ACROSS + index) * 4);
        }
      }
      pens.forEach((pen, index) => pen.putImageData(images[index], 0, 0));
      const loud = levels ? levels.low * strength : 0;
      swell = calm ? 0 : seconds === 0 || loud > swell ? loud : swell + (loud - swell) * Math.min(1, seconds * 3.2);
      if (swell < 0.004) swell = 0;
      others.forEach((most, element) => (element.style.opacity = (swell * most).toFixed(3)));
      // It has nothing to do with itself but follow the music, or go down after it.
      return Boolean(levels) || (!open && was.some((each) => Math.abs(each - REST) > 0.01) && !calm);
    };
    read();
    every = Array.from({ length: ACROSS }, (_, index) => rgbOf(`oklch(0.76 0.17 ${hueAt((index + 0.5) / ACROSS)})`));
    const off = world.onFrame(draw);
    const unpaint = world.onPaint(read);
    const uncar = onCar(() => world.wake());
    draw(0);
    return () => {
      off();
      unpaint();
      uncar();
    };
  }, []);

  const choose = (clientX: number) => {
    const { left, width } = root.current!.getBoundingClientRect();
    const hue = hueAt(Math.min(1, Math.max(0, (clientX - left) / width)));
    root.current!.style.setProperty("--at", String(hue / 359));
    if (Math.abs(hue - (getCar().light.hue ?? -99)) < 3) return;
    light({ hue });
    if (hue % 6 < 3) sound("tick", { volume: 0.25, pitch: hue / 30, from: (hue / 359) * 2 - 1 });
  };
  const letGo = () => {
    if (!holding.current) return;
    holding.current = false;
    setHeld(false);
    world.repaint();
    world.wake();
  };
  return (
    <div
      ref={root}
      data-held={held || undefined}
      title="Hold it, and slide to another colour"
      className={cn("volta-strip", className)}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        holding.current = true;
        from.current = event.clientX;
        setHeld(true);
        world.wake();
      }}
      onPointerMove={({ clientX }) => {
        if (!holding.current || (from.current !== null && Math.abs(clientX - from.current) < 4)) return;
        from.current = null;
        choose(clientX);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      <canvas ref={spill} width={ACROSS} height={DOWN} aria-hidden className="volta-spill" />
      <canvas ref={tube} width={ACROSS} height={1} aria-hidden className="volta-tube" />
      <i aria-hidden className="volta-pick" />
    </div>
  );
}
