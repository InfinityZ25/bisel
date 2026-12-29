import { Button, ToggleButton } from "@bisel/react";
import { useState, type CSSProperties } from "react";

const layers = [
  ["face", "Face", "var(--bisel-control)", "The material."],
  ["shade", "Shade", "var(--bisel-bevel-shade)", "Slightly darker towards the bottom."],
  ["light", "Light", "var(--bisel-bevel-light)", "One bright pixel along the top."],
  ["rim", "Rim", "var(--bisel-bevel-inner)", "A fainter line just inside the edge."],
  ["cut", "Cut", "var(--bisel-bevel-ring)", "The dark hairline around it."],
  ["drop", "Shadow", "light-dark(rgb(27 26 24 / 0.13), rgb(0 0 0 / 0.4))", "What it casts on the page."],
] as const;

/** A button at five times its size, that can be taken apart. */
export function Specimen() {
  const [off, setOff] = useState<string[]>([]);
  const [last, setLast] = useState<string>();
  const [presses, setPresses] = useState(0);
  const style = Object.fromEntries(layers.filter(([key]) => !off.includes(key)).map(([key, , value]) => [`--${key}`, value])) as CSSProperties;
  const shown = layers.find(([key]) => key === last);
  return (
    <div className="well relative grid min-w-0 justify-items-center gap-8 px-4 pt-12 pb-5 sm:pt-20">
      <button type="button" style={style} onClick={() => setPresses(presses + 1)} className="specimen focus-ring max-w-full cursor-pointer select-none">Press me</button>
      <div className="grid justify-items-center gap-3">
        <p aria-live="polite" className="min-h-5 text-center text-small text-ink-3">
          {shown ? <><span className="font-medium text-ink-2">{off.includes(shown[0]) ? `Without the ${shown[1].toLowerCase()}` : shown[1]}</span>. {shown[3]}</> : presses > 2 ? "Satisfying, isn’t it?" : "A button at five times its size. Take a layer away to see what it does."}
        </p>
        <div role="group" aria-label="Layers of the button" className="flex flex-wrap justify-center gap-1.5">
          {layers.map(([key, name]) => (
            <ToggleButton
              key={key}
              size="sm"
              pressed={!off.includes(key)}
              onPressedChange={(on) => {
                setOff(on ? off.filter((each) => each !== key) : [...off, key]);
                setLast(key);
              }}
            >
              {name}
            </ToggleButton>
          ))}
          {off.length > 0 && <Button size="sm" variant="ghost" onClick={() => { setOff([]); setLast(undefined); }}>Put it back</Button>}
        </div>
      </div>
    </div>
  );
}
