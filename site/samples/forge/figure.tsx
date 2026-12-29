/*
 * Shows a body from the front and from the back. What's seen is drawn by
 * statue.ts; over it lies the same thing in outlines, for a finger to press and
 * for wherever nothing can be drawn. There it stays, cast in flat colours.
 */
import { cn, still, useAppearance } from "@bisel/react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { heatColor } from "./fire.js";
import { allMuscles, muscles, type Muscle } from "./lifts.js";
import { lampOn } from "./media.js";
import { back, core, front } from "./plates.js";
import { makeStatue, type Statue } from "./statue.js";

const both = [["front", front], ["back", back]] as const;
/** Half of it, turned over: the head and the neck are one thing, and so is what's under all of it. */
const mirrored = (path: string) => path.replace(/([MCLHV])([^A-Z]*)/g, (_, kind: string, rest: string) => `${kind}${kind === "V" ? rest : rest.trim().split(/[ ,]+/).map((each, index) => (kind === "H" || index % 2 === 0 ? String(-Number(each)) : each)).join(" ")}`);
/** Milliseconds to get from one day's heat to another's: it follows a finger on the slider, and nothing in it jumps. */
const FOLLOWS = 90;

export function Figure({ heat, chosen, onChoose, className }: { heat: Record<Muscle, number>; /** The one that's being told about. */ chosen: Muscle; onChoose: (muscle: Muscle) => void; className?: string }) {
  const id = useId();
  const [root, canvas] = [useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null)];
  const [cast, setCast] = useState(false);
  const statue = useRef<{ to: (heats: number[]) => void; dress: () => void } | null>(null);
  const [appearance] = useAppearance();
  const heats = allMuscles.map((muscle) => heat[muscle]);

  useEffect(() => {
    const [box, picture] = [root.current!, canvas.current!];
    let made: Statue | null = null;
    let frame = 0;
    let last = 0;
    let shown = heats.slice();
    let wanted = heats;
    const paint = () => {
      const outer = picture.getBoundingClientRect();
      if (!outer.width) return;
      made?.draw(shown, [...box.querySelectorAll("svg")].map((svg) => {
        const { left, top, width, height } = svg.getBoundingClientRect();
        // The drawing keeps its shape in whatever room it has.
        const size = Math.min(width / 212, height / 458);
        return { x: left - outer.left + (width - 212 * size) / 2, y: top - outer.top + (height - 458 * size) / 2, width: 212 * size, height: 458 * size };
      }), outer);
    };
    const step = (now: number) => {
      const share = last ? 1 - Math.exp((last - now) / FOLLOWS) : 0.2;
      last = now;
      shown = shown.map((each, index) => (Math.abs(wanted[index] - each) < 0.003 ? wanted[index] : each + (wanted[index] - each) * share));
      paint();
      const there = shown.every((each, index) => each === wanted[index]);
      [frame, last] = there ? [0, 0] : [requestAnimationFrame(step), last];
    };
    const dress = () => {
      const { day, sun } = lampOn(box);
      made?.dress(day, sun);
      paint();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      made = null;
      setCast(false);
    };
    const begin = () => {
      made = makeStatue(picture);
      if (!made) return;
      dress();
      setCast(true);
    };
    // The page is there first, and then it's cast.
    const soon = setTimeout(begin, 30);
    const observer = new ResizeObserver(paint);
    observer.observe(box);
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", dress);
    picture.addEventListener("webglcontextlost", lost);
    picture.addEventListener("webglcontextrestored", begin);
    statue.current = {
      dress,
      to(heats) {
        wanted = heats;
        if (still()) shown = heats;
        frame ||= requestAnimationFrame(step);
      },
    };
    return () => {
      clearTimeout(soon);
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", dress);
      picture.removeEventListener("webglcontextlost", lost);
      picture.removeEventListener("webglcontextrestored", begin);
      statue.current = null;
      made?.end();
    };
  }, []);
  useLayoutEffect(() => statue.current?.to(heats), [heats.join()]);
  useEffect(() => statue.current?.dress(), [appearance]);

  const hottest = allMuscles.toSorted((a, b) => heat[b] - heat[a]).slice(0, 3);
  return (
    <div ref={root} aria-hidden className={cn("forge-figure", className)} data-cast={cast || undefined}>
      <canvas ref={canvas} className="forge-statue" />
      {both.map(([side, { plates, rest }]) => {
        const list = Object.entries(plates) as [Muscle, string[]][];
        const all = [core, ...rest, ...list.flatMap(([, paths]) => paths)].join("");
        return (
          <svg key={side} viewBox="-106 0 212 458">
            <defs>
              {[1, -1].map((way) => <linearGradient key={way} id={`${id}${side}${way}`} gradientUnits="userSpaceOnUse" x1={-70 * way} y1="0" x2={80 * way} y2="440"><stop className="forge-iron-high" /><stop offset=".5" className="forge-iron-middle" /><stop offset="1" className="forge-iron-low" /></linearGradient>)}
              {list.map(([muscle]) => <radialGradient key={muscle} id={`${id}${side}${muscle}`}><stop stopColor={heatColor(heat[muscle])} /><stop offset="0.55" stopColor={heatColor(heat[muscle] * 0.86)} stopOpacity="0.92" /><stop offset="1" stopColor={heatColor(heat[muscle] * 0.5)} stopOpacity="0" /></radialGradient>)}
            </defs>
            <g className="forge-figure-flat">
              <path d={all + mirrored(all)} className="forge-figure-under" />
              <path d={rest.join("") + mirrored(rest.join(""))} className="forge-figure-rest" />
            </g>
            {[1, -1].map((way) => (
              <g key={way} transform={way < 0 ? "scale(-1 1)" : undefined}>
                {hottest.map((muscle) => plates[muscle] && heat[muscle] > 0.2 && <path key={muscle} d={plates[muscle].join("")} className="forge-muscle-glow" style={{ fill: heatColor(heat[muscle]), opacity: heat[muscle] * 0.8 }} />)}
                {list.map(([muscle, paths]) => (
                  <g key={muscle} data-chosen={chosen === muscle || undefined} className="forge-muscle" onClick={() => onChoose(muscle)}>
                    <title>{muscles[muscle].name}</title>
                    <path d={paths.join("")} className="forge-muscle-iron" style={{ "--iron": `url(#${id}${side}${way})` } as CSSProperties} />
                    {paths.map((path) => <path key={path} d={path} className="forge-muscle-heat" style={{ fill: `url(#${id}${side}${muscle})`, opacity: Math.min(1, heat[muscle] * 4.5) }} />)}
                    <path d={paths.join("")} className="forge-muscle-edge" />
                  </g>
                ))}
              </g>
            ))}
          </svg>
        );
      })}
    </div>
  );
}
