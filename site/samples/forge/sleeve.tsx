/* One end of the bar with what's on it: small on a page of the plan, large where plates are counted out. Cast like the bar itself, and in lines where there's nothing to cast it with. */
import { cn, useAppearance } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { heatColor } from "./fire.js";
import { SLEEVE, plateOf } from "./iron.js";
import { lampOn, useMedia } from "./media.js";

const HIGH = 480;
/** From the inside: some bar, the collar, and then what's on it. */
const [BEFORE, COLLAR] = [70, 30];
const mm = (metres: number) => Math.round(metres * 1000);

type Props = { stack: readonly number[]; heat?: number; className?: string };

export function Sleeve({ stack, heat = 0, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cast, setCast] = useState<boolean | null>(null);
  const [appearance] = useAppearance();
  const night = useMedia("(prefers-color-scheme: dark)", false);
  const plates = stack.join(" ");
  useEffect(() => {
    const picture = canvas.current!;
    let [left, back] = [false, () => {}];
    const order = () => void import("./sleeve-iron.js").then(({ orderSleeve }) => {
      if (!left) back = orderSleeve({ canvas: picture, stack: plates ? plates.split(" ").map(Number) : [], heat, ...lampOn(picture), air: -picture.offsetLeft, then: setCast });
    }, () => setCast(false));
    // Whatever is folded away, or further down, waits until it's looked at.
    const eye = new IntersectionObserver(([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      eye.disconnect();
      order();
    });
    eye.observe(picture);
    return () => {
      left = true;
      eye.disconnect();
      back();
    };
  }, [plates, heat, appearance, night]);
  return (
    <span aria-hidden className={cn("forge-sleeve", className)} data-cast={cast || undefined}>
      <canvas ref={canvas} />
      {cast === false && <Lines stack={stack} heat={heat} />}
    </span>
  );
}

function Lines({ stack, heat = 0 }: Props) {
  const fill = heat > 0.05 ? heatColor(heat) : undefined;
  let x = BEFORE + COLLAR;
  return (
    <svg viewBox={`0 0 ${BEFORE + COLLAR + mm(SLEEVE)} ${HIGH}`}>
      <rect x="0" y={HIGH / 2 - 14} width={BEFORE} height="28" className="forge-sleeve-bar" />
      <rect x={BEFORE + COLLAR} y={HIGH / 2 - 25} width={mm(SLEEVE) - 4} height="50" rx="5" className="forge-sleeve-bar" />
      <rect x={BEFORE} y={HIGH / 2 - 41} width={COLLAR} height="82" rx="6" className="forge-sleeve-collar" />
      {stack.map((kg, index) => {
        const { radius, thick } = plateOf(kg);
        const [at, wide, high] = [x, mm(thick), mm(radius) * 2];
        x += wide;
        return [undefined, "forge-sleeve-shade"].map((shade) => <rect key={`${index} ${shade}`} x={at + 1} y={HIGH / 2 - high / 2} width={wide - 2} height={high} rx="9" className={shade ?? "forge-sleeve-plate"} style={shade ? undefined : { fill }} />);
      })}
    </svg>
  );
}
