import { cn, onSize } from "@bisel/react";
import { useEffect, useRef } from "react";

import type { FilmId } from "./films.js";
import { ACROSS, DOWN, type Part } from "./scenes/kit.js";
import { scaleFor, threaded } from "./thread.js";

/** How a picture is stood in a frame of another shape: this point of it at that place in the frame, as shares of it, and how much nearer than it needs to be. */
export type Look = { point: [x: number, y: number]; to: [across: number, down: number]; near?: number };
/** Which second, how it's stood, and in what. The frame is measured from the corner of the canvas, which may be larger. */
type Moment = { second: number; look: Look; frame: { left: number; top: number; width: number; height: number } };

/** Where the whole picture is, and how wide, so that the point is in its place and all of the canvas is full of it. */
function fitted({ look: { point, to, near = 1 }, frame }: Omit<Moment, "second">, width: number, height: number) {
  const x = frame.left + to[0] * frame.width;
  const y = frame.top + to[1] * frame.height;
  // Too near one of its edges for that, it comes nearer until it isn't.
  const size = Math.max(Math.max(frame.width / ACROSS, frame.height / DOWN) * near, x / point[0], (width - x) / (ACROSS - point[0]), y / point[1], (height - y) / (DOWN - point[1]));
  return { x: x - point[0] * size, y: y - point[1] * size, width: ACROSS * size };
}

type StillProps = {
  film: FilmId;
  /** Which second of it. Or, for a box that isn't always the same shape, which second and which part of the picture, asked each time it's drawn. */
  at: number | ((canvas: HTMLCanvasElement) => Moment);
  part?: Part;
  /** Gives the seconds since it began to move, and starts it. */
  moves?: (draw: (seconds: number) => void) => () => void;
  className?: string;
};

/** One moment of a film. It fills its box, and moves only while it's told to. */
export function Still({ film, at, part, moves, className }: StillProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const it = canvas.current!;
    let [gone, on] = [false, 0];
    let stop: (() => void) | undefined;
    let draw = () => {};
    const size = onSize([it], () => {
      const width = it.clientWidth;
      const height = it.clientHeight;
      return () => {
        const pixels = Math.min(2, devicePixelRatio, 1800 / Math.max(1, width));
        [it.width, it.height] = [Math.round(width * pixels), Math.round(height * pixels)];
        draw();
      };
    });
    void threaded(film, scaleFor(Math.max(it.clientWidth, it.clientHeight * 2)))?.then((scene) => {
      if (gone) return;
      const pen = it.getContext("2d")!;
      draw = () => {
        const { width, height, clientWidth, clientHeight } = it;
        if (!width || !clientWidth) return;
        const frame = { left: 0, top: 0, width: clientWidth, height: clientHeight };
        const moment = typeof at === "number" ? { second: at, look: { point: [ACROSS / 2, DOWN / 2], to: [0.5, 0.5] } as Look, frame } : at(it);
        const place = fitted(moment, clientWidth, clientHeight);
        // Said in the page's own pixels, for whatever comes out of here.
        it.dataset.fit = [place.x, place.y, place.width].map((value) => value.toFixed(2)).join(" ");
        const pixels = width / clientWidth;
        const size = (place.width / ACROSS) * pixels;
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, width, height);
        pen.setTransform(size, 0, 0, size, place.x * pixels, place.y * pixels);
        scene(pen, moment.second + on, part);
      };
      draw();
      it.toggleAttribute("data-here", true);
      stop = moves?.((seconds) => {
        on = seconds;
        draw();
      });
    });
    return () => {
      gone = true;
      size();
      stop?.();
    };
  }, [film, at, part, moves]);
  return <canvas ref={canvas} aria-hidden className={cn("noct-still", className)} />;
}
