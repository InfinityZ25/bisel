import { cn } from "@bisel/react";
import { useEffect, useRef } from "react";

import type { Day } from "./day.js";
import type { Run } from "./run.js";

/* A strip of paper that runs under three pens. It's drawn straight on a canvas, eight times a second, and React only knows it's there. */

type Pen = { name: string; read: (day: Day) => number };
const ground: Pen[] = [
  { name: "Pressure", read: ({ ground }) => ground.pressure / 5.4 },
  { name: "Engines", read: ({ ground }) => (ground.engine - 80) / 215 },
  { name: "Wind", read: ({ ground, rocket }) => ground.wind / (rocket.limits.wind * 1.4) },
];
const flight: Pen[] = [
  { name: "Load", read: ({ flow }) => flow.strain / 1.15 },
  { name: "Engines", read: ({ throttle }) => throttle.now * 0.94 },
  { name: "Speed", read: ({ flow }) => flow.speed / 8000 },
];
/** What the pens would have drawn on the way here, for a flight that's come to in the middle. */
function drawnBefore({ trace }: Day, kind: Pen[], phase: Day["phase"]): number[][] {
  if (kind !== flight || !trace.length || phase === "coast" || phase === "orbit") return [[], [], []];
  const from = Math.max(0, trace.length - 60);
  // One of these every two seconds, against eight dots.
  const spread = (read: (at: Day["trace"][number]) => number) => trace.slice(from, -1).flatMap((at, index) => Array.from({ length: 8 }, (_, step) => read(at) + (read(trace[from + index + 1]) - read(at)) * (step / 8)));
  return [spread(({ strain }) => strain / 1.15), spread(({ push }) => push * 0.94), spread(({ speed }) => speed / 8000)];
}
const pensOf = ({ phase }: Pick<Day, "phase">) => (["ready", "count", "final", "scrubbed"].includes(phase) ? ground : flight);
/** Seconds of ours between one dot and the next, and how many pixels that is. */
const EACH = 0.125;
const STEP = 1.25;

export function Recorder({ run, className, flying = false }: { run: Run; className?: string; flying?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const pen = element.getContext("2d")!;
    let kind = pensOf(run.shown().day);
    let lines = drawnBefore(run.shown().day, kind, run.shown().day.phase);
    let [waited, moved] = [0, 0];
    let colours: string[] = [];
    let line = "";
    const dress = () => {
      colours = [...keys.current!.children].map((each) => getComputedStyle(each).color);
      line = getComputedStyle(element).color;
    };
    const paint = () => {
      const dense = Math.min(2, devicePixelRatio || 1);
      const [width, height] = [element.clientWidth, element.clientHeight];
      if (!width || !height) return;
      if (element.width !== Math.round(width * dense) || element.height !== Math.round(height * dense)) Object.assign(element, { width: Math.round(width * dense), height: Math.round(height * dense) });
      pen.setTransform(dense, 0, 0, dense, 0, 0);
      pen.clearRect(0, 0, width, height);
      // The paper: a line every ten seconds, going by with it.
      pen.strokeStyle = line;
      pen.lineWidth = 1;
      pen.globalAlpha = 0.5;
      pen.beginPath();
      const gap = 40;
      for (let x = width - 14 - (moved % gap); x > 0; x -= gap) pen.moveTo(Math.round(x) + 0.5, 0), pen.lineTo(Math.round(x) + 0.5, height);
      for (let y = 1; y < 4; y += 1) pen.moveTo(0, Math.round((height * y) / 4) + 0.5), pen.lineTo(width - 14, Math.round((height * y) / 4) + 0.5);
      pen.stroke();
      pen.globalAlpha = 1;
      const at = (value: number) => height - 5 - Math.min(1, Math.max(0, value)) * (height - 10);
      const most = Math.ceil((width - 14) / STEP);
      pen.lineJoin = "round";
      lines.forEach((values, index) => {
        if (!values.length) return;
        const shown = values.slice(-most);
        pen.strokeStyle = pen.fillStyle = colours[index];
        pen.lineWidth = index ? 1.25 : 1.75;
        pen.beginPath();
        shown.forEach((value, step) => pen[step ? "lineTo" : "moveTo"](width - 14 - (shown.length - 1 - step) * STEP, at(value)));
        pen.stroke();
        // The pen itself, coming in from the side.
        const y = at(shown.at(-1)!);
        pen.beginPath();
        pen.moveTo(width - 14, y);
        pen.lineTo(width, y - 3);
        pen.lineTo(width, y + 3);
        pen.fill();
      });
    };
    const start = () => {
      dress();
      paint();
    };
    start();
    const forget = run.each((day, seconds) => {
      if (!seconds || pensOf(day) !== kind) {
        kind = pensOf(day);
        lines = drawnBefore(day, kind, day.phase);
        if (!seconds) return start();
      }
      // Nothing comes in any more, and the paper stands still.
      if (day.phase === "lost" || (waited += seconds) < EACH) return;
      waited = 0;
      moved += STEP;
      kind.forEach(({ read }, index) => {
        lines[index].push(read(day));
        if (lines[index].length > 900) lines[index] = lines[index].slice(-800);
      });
      paint();
    });
    const sizes = new ResizeObserver(paint);
    sizes.observe(element);
    const looks = new MutationObserver(start);
    looks.observe(document.documentElement, { attributeFilter: ["data-appearance", "style", "class"] });
    return () => {
      forget();
      sizes.disconnect();
      looks.disconnect();
    };
  }, [run]);
  return (
    <div className={cn("flex min-h-0 shrink-0 flex-col gap-1", className)}>
      <span ref={keys} aria-hidden className="flex gap-3">{(flying ? flight : ground).map(({ name }, index) => <span key={name} data-pen={index} className="flex items-center gap-1.5 text-micro font-medium"><i className="h-0.5 w-3 rounded-full bg-current" /><span className="text-ink-2">{name}</span></span>)}</span>
      <canvas ref={canvas} role="img" aria-label={flying ? "Load, engines and speed over the last minute" : "Pressure, engine temperature and wind over the last minute"} className="min-h-0 w-full flex-1 rounded-mark text-line" />
    </div>
  );
}
