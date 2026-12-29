import { Button, Dial, IconButton, Ticker } from "@bisel/react";
import { Flame, Minus, Plus } from "lucide-react";
import { useState } from "react";

/** Drag a knob up or down, or go round it. It follows whichever you do. Hold Shift to be exact, and double-click to take it back to where it started. */
export function Basic() {
  const [volume, setVolume] = useState(64);
  return (
    <div className="grid justify-items-center gap-3">
      <Dial aria-label="Volume" size={112} value={volume} defaultValue={64} onValueChange={setVolume} format={(value) => `${value} %`} />
      <Ticker className="text-heading font-semibold text-ink">{`${volume} %`}</Ticker>
      <div className="flex gap-2">
        {[0, 50, 100].map((value) => <Button key={value} size="sm" onClick={() => setVolume(value)}>{value}</Button>)}
      </div>
    </div>
  );
}

/** A ring for the one number that matters. The light runs from the temperature it is to the one you want, and the middle is yours. */
export function Thermostat() {
  const [wanted, setWanted] = useState(21.5);
  const now = 18.5;
  const heating = wanted > now;
  const to = (value: number) => setWanted(Math.min(30, Math.max(10, value)));
  return (
    <Dial look="ring" size={264} aria-label="Workshop temperature" min={10} max={30} step={0.5} ticks={0.5} origin={now} mark={now} value={wanted} onValueChange={setWanted} format={(value) => `${value} °C`}>
      <span className="text-small text-ink-3">{heating ? "Heating to" : "Resting at"}</span>
      <Ticker className="text-[3.25rem] leading-none font-semibold tracking-[-0.04em] text-ink">{`${wanted.toFixed(1)}°`}</Ticker>
      <span className="mt-1.5 flex items-center gap-1 text-small text-ink-2">{heating && <Flame aria-hidden className="size-3.5 text-warn" />}{now}° now</span>
      <span className="mt-3 flex gap-2">
        <IconButton label="Cooler" tip={false} variant="secondary" size="sm" onClick={() => to(wanted - 0.5)}><Minus aria-hidden /></IconButton>
        <IconButton label="Warmer" tip={false} variant="secondary" size="sm" onClick={() => to(wanted + 0.5)}><Plus aria-hidden /></IconButton>
      </span>
    </Dial>
  );
}

const channels = [
  { name: "Kick", tone: 40, pan: 0 },
  { name: "Snare", tone: 62, pan: -18 },
  { name: "Hat", tone: 78, pan: 24 },
  { name: "Clap", tone: 25, pan: 0 },
];

/** Small ones for a desk, with the value over the knob while it's held. A balance is filled from its middle. */
export function Desk() {
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-7">
      {channels.map(({ name, tone, pan }) => (
        <div key={name} className="grid justify-items-center gap-2">
          <Dial aria-label={`${name}, tone`} bubble size={52} defaultValue={tone} />
          <Dial aria-label={`${name}, balance`} bubble size={34} min={-50} max={50} origin={0} defaultValue={pan} format={(value) => (value ? `${Math.abs(value)} ${value < 0 ? "left" : "right"}` : "Middle")} />
          <span className="text-small font-medium text-ink-2">{name}</span>
        </div>
      ))}
    </div>
  );
}

/** With few steps it's drawn to each one, so you feel them go by. */
export function Steps() {
  const [speed, setSpeed] = useState(2);
  return (
    <div className="grid justify-items-center gap-2">
      <Dial aria-label="Lathe speed" size={96} max={6} ticks={1} value={speed} onValueChange={setSpeed} />
      <span className="text-small font-medium text-ink-2">Speed <Ticker>{speed}</Ticker></span>
    </div>
  );
}
