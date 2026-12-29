/*
 * The same car in your pocket. It stands at the top of the screen whatever you
 * do, and turns to show the part of itself you're talking about; what a thumb
 * needs is under it. Get in, and it's the road.
 */
import { Button, IconButton, SlideTo, Swap, TabBar, Ticker, ToggleButton, sound, type Place } from "@bisel/react";
import { BatteryCharging, CarFront, Lightbulb, LightbulbOff, Lock, MapPin, SlidersHorizontal, Thermometer } from "lucide-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";

import { BodyView } from "./body.js";
import { lock, shutAll } from "./doing.js";
import { useFoot } from "./foot.js";
import { setCar, useCar } from "./garage.js";
import { openStill } from "./model/car.js";
import { SoundKey } from "./sound-key.js";
import { useReadings, useWords } from "./world.js";

const errands = () => import("./errands.js");
const Climate = lazy(() => errands().then(({ Climate }) => ({ default: Climate })));
const Where = lazy(() => errands().then(({ Where }) => ({ default: Where })));
const Charge = lazy(() => errands().then(({ Charge }) => ({ default: Charge })));
const LightPanel = lazy(() => import("./panels/light.js"));
const Sheet = lazy(() => import("./sheet.js"));
type PocketPlace = "car" | "warm" | "where" | "charge";
const tabs: Place[] = [
  { id: "car", label: "Car", icon: <CarFront aria-hidden /> },
  { id: "warm", label: "Climate", icon: <Thermometer aria-hidden /> },
  { id: "where", label: "Where", icon: <MapPin aria-hidden /> },
  { id: "charge", label: "Charge", icon: <BatteryCharging aria-hidden /> },
];
/** Which side of it each is about: its face, its side, its back from the right, and the corner with the port. */
const sides: Record<PocketPlace, number> = { car: 0.72, warm: 1.42, where: 2.5, charge: -2.35 };

function Keys({ onEnter }: { onEnter: () => void }) {
  const { locked, lamps, open } = useCar();
  return (
    <div className="grid gap-3">
      {locked ? (
        <SlideTo key="open" size="lg" again={300} done="Open" onSlide={() => void lock(false)} onLand={() => sound("release")}>Slide to unlock</SlideTo>
      ) : (
        <Button size="lg" variant="primary" onClick={onEnter} className="volta-tall">Get in and drive</Button>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button size="lg" icon={<Lock aria-hidden />} disabled={locked} onClick={() => lock(true)} className="volta-tile">{locked ? "Locked" : "Lock"}</Button>
        <ToggleButton size="lg" pressed={lamps} onPressedChange={(lamps) => { setCar({ lamps }); sound(lamps ? "on" : "off"); }} icon={lamps ? <Lightbulb aria-hidden /> : <LightbulbOff aria-hidden />} className="volta-tile">Lamps</ToggleButton>
        <Button size="lg" disabled={!open.length} onClick={shutAll} icon={<CarFront aria-hidden />} className="volta-tile">Shut all</Button>
      </div>
    </div>
  );
}

export function Pocket({ onEnter }: { onEnter: () => void }) {
  const car = useCar();
  const [place, setPlace] = useState<PocketPlace>("car");
  const [settings, setSettings] = useState(false);
  const { full, range, road, charging } = useReadings();
  const { text } = useWords();
  const foot = useRef<HTMLDivElement>(null);
  useFoot(foot);
  // The rest of it comes once the car's there.
  useEffect(() => {
    const timer = setTimeout(() => void errands().catch(() => {}), 1200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="volta-pocket">
      <header className="flex items-center gap-1 ps-4 pe-2 pt-2">
        <div className="min-w-0 flex-1">
          <p className="text-heading font-semibold tabular-nums"><Ticker>{range}</Ticker> km <span className="text-body font-normal text-ink-3">· {full} %</span></p>
          <p className="truncate text-small text-ink-2">{openStill(car.open) ?? `${charging ? "Charging" : car.locked ? "Locked" : "Unlocked"}, on ${road}`}</p>
        </div>
        <SoundKey />
        <IconButton size="lg" label="Settings" onClick={() => setSettings(true)}><SlidersHorizontal aria-hidden /></IconButton>
      </header>
      <BodyView from={sides[place]} className="volta-hero" />
      <div className="volta-hand">
        <Swap id={place} className="h-full"><Suspense>{{ car: <Keys onEnter={onEnter} />, warm: <Climate />, where: <Where />, charge: <Charge /> }[place]}</Suspense></Swap>
      </div>
      <div ref={foot}><TabBar label="Volta" contained places={tabs} value={place} onValueChange={(id) => setPlace(id as PocketPlace)} onDetent={() => sound("detent", { volume: 0.4 })} className="volta-doors" /></div>
      <p role="status" className="sr-only">{text}</p>
      <Suspense><Sheet open={settings} onClose={() => setSettings(false)} label="Light and sound"><div className="volta-panel-in fade-y"><Suspense><LightPanel /></Suspense></div></Sheet></Suspense>
    </div>
  );
}
