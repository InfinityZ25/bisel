/* The car from the inside: one sheet of glass with the road in it, a light along its foot, and under that a shelf with everything a hand goes to without looking. */
import { Button, IconButton, Segmented, Swap, TabBar, cn, sound, type Place } from "@bisel/react";
import { CarFront, DoorOpen, LayoutGrid, Lightbulb, Map as MapIcon, Music2, Phone, Plug, PlugZap, Wind } from "lucide-react";
import { Suspense, lazy, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { Asleep, Battery, Beside, Cluster, Limit, Next } from "./cluster.js";
import { useKeys } from "./feet.js";
import { useFoot } from "./foot.js";
import { getCar, useCar } from "./garage.js";
import { changeMode } from "./look.js";
import type { Mode } from "./model/drive.js";
import RoutePanel from "./panels/route.js";
import { Pedal } from "./pedals.js";
import { go, usePlace, type PlaceId, type Shape } from "./place.js";
import { SoundKey } from "./sound-key.js";
import { Rise, Strip } from "./strip.js";
import { Overhead, Under } from "./under.js";
import { useReadings, world } from "./world.js";

const bring = { air: () => import("./panels/air.js"), music: () => import("./panels/music.js"), car: () => import("./panels/car.js"), people: () => import("./panels/people.js"), light: () => import("./panels/light.js"), charge: () => import("./panels/charge.js") };
const [AirPanel, MusicPanel, CarPanel, PeoplePanel, LightPanel, ChargePanel] = [lazy(bring.air), lazy(bring.music), lazy(bring.car), lazy(bring.people), lazy(bring.light), lazy(bring.charge)];
const Notch = lazy(() => import("./notch.js"));
const Sheet = lazy(() => import("./sheet.js"));
/** The rest comes once the road is there, so that nobody at the wheel waits for a door. */
function useTheRest() {
  useEffect(() => {
    const timer = setTimeout(() => void Promise.allSettled([...Object.values(bring), () => import("./said.js")].map((each) => each())), 1800);
    return () => clearTimeout(timer);
  }, []);
}
const panels: Record<PlaceId, () => ReactNode> = { route: () => <RoutePanel />, air: () => <AirPanel />, music: () => <MusicPanel />, car: () => <CarPanel />, people: () => <PeoplePanel />, light: () => <LightPanel /> };

const doors: Place[] = [
  { id: "route", label: "Route", icon: <MapIcon aria-hidden /> },
  { id: "air", label: "Air", icon: <Wind aria-hidden /> },
  { id: "music", label: "Music", icon: <Music2 aria-hidden /> },
  { id: "car", label: "Car", icon: <CarFront aria-hidden /> },
  { id: "people", label: "People", icon: <Phone aria-hidden /> },
  { id: "light", label: "Light", icon: <Lightbulb aria-hidden /> },
];

/** Three springs: long and slack, as it comes, and wound up. */
const coils: Record<Mode, string> = { glide: "M2 8.5c3.5-5 6.5-5 10 0s6.5 5 10 0M2 15.5c3.5-5 6.5-5 10 0s6.5 5 10 0", tour: "M4 20 9 4M20 20 15 4M12 5v2.5M12 11v3M12 17.5v2.5", storm: "M13.5 2.5 5 13.5h6L10 21.5l8.5-11h-6z" };
const Coil = ({ mode }: { mode: Mode }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={coils[mode]} /></svg>;
const names: Record<Mode, string> = { glide: "Glide", tour: "Tour", storm: "Storm" };
export function Modes({ full, className }: { full?: boolean; className?: string }) {
  const { mode } = useCar();
  return <Segmented size="lg" full={full} label="How it drives" value={mode} onValueChange={changeMode} className={className} options={(["glide", "tour", "storm"] as const).map((value) => ({ value, label: names[value], icon: <Coil mode={value} /> }))} />;
}
/** The one thing to press, for whoever would rather look out of the window. */
export function Self({ className, short = false }: { className?: string; short?: boolean }) {
  const { auto } = useReadings();
  return (
    <Button size="lg" variant={auto ? "primary" : "secondary"} aria-pressed={auto} onClick={() => world.self(!auto)} className={cn("volta-self", className)}>
      {auto ? (short ? "Driving" : "It’s driving") : short ? "Let it drive" : "Let it drive"}
    </Button>
  );
}

/** What's shown the first time: one line, on the road itself, gone for good once it has moved. */
function First({ hand }: { hand: boolean }) {
  const { met, plugged } = useCar();
  if (met || plugged) return null;
  return <p className="volta-first lifted edge">{hand ? <><b>Hold the wide pedal.</b> Or let it drive.</> : <><b>Hold the wide pedal</b>, or the up arrow. Or let it drive.</>}</p>;
}

/** In Storm the wheel hums, and so does everything it holds: for as long as there's power going down, and not merely a foot. */
function useHumming(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let on = false;
    return world.onFrame(() => {
      const { drive, napping } = world;
      const hums = getCar().mode === "storm" && drive.pedal > 0 && drive.power > 12 && !napping;
      if (hums === on) return;
      root.current?.toggleAttribute("data-humming", (on = hums));
    });
  }, [root]);
}
/** What the other half of the glass shows, or the sheet that's instead of it. */
function PanelFor({ place, plugged }: { place: PlaceId; plugged: boolean }) {
  const shown = plugged && place === "route" ? "charge" : place;
  return <Swap id={shown} direction={0} className="h-full"><Suspense>{shown === "charge" ? <ChargePanel /> : panels[place]()}</Suspense></Swap>;
}
const Doors = ({ place }: { place: PlaceId }) => <TabBar label="The rest of the car" contained places={doors} value={place} onValueChange={(id) => go(id as PlaceId)} onDetent={() => sound("detent", { volume: 0.4 })} className="volta-doors" />;

/**
 * Wide, half of the glass is the road and half is whatever you're looking at.
 * In the hand it's all road, with the pedals under the thumbs, and the rest comes
 * up from below when it's asked for.
 */
export function Dash({ shape, onLeave }: { shape: Shape; /** Out of the car again, where it's in a pocket. */ onLeave?: () => void }) {
  useKeys();
  useTheRest();
  const root = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  useHumming(root);
  useFoot(foot, shape === "wide");
  const place = usePlace();
  const [more, setMore] = useState(false);
  const { plugged } = useCar();
  const { parked, napping } = useReadings();
  // Whoever nods off out of a sheet wants to see it.
  useEffect(() => { if (napping) setMore(false); }, [napping]);
  const hand = shape === "lying" || shape === "pocket";
  return (
    <div ref={root} className="volta-dash" data-shape={shape} data-napping={napping || undefined}>
      <div className="volta-glass">
        <Cluster>
          {!plugged && <><Next /><Limit /></>}
          <Battery />
          <First hand={hand} />
          <Beside />
          <Asleep />
          {hand && parked === "charger" && !plugged && <Button size="lg" variant="primary" icon={<Plug aria-hidden />} onClick={() => world.plug(true)} className="volta-plug">Plug in</Button>}
          {hand && plugged && <Button size="lg" icon={<PlugZap aria-hidden />} onClick={() => world.plug(false)} className="volta-plug">Unplug</Button>}
        </Cluster>
        {!hand && <section aria-label={doors.find(({ id }) => id === place)?.label} className="volta-panel lifted edge"><div className="volta-panel-in fade-y"><PanelFor place={place} plugged={plugged} /></div></section>}
        <Rise />
        {napping && <div aria-hidden className="volta-wake" onPointerDown={() => world.wakeUp()} />}
        <Suspense><Notch /></Suspense>
      </div>
      <div ref={foot}><Strip /></div>
      {hand ? (
        <div className="volta-shelf">
          <Pedal foot="brake" />
          <div className="volta-hands">
            <Self short={shape === "pocket"} />
            <Modes full={shape === "pocket"} />
            <IconButton size="lg" variant="secondary" label="The rest of the car" onClick={() => setMore(true)}><LayoutGrid aria-hidden /></IconButton>
            {onLeave && <IconButton size="lg" variant="ghost" label="Get out" onClick={onLeave}><DoorOpen aria-hidden /></IconButton>}
          </div>
          <Pedal foot="go" />
          <Suspense>
            <Sheet open={more} onClose={() => setMore(false)} label="The rest of the car">
              <div className="volta-panel-in fade-y"><PanelFor place={place} plugged={plugged} /></div>
              <Doors place={place} />
            </Sheet>
          </Suspense>
        </div>
      ) : (
        <div className="volta-shelf">
          <div className="volta-hands">
            <Pedal foot="brake" />
            <Pedal foot="go" />
            <Self />
            <Modes />
            <SoundKey className="ms-auto" />
          </div>
          <Doors place={place} />
        </div>
      )}
      <Overhead />
      <Under />
    </div>
  );
}
