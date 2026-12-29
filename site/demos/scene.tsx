import { Button, Scene, SceneLayer, Segmented } from "@bisel/react";
import { useId, useState } from "react";

import { Dusk, Ferns, Larches, Peaks, Tent } from "../parts/camp.js";
import { Boat, Clouds, Headland, Hills, Mountains, Sea, Shore, Sky } from "../parts/coast.js";

/** Move over it, scroll past it, or tip the phone. The word stands behind the hills, and it's as sharp as any other. */
export function Hero() {
  const sky = useId();
  return (
    <Scene haze={0.7} travel={1.4} air="light-dark(oklch(0.95 0.035 80), oklch(0.36 0.05 215))" className="h-136 w-full rounded-card">
      <SceneLayer depth={1}><Sky id={sky} /></SceneLayer>
      <SceneLayer depth={0.88}><Clouds /></SceneLayer>
      <SceneLayer depth={0.72}><h3 className="absolute inset-x-0 bottom-[54%] text-center @max-2xl:bottom-[55.8%] @max-sm:bottom-[52.8%] font-bold leading-none tracking-tighter text-[light-dark(oklch(0.34_0.06_222),white)]" style={{ fontSize: "24cqi" }}>Landfall</h3></SceneLayer>
      <SceneLayer depth={0.6}><Mountains /></SceneLayer>
      <SceneLayer depth={0.45}><Hills /></SceneLayer>
      <SceneLayer depth={0.32}><Headland /></SceneLayer>
      <SceneLayer depth={0.2}><Sea /></SceneLayer>
      <SceneLayer depth={0.08}><Boat /></SceneLayer>
      <SceneLayer depth={-0.3}><Shore /></SceneLayer>
      <SceneLayer depth={0} className="flex flex-col items-center justify-end gap-2.5 p-4 text-center text-white">
        <p className="text-body">Tides, weather and the night ferry.</p>
        <Button variant="secondary">Find a harbour</Button>
      </SceneLayer>
    </Scene>
  );
}

const DEPTHS = { ferns: -0.25, tent: 0.2, larches: 0.7 };

/** Say which depth is in focus, and what's nearer or further goes soft. The words never do. */
export function InFocus() {
  const sky = useId();
  const [on, setOn] = useState<keyof typeof DEPTHS>("tent");
  return (
    <Scene focus={DEPTHS[on]} haze={0.5} air="light-dark(oklch(0.94 0.05 80), oklch(0.4 0.04 60))" className="h-104 w-full rounded-card">
      <SceneLayer depth={1}><Dusk id={sky} /></SceneLayer>
      <SceneLayer depth={0.88}><Peaks /></SceneLayer>
      <SceneLayer depth={DEPTHS.larches}><Larches /></SceneLayer>
      <SceneLayer depth={DEPTHS.tent}><Tent /></SceneLayer>
      <SceneLayer depth={DEPTHS.ferns}><Ferns /></SceneLayer>
      <SceneLayer depth={0} className="flex flex-col items-center justify-between p-5 text-center">
        <h3 className="text-heading font-semibold text-[light-dark(oklch(0.32_0.05_50),white)]">Three nights under the larches</h3>
        <Segmented label="In focus" value={on} onValueChange={setOn} options={[{ value: "ferns", label: "Ferns" }, { value: "tent", label: "Tent" }, { value: "larches", label: "Larches" }]} />
      </SceneLayer>
    </Scene>
  );
}

const DAYS = [
  { day: "Saturday", sky: "Clear", high: 17, haze: 0 },
  { day: "Sunday", sky: "Haze", high: 15, haze: 1 },
  { day: "Monday", sky: "Mist", high: 11, haze: 2 },
];

/** The air between the layers tells how far each one is. Three small ones cost no more than a picture until something moves. */
export function Air() {
  const sky = useId();
  return (
    <ul className="grid w-full gap-3 sm:grid-cols-3">
      {DAYS.map(({ day, sky: said, high, haze }) => (
        <li key={day}>
          <Scene haze={haze} travel={1.6} air="light-dark(oklch(0.95 0.02 80), oklch(0.4 0.025 220))" className="h-52 rounded-card">
            <SceneLayer depth={1}><Sky id={sky + day} /></SceneLayer>
            <SceneLayer depth={0.75}><Mountains /></SceneLayer>
            <SceneLayer depth={0.55}><Hills /></SceneLayer>
            <SceneLayer depth={0.35}><Headland /></SceneLayer>
            <SceneLayer depth={0.2}><Sea /></SceneLayer>
            <SceneLayer depth={-0.25}><Shore /></SceneLayer>
            <SceneLayer depth={0} className="flex flex-col justify-between px-3 py-2.5 text-small font-medium">
              <p className="text-[light-dark(oklch(0.34_0.06_222),white)]">{said}</p>
              <p className="flex justify-between text-white">{day}<span className="tabular-nums">{high}°</span></p>
            </SceneLayer>
          </Scene>
        </li>
      ))}
    </ul>
  );
}
