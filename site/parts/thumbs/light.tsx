import { Backdrop, Lit, Surface, Tilt, silk } from "@bisel/react";
import type { ReactNode } from "react";

import { lampFoil, windowFoil } from "../foils.js";
import { ChairPicture, ShelvesPicture } from "../pictures.js";
import { LampPrint, PlanePrint } from "../prints.js";

export const thumbs: Record<string, ReactNode> = {
  surface: (
    <div className="relative isolate grid h-28 w-52 grid-cols-3 items-center gap-2.5 overflow-clip rounded-card p-3">
      <ShelvesPicture className="absolute inset-0 -z-1" />
      {(["glass", "metal", "paper"] as const).map((material) => <Surface key={material} material={material} height={3} className="h-18" />)}
    </div>
  ),
  // As it looks with the lamp between them, which nobody is holding here.
  lit: (
    <div className="flex gap-3">
      {[["100%", "35%"], ["-18%", "35%"]].map(([x, y]) => (
        <Lit key={x} height={2} className="grid h-24 w-22 content-end gap-1.5 p-3">
          <span className="absolute inset-0 rounded-[inherit] border border-accent" style={{ maskImage: `radial-gradient(5.5rem at ${x} ${y}, #000, transparent)` }} />
          <span className="h-1.5 w-8 rounded-full bg-surface-3" /><span className="h-1.5 w-full rounded-full bg-surface-3" />
        </Lit>
      ))}
    </div>
  ),
  tilt: (
    <div className="flex gap-3">
      <Tilt foil="gold" foilMask={lampFoil} picture={<LampPrint />} className="aspect-5/7 w-21 -rotate-4 rounded-item" />
      <Tilt foil="holo" foilMask={windowFoil} film picture={<PlanePrint />} className="aspect-5/7 w-21 rotate-4 rounded-item" />
    </div>
  ),
  aura: (
    <div className="relative isolate w-36">
      <ChairPicture className="absolute! inset-0 -z-1 h-full opacity-55 blur-xl saturate-150" />
      <ChairPicture className="aspect-3/2 rounded-card" />
    </div>
  ),
  backdrop: <div className="relative isolate -m-4 h-44 w-[calc(100%+2rem)]"><Backdrop kind={silk} calm={1} /></div>,
};
