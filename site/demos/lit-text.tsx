import { LitText, Segmented, Switch, type LitTextLook, type LightTone } from "@bisel/react";
import { useState } from "react";

/** A glass tube with gas in it. It has a core, a halo, and it lights the wall it hangs on. Turned on, it takes a moment to catch. By day it’s coloured glass that stands off the wall. */
export function Neon() {
  const [open, setOpen] = useState(true);
  return (
    <div className="grid justify-items-center gap-10 py-8 text-center">
      <LitText lit={open} className="text-[clamp(3.25rem,13vw,7.5rem)] leading-[1.1]">Open late</LitText>
      <Switch label="The sign" checked={open} onCheckedChange={setOpen} />
    </div>
  );
}

const materials: { value: LitTextLook; label: string; says: string }[] = [
  { value: "marquee", label: "Bulbs", says: "Tonight 8:30" },
  { value: "chrome", label: "Chrome", says: "Roadster" },
  { value: "embossed", label: "Embossed", says: "Workshop" },
  { value: "engraved", label: "Engraved", says: "Est. 1987" },
];

/** What they’re made of. Bulbs run along the strokes of whatever letter it is, chrome has a window in it that follows the pointer, and the last two take their light from where your sun stands. */
export function Materials() {
  const [look, setLook] = useState<LitTextLook>("marquee");
  const { says } = materials.find(({ value }) => value === look)!;
  return (
    <div className="grid w-full justify-items-center gap-10 py-6 text-center">
      <div className="grid min-h-[2.4em] items-center text-[clamp(3rem,12vw,7rem)] leading-[1.15]"><LitText key={look} look={look}>{says}</LitText></div>
      <Segmented label="Made of" value={look} onValueChange={(value) => setLook(value as LitTextLook)} options={materials} />
    </div>
  );
}

const tubes: [string, LightTone][] = [["Pan de masa madre", "warn"], ["Café y mesas al sol", "good"], ["Abierto hasta tarde", "bad"]];

/** Any size from 24 pixels up. In any of the theme’s lights or a colour of your own. It’s text, so it wraps where it has to and can be selected. */
export function Sizes() {
  return (
    <div className="grid w-full max-w-lg gap-5 py-2">
      {tubes.map(([says, tone], index) => <LitText key={says} tone={tone} className={["text-[4rem] leading-[1.15]", "text-[2.5rem] leading-tight", "text-[1.5rem] leading-snug"][index]}>{says}</LitText>)}
    </div>
  );
}
