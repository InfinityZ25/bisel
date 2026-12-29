/* A chain: a link for every week that was kept, and hardly one where a spare week was spent. In lines, until it's been drawn in iron. */
import { cn, useAppearance } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import type { Week } from "./body.js";
import { lampOn } from "./media.js";

const STEP = 19;
/** From the front, and then from the side: that's how a chain hangs. */
function Link({ x, flat, state }: { x: number; flat: boolean; state: string }) {
  return flat
    ? <rect x={x - 13} y="8" width="26" height="16" rx="8" className="forge-link" data-state={state} />
    : <rect x={x - 12.5} y="13.5" width="25" height="5" rx="2.5" className="forge-link" data-side="" data-state={state} />;
}
export function Links({ weeks, plain, className }: { weeks: readonly Week[]; /** In lines, and that's it. */ plain?: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cast, setCast] = useState(false);
  const [appearance] = useAppearance();
  const states = weeks.map(({ state }) => state).join();
  useEffect(() => {
    if (plain) return;
    let left = false;
    const draw = () => void import("./chain-iron.js").then(({ castChain }) => {
      const picture = canvas.current;
      if (left || !picture) return;
      const { day, sun } = lampOn(picture);
      setCast(castChain(picture, weeks, day, sun));
    }, () => {});
    // What's read comes first.
    const soon = setTimeout(draw, 60);
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", draw);
    return () => {
      left = true;
      clearTimeout(soon);
      media.removeEventListener("change", draw);
    };
  }, [states, appearance, plain]);
  return (
    <div aria-hidden className={cn("forge-links", className)} data-cast={cast || undefined} style={{ aspectRatio: `${weeks.length * 0.1028 + 0.1} / 0.155` }}>
      <canvas ref={canvas} />
      <svg viewBox={`0 0 ${weeks.length * STEP + 16} 32`}>
        {[true, false].map((flat) => weeks.map(({ monday, state }, index) => (index % 2 === 0) === flat && <Link key={monday} x={index * STEP + 17} flat={flat} state={state} />))}
      </svg>
    </div>
  );
}
