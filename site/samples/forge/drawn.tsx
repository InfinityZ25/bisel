/* The bar in lines and flat fills: before the first picture has been drawn, and where there's no card to draw one. Seen from the same place. */
import { SLEEVE, plateOf } from "./iron.js";
import { cameraFor, project, type Point } from "./pose.js";
import { placeOn } from "./swing.js";

const BOX = { width: 390, height: 330 };
const camera = cameraFor(BOX);
const at = (x: number, y: number, z: number): Point => [x, y, z];

/** A disc across the bar, as it's seen: far enough off that it's as good as an ellipse. */
function disc(x: number, radius: number) {
  const middle = project(camera, at(x, 0, 0));
  const top = project(camera, at(x, radius, 0));
  const side = project(camera, at(x, 0, radius));
  const tilt = (Math.atan2(side.y - middle.y, side.x - middle.x) * 180) / Math.PI;
  return { cx: middle.x, cy: middle.y, rx: Math.hypot(side.x - middle.x, side.y - middle.y), ry: Math.hypot(top.x - middle.x, top.y - middle.y), transform: `rotate(${tilt.toFixed(2)} ${middle.x.toFixed(1)} ${middle.y.toFixed(1)})` };
}

export function Drawn({ stack, className }: { stack: readonly number[]; className?: string }) {
  const [from, to, end] = [project(camera, at(-1.3, 0, 0)), project(camera, at(0, 0, 0)), project(camera, at(SLEEVE, 0, 0))];
  const outer = stack.length ? placeOn(stack.slice(0, -1), stack[stack.length - 1]) : 0;
  const near = project(camera, at(outer, 0, 0));
  return (
    <svg aria-hidden viewBox={`0 0 ${BOX.width} ${BOX.height}`} className={className} preserveAspectRatio="xMidYMid meet">
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={0.028 * to.scale} className="forge-drawn-bar" />
      <ellipse {...disc(0, 0.041)} className="forge-drawn-steel" />
      {stack.map((kg, index) => {
        const { radius, thick } = plateOf(kg);
        const x = placeOn(stack.slice(0, index), kg);
        return (
          <g key={index}>
            {[-0.5, -0.25, 0, 0.25].map((share) => <ellipse key={share} {...disc(x + thick * share, radius)} className="forge-drawn-rim" />)}
            <ellipse {...disc(x + thick / 2, radius)} className="forge-drawn-face" />
            <ellipse {...disc(x + thick / 2, radius * 0.82)} className="forge-drawn-dish" />
          </g>
        );
      })}
      <line x1={near.x} y1={near.y} x2={end.x} y2={end.y} strokeWidth={0.05 * end.scale} className="forge-drawn-bar" />
      <ellipse {...disc(SLEEVE, 0.025)} className="forge-drawn-steel" />
    </svg>
  );
}
