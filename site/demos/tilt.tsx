import { Tilt, TiltLayer } from "@bisel/react";
import type { ReactNode } from "react";

import { inlayFoil, lampFoil, tideFoil, windowFoil } from "../parts/foils.js";
import { LampPrint, PlanePrint } from "../parts/prints.js";
import { Valley } from "../parts/valley.js";

/** As large as the card allows, and never far enough above it to slide into what's printed there. */
const Words = ({ number, color, top = "8%", children }: { number: string; color: string; top?: string; children: ReactNode }) => (
  <>
    <TiltLayer depth={8} className="absolute! inset-x-0 text-center text-[max(0.625rem,6cqw)] leading-none font-medium tabular-nums" style={{ top, color }}>{number}</TiltLayer>
    <TiltLayer depth={22} className="absolute! inset-x-0 bottom-[10.6%] text-center text-[max(0.6875rem,8cqw)] leading-none font-semibold tracking-[-0.01em]" style={{ color }}>{children}</TiltLayer>
  </>
);
const card = "@container aspect-5/7 w-full rounded-dialog";

/** Four finishes, each on what suits it: stamped on through a mask, or a film that the picture shows through. */
export function Foils() {
  return (
    <div className="grid w-full max-w-4xl grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      <Tilt foil="gold" foilMask={lampFoil} picture={<LampPrint />} className={card}><Words number="9" color="oklch(0.86 0.1 90)">The Lamp</Words></Tilt>
      <Tilt foil="silver" foilMask={tideFoil} picture={<div className="size-full bg-[radial-gradient(circle_at_50%_34%,oklch(0.42_0.06_215),oklch(0.25_0.045_225)_75%)]" />} className={card}><Words number="4" color="oklch(0.92 0.01 230)">The Tide</Words></Tilt>
      <Tilt foil="holo" foilMask={windowFoil} film picture={<PlanePrint />} className={card}><Words number="1" top="3.4%" color="oklch(0.3 0.03 70)">The Plane</Words></Tilt>
      <Tilt foil="pearl" foilMask={inlayFoil} picture={<div className="size-full bg-[linear-gradient(160deg,oklch(0.24_0.03_20),oklch(0.16_0.02_20)_60%)]" />} className={card}><Words number="7" top="6.4%" color="oklch(0.92 0.02 60)">The Inlay</Words></Tilt>
    </div>
  );
}

/** What’s at different heights slides apart. Below 0 is inside the card, so this one is a box you look into. */
export function Depth() {
  return (
    <Tilt max={12} glare={0.3} className="@container aspect-3/2 w-full max-w-md rounded-dialog">
      <Valley />
      <TiltLayer depth={36} className="absolute! start-[6.5%] bottom-[9%] text-[8.4cqw] leading-none font-semibold tracking-[-0.03em] text-white">The valley</TiltLayer>
    </Tilt>
  );
}
