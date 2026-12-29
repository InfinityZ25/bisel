import { onSize } from "@bisel/react";
import { useEffect, useRef } from "react";

import { drawPool, drawWall, hallOf } from "./hall.js";
import { whenIdle } from "./ready.js";

/** As sharp as a wall behind something you're looking at has to be. */
const SHARP = 1.5;

/** The house, with the lights on. Three drawings that are made once and then only shown: the wall, and what either lamp makes of it. */
export function Hall() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const it = root.current!;
    const [wall, ...sides] = it.querySelectorAll("canvas");
    const picture = it.closest(".noct-room")!.querySelector<HTMLElement>(".noct-picture")!;
    const near = document.createElement("canvas");
    let forget = () => {};
    const paint = () => {
      const [width, height] = [it.clientWidth, it.clientHeight];
      if (!width) return;
      const hall = hallOf(width, height, { left: picture.offsetLeft, top: picture.offsetTop - it.offsetTop, width: picture.offsetWidth, height: picture.offsetHeight });
      const sharp = Math.min(SHARP, devicePixelRatio);
      const penOf = (canvas: HTMLCanvasElement, wide: number, from = 0) => {
        [canvas.width, canvas.height] = [Math.round(wide * sharp), Math.round(height * sharp)];
        const pen = canvas.getContext("2d")!;
        pen.setTransform(sharp, 0, 0, sharp, -from * sharp, 0);
        return pen;
      };
      drawWall(penOf(wall, width), hall, false);
      drawWall(penOf(near, width), hall, true);
      for (const [index, canvas] of sides.entries()) {
        // Each reaches a little over the middle of the wall.
        const half = width * 0.62;
        const from = index ? width - half : 0;
        const pen = penOf(canvas, half, from);
        drawPool(pen, hall.lamps[index], half);
        pen.globalCompositeOperation = "source-in";
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.drawImage(near, Math.round(-from * sharp), 0);
      }
      near.width = 0;
    };
    // Nobody's looking at it yet, as a rule. It's drawn when there's time, and again when the room is another shape.
    const stop = onSize([it, picture], () => {
      forget();
      forget = whenIdle(paint);
    });
    return () => {
      stop();
      forget();
    };
  }, []);
  return (
    <div ref={root} aria-hidden className="noct-lit">
      <canvas className="noct-lit-wall" />
      <canvas className="noct-lit-lamp" />
      <canvas className="noct-lit-lamp" />
    </div>
  );
}
