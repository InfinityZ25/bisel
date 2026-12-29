/* The way there from above, and under it how it climbs. The same points the road is drawn from; the car on it moves with every frame, and nothing else here does. */
import { cn } from "@bisel/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { roadOf } from "../model/road.js";
import { world } from "../world.js";
import { HIGH, WIDE, fit, type Box } from "./lay.js";

export function RouteMap({ route, stops, className }: { route: string; stops: boolean; className?: string }) {
  const road = useMemo(() => roadOf(route), [route]);
  // It's laid out for the room there is, a dot to a dot, so that a name is as large on a phone as on a wide glass.
  const [box, setBox] = useState<Box>([320, 280]);
  const top = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const element = top.current!;
    const watch = new ResizeObserver(() => {
      const [wide, tall] = [element.clientWidth, element.clientHeight].map((each) => Math.max(80, Math.round(each / 8) * 8));
      setBox((was) => (was[0] === wide && was[1] === tall ? was : [wide, tall]));
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  const { line, at, charger, end, names, climb, stubs, sea } = useMemo(() => fit(road, box), [road, box]);
  const car = useRef<SVGGElement>(null);
  const done = useRef<SVGPathElement>(null);
  const here = useRef<SVGLineElement>(null);
  useEffect(() => {
    let drawn = -1e9;
    // Taken once: between its last frame and its end there's a moment when the page has already let go of them.
    const [arrow, behind, mark] = [car.current!, done.current!, here.current!];
    const draw = () => {
      const metres = world.drive.at;
      if (Math.abs(metres - drawn) < 4) return;
      drawn = metres;
      const [[x, y], [bx, by]] = [at(metres), at(metres + 120)];
      arrow.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((Math.atan2(by - y, bx - x) * 180) / Math.PI + 90).toFixed(1)})`);
      const share = metres / road.long;
      behind.setAttribute("stroke-dasharray", `${share.toFixed(4)} 1`);
      mark.setAttribute("transform", `translate(${(share * WIDE).toFixed(1)} 0)`);
    };
    draw();
    return world.onFrame(() => void draw());
  }, [at, road]);
  const chargerX = (road.charger.metres / road.long) * WIDE;
  return (
    <figure className={cn("volta-map well", className)}>
      <svg ref={top} viewBox={`0 0 ${box[0]} ${box[1]}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`The way to ${road.route.name}, from above`} className="volta-map-top">
        {sea && <path d={sea} className="volta-map-sea" />}
        <path d={stubs} className="volta-map-side" />
        <path d={line} className="volta-map-road" />
        <path d={line} className="volta-map-way" />
        <path ref={done} d={line} pathLength="1" strokeDasharray="0 1" className="volta-map-done" />
        <g transform={`translate(${end[0]} ${end[1]})`}><circle r="5" className="volta-map-end" /></g>
        <g transform={`translate(${charger[0]} ${charger[1]})`} data-on={stops || undefined} className="volta-map-charger"><circle r="8" /><path d="M1.2-4.7-3 .8h2.7L-1.2 4.7 3-.8H.3z" /></g>
        {names.map((name, index) => <text key={index} {...name} className="volta-map-name">{index ? road.route.name : road.charger.name}</text>)}
        <g ref={car} className="volta-map-car"><circle r="13" /><path d="M0-8 6 7 0 3.8-6 7z" /></g>
      </svg>
      <svg viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" aria-hidden className="volta-map-climb">
        <path d={`${climb}L${WIDE} ${HIGH}L0 ${HIGH}z`} className="volta-map-hill" />
        <path d={climb} className="volta-map-ridge" />
        <line x1={chargerX} x2={chargerX} y1="0" y2={HIGH} className="volta-map-stop" />
        <line ref={here} y1="0" y2={HIGH} className="volta-map-here" />
      </svg>
    </figure>
  );
}
