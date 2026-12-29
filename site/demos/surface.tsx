import { Segmented, Slider, Surface, type SurfaceProps } from "@bisel/react";
import { useState } from "react";

import { ShelvesPicture } from "../parts/pictures.js";

const materials = ["solid", "frosted", "glass", "liquid", "metal", "paper"] as const;

/** The same words on six things. Move the light over the metal: what shines in it goes along. */
export function Materials() {
  return (
    <div className="relative isolate -m-5 grid w-[calc(100%+2.5rem)] gap-5 overflow-clip p-6 sm:-m-8 sm:w-[calc(100%+4rem)] sm:grid-cols-3 sm:p-10">
      <ShelvesPicture className="absolute inset-0 -z-1" />
      {materials.map((material) => (
        <Surface key={material} material={material} height={3} className="grid min-h-36 content-between p-5">
          <p className="text-title font-semibold text-ink first-letter:uppercase">{material}</p>
          <p className="text-small text-ink-2">Pressed oak leaves, spring and autumn.</p>
        </Surface>
      ))}
    </div>
  );
}

/** On a page that's nearly black there's no shadow to see. By night these lie on something lighter, as they would on a table under a lamp. */
const table = "-mx-5 -mt-5 w-[calc(100%+2.5rem)] bg-[light-dark(transparent,oklch(0.38_0.004_80))] p-6 sm:-mx-8 sm:-mt-8 sm:w-[calc(100%+4rem)] sm:p-10";

/** Lying flat, a card, a card that’s picked up, a menu, a dialog. The higher it is, the longer and softer its shadow. */
export function Heights() {
  return (
    <div className={`-mb-5 grid grid-cols-5 gap-3 sm:-mb-8 sm:gap-8 ${table}`}>
      {([0, 1, 2, 3, 4] as const).map((height) => <Surface key={height} height={height} className="grid aspect-3/4 place-items-center text-title font-semibold text-ink tabular-nums sm:aspect-square sm:text-display">{height}</Surface>)}
    </div>
  );
}

const casts = ["soft", "crisp", "long", "deep", "tinted", "hard", "neon"] as const;

/** How the shadow falls is one decision for a whole theme. This is what one surface looks like that doesn’t follow it. */
export function Casts() {
  const [height, setHeight] = useState(2);
  return (
    <div className="grid w-full gap-8">
      <div className={`grid grid-cols-2 gap-8 sm:grid-cols-4 ${table}`}>
        {casts.map((cast) => <Surface key={cast} cast={cast} height={height as SurfaceProps["height"]} className="grid aspect-4/3 place-items-center text-small font-medium text-ink capitalize">{cast}</Surface>)}
      </div>
      <Slider aria-label="Height" max={4} value={height} onValueChange={setHeight} format={(value) => `Height ${value}`} marks={[0, 1, 2, 3, 4].map((value) => ({ value, label: String(value) }))} className="mx-auto max-w-64" />
    </div>
  );
}

const metals = { steel: undefined, brass: "oklch(0.76 0.13 85)", copper: "oklch(0.7 0.13 48)", "blued steel": "oklch(0.55 0.09 255)" } as const;

/** Metal with a colour in it. Brushed is dull across and shines along one line; polished has the room in it. */
export function Metal() {
  const [finish, setFinish] = useState<"brushed" | "polished">("brushed");
  return (
    <div className="grid w-full max-w-3xl justify-items-center gap-8">
      <div className="grid w-full grid-cols-2 gap-5 sm:grid-cols-4">
        {Object.entries(metals).map(([name, tint]) => <Surface key={name} material="metal" tint={tint} finish={finish} height={2} className="flex aspect-square items-end p-4 text-small font-medium text-ink"><p className="first-letter:uppercase">{name}</p></Surface>)}
      </div>
      <Segmented label="Finish" value={finish} onValueChange={(next) => setFinish(next as typeof finish)} options={[{ value: "brushed", label: "Brushed" }, { value: "polished", label: "Polished" }]} />
    </div>
  );
}
