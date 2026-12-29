import { FeelSettings, Slider, canTouch, useFeel } from "@bisel/react";
import { Gamepad } from "lucide-react";

import { rumble, usePads } from "../../parts/pad/pad.js";

/* A file of its own, so that it only comes when somebody asks for it. */

/** All that what's in front of them can do. A pad has motors of its own, on a computer that has none. */
export default function Settings() {
  const [{ touch }, setFeel] = useFeel();
  const pad = usePads().some(({ shakes }) => shakes) && !canTouch();
  const shake = () => rumble(0.7, 0.4, 160);
  return (
    <div className="grid gap-5">
      <FeelSettings />
      {pad && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4">
          <button type="button" aria-label="Try it: Controller" onClick={shake} className="press focus-ring raised grid size-14 cursor-pointer place-items-center rounded-card text-ink-2"><Gamepad aria-hidden className="size-7" /></button>
          <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-body"><span className="font-medium text-ink">Controller</span><span aria-hidden className="text-small text-ink-2 tabular-nums">{touch ? `${Math.round(touch * 100)}%` : "Off"}</span></div>
            <Slider aria-label="Controller" min={0} max={1} step={0.05} value={touch} format={(value) => (value ? `${Math.round(value * 100)}%` : "Off")} onValueChange={(to) => (setFeel({ touch: to }), shake())} className="mt-1" />
          </div>
        </div>
      )}
    </div>
  );
}
