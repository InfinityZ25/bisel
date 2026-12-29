/* The light in here, and what the glass may do to you: noise, a shudder, a glow. */
import { Button, Disclosure, FeelSettings, Slider, Switch } from "@bisel/react";
import { RotateCcw } from "lucide-react";

import { getCar, setCar, useCar } from "../garage.js";
import { light, redress } from "../look.js";
import { fresh } from "../model/car.js";
import { tell } from "../tell.js";
import { world } from "../world.js";
import { PanelHead } from "./head.js";

/** Every colour there is, as the slider's own track. */
const wheel = `linear-gradient(90deg in oklch longer hue, oklch(0.74 0.15 0), oklch(0.74 0.15 359))`;
const nameOf = (hue: number) => ["pink", "red", "amber", "yellow", "lime", "green", "sea green", "cyan", "sky blue", "blue", "violet", "magenta"][Math.floor(((hue + 5) % 360) / 30)];

export default function LightPanel() {
  const { light: now, mode } = useCar();
  const reset = () => {
    const before = getCar();
    const { at, energy, route, plugged, bill, met, track } = before;
    setCar({ ...fresh, at, energy, route, plugged, bill, met, track });
    redress();
    world.wake();
    tell("As it left the works", { description: "The air, the seats, the light and how it drives.", action: { label: "Undo", onSelect: () => { setCar(before); redress(); } } });
  };
  return (
    <div className="volta-stack">
      <PanelHead title="Light" end={now.hue !== null && <Button size="lg" onClick={() => light({ hue: null })}>The car’s own</Button>}>
        {now.hue === null ? "The car’s own, which goes with how it drives" : `Yours, a kind of ${nameOf(now.hue)}`}
      </PanelHead>
      <div className="volta-right grid gap-5">
        <Field label="Colour"><Slider aria-label="Colour" min={0} max={359} value={now.hue ?? 128} track={wheel} format={nameOf} onValueChange={(hue) => light({ hue })} className="volta-thick" /></Field>
        <Field label="How much"><Slider aria-label="How much light" min={0} max={100} step={5} value={Math.round(now.strength * 100)} format={(value) => `${value} %`} onValueChange={(value) => light({ strength: value / 100 })} className="volta-thick" /></Field>
        <Switch end checked={now.dances} onCheckedChange={(dances) => light({ dances })} label="It moves with the music" description="Even with the sound off." />
        <p className="text-small text-ink-3">Or hold the light itself, under the glass, and slide.{mode === "storm" && " In Storm it leans to red."}</p>
      </div>
      <Disclosure title="What it may do to you"><FeelSettings className="pt-2" /></Disclosure>
      <Button size="lg" icon={<RotateCcw aria-hidden />} onClick={reset} className="mt-auto">As it left the works</Button>
    </div>
  );
}
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="grid"><span aria-hidden className="text-small font-medium">{label}</span>{children}</div>;
