/*
 * What the world outside does to the inside. Under a hill it's night in here,
 * whatever it is out there: the glass, the figure and the shelf all go over to
 * it, behind a veil that's as long as eyes take to get used to it. And lamps
 * overhead go down over the shelf as they go down over the figure.
 */
import { useEffect, useRef } from "react";

import { getCar } from "./garage.js";
import { useNight } from "./clock.js";
import { overhead } from "./scene/station.js";
import { underLights } from "./scene/things.js";
import { useReadings, world } from "./world.js";

/** Milliseconds until it's covered, and until it's gone again. */
const [CLOSE, CLEAR] = [170, 1100];

export function Under() {
  const veil = useRef<HTMLElement>(null);
  const night = useNight();
  const { under, napping } = useReadings();
  // With its eyes shut nobody sees it, and by night there's nothing to see.
  const dark = under && !night && !napping;
  useEffect(() => {
    const { current: element } = veil;
    const car = element!.closest<HTMLElement>(".volta")!;
    if ((car.dataset.appearance === "dark") === dark) return;
    const change = () => {
      if (dark) car.dataset.appearance = "dark";
      else delete car.dataset.appearance;
      world.repaint();
    };
    element!.style.background = dark ? "black" : "white";
    const shut = element!.animate({ opacity: [0, 0.94] }, { duration: CLOSE, easing: "ease-in", fill: "forwards" });
    let clear: Animation | undefined;
    shut.finished.then(() => {
      change();
      clear = element!.animate({ opacity: [0.94, 0] }, { duration: CLEAR, easing: "cubic-bezier(0.2, 0.6, 0.3, 1)" });
      shut.cancel();
    }, () => {});
    return () => {
      // Out again before it was in: it's whatever it's to be, without the show.
      if (clear) return;
      shut.cancel();
      change();
    };
  }, [dark]);
  return <i ref={veil} aria-hidden className="volta-veil" />;
}

/** A band of light that goes down over the shelf, for each lamp that goes by above. */
export function Overhead() {
  const band = useRef<HTMLElement>(null);
  useEffect(() => {
    let shown = false;
    const { style } = band.current!;
    return world.onFrame(() => {
      const { drive, road, napping } = world;
      const moving = drive.speed > 0.4 && !napping && !getCar().plugged;
      const roof = moving ? overhead(road, drive.at) : null;
      const wall = moving && !roof ? underLights(road, drive.at) : null;
      const [at, much] = roof ? [roof.at, roof.much] : wall !== null ? [wall, 0.55 * Math.sin(wall * Math.PI)] : [0, 0];
      if (much > 0.01) style.transform = `translateY(${(at * 100 - 50).toFixed(1)}%)`;
      if (much > 0.01 || shown) style.opacity = much.toFixed(3);
      shown = much > 0.01;
    });
  }, []);
  return <span aria-hidden className="volta-overhead"><i ref={band} /></span>;
}
