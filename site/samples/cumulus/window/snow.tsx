import { useEffect, useRef } from "react";

import { dice, ramp, round } from "../model/maths.js";
import { onShow } from "../show/clock.js";

/** A drift along an edge: lumpy, and rounded off at its ends. */
const drift = (salt: number) => {
  const tops = Array.from({ length: 13 }, (_, index) => [index * 25, index === 0 || index === 12 ? 20 : round(3 + dice(index, salt) * 8)] as const);
  return tops.slice(1).reduce((path, [x, y], index) => {
    const [beforeX, beforeY] = tops[index];
    return `${path}C${beforeX + 12} ${beforeY} ${x - 12} ${y} ${x} ${y}`;
  }, `M0 20C0 ${20} 0 ${tops[0][1]} 0 ${tops[0][1]}`) + "V22H0Z";
};
const drifts = [drift(5), drift(6), drift(7)];

/** Snow that has settled on the edge it's put on. It grows as it lies, and it's gone when it's gone. */
export function Snow({ salt = 0, deep = 1 }: { salt?: number; deep?: number }) {
  const element = useRef<SVGSVGElement>(null);
  useEffect(() => onShow(({ here }) => {
    // Glass is warmer than the ground: a little snow doesn't stay on it, and it slides off before it's deep.
    const much = ramp(here.lying, 0.4, 9) ** 0.6 * ramp(here.air.temp, 1.6, 0.2);
    element.current!.style.transform = `scaleY(${(much * deep).toFixed(3)})`;
  }), [deep]);
  return <svg ref={element} aria-hidden viewBox="0 0 300 22" preserveAspectRatio="none" className="cumulus-snow"><path d={drifts[salt % 3]} /><path d={drifts[salt % 3]} /></svg>;
}
