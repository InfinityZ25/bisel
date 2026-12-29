import { Button, Dial, Slider, Ticker, cn } from "@bisel/react";
import { Flame } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Blind } from "./blind.js";
import type { Home } from "./data.js";
import { lampsIn, windows, type Lamp, type Room, type RoomId } from "./flat.js";
import type { Light } from "./light.js";
import type { By } from "./plan.js";
import { lampColour, rgb } from "./sky.js";

export type RoomProps = {
  room: Room;
  home: Home;
  temperature: number;
  light: Light;
  onLamp: (lamp: Lamp, level: number, by: By) => void;
  onWarmth: (lamp: Lamp, warmth: number) => void;
  onAll: (room: RoomId, on: boolean) => void;
  onBlind: (room: RoomId, down: number) => void;
  onWanted: (room: RoomId, degrees: number) => void;
};

const COOLEST = 5600;
const WARMEST = 2000;
const whites = `linear-gradient(to right, ${[2000, 2700, 3500, 4600, 5600].map((kelvin) => rgb(lampColour(kelvin))).join(", ")})`;
const tone = (kelvin: number) => (kelvin < 2400 ? "Candle" : kelvin < 3000 ? "Warm" : kelvin < 3900 ? "Soft white" : kelvin < 4800 ? "White" : "Daylight");
/** A taller groove than a slider's own, because the light is what's to be seen. */
const wide = "[&_.bisel-slider-track]:top-1.25 [&_.bisel-slider-track]:h-3.5";

/** What can be done in a room: its lamps, its warmth and its blind. */
export function RoomControls({ room, home, temperature, light, onLamp, onWarmth, onAll, onBlind, onWanted }: RoomProps) {
  const own = lampsIn(room.id);
  const list = useRef<HTMLUListElement>(null);
  // How bright they are drawn is the light's to say, so they come up with it.
  const [first] = useState(home.lamps);
  useEffect(() => {
    const marks = [...list.current!.children] as HTMLElement[];
    return light.watch((now) => marks.forEach((mark, index) => mark.style.setProperty("--level", (now.level(lampsIn(room.id)[index].id) / 100).toFixed(4))));
  }, [light, room]);
  const on = own.filter((lamp) => home.lamps[lamp.id].level > 0).length;
  const openings = windows.filter((pane) => pane.room === room.id && pane.side !== "north").length;
  const heated = room.id !== "balcony";
  const wanted = home.wanted[room.id];
  const heating = wanted - temperature > 0.05;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
      <section>
        <div className="mb-1 flex h-9 items-center justify-between gap-3">
          <h3 className="text-body font-semibold text-ink">{own.length > 1 ? "Lamps" : "Lamp"}</h3>
          {own.length > 1 && <Button size="sm" variant="ghost" className="-me-3" onClick={() => onAll(room.id, !on)}>{on ? "All off" : "All on"}</Button>}
        </div>
        <ul ref={list} className="grid gap-4">
          {own.map((lamp) => {
            const { level, warmth } = home.lamps[lamp.id];
            const colour = rgb(lampColour(warmth));
            return (
              <li key={lamp.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5" style={{ "--lamp": colour, "--level": first[lamp.id].level / 100 } as CSSProperties}>
                <button type="button" aria-pressed={level > 0} aria-label={lamp.name} onClick={() => onLamp(lamp, level ? 0 : -1, "press")} className="press focus-ring raised relative row-span-2 grid size-11 cursor-pointer place-items-center rounded-full">
                  <span className="nido-halo -inset-2.5" />
                  <span className="nido-cap nido-cap-big" />
                </button>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-body font-medium text-ink">{lamp.name}</span>
                  <span className="shrink-0 text-small text-ink-3"><Ticker className="font-medium text-ink-2">{level ? `${level} %` : "Off"}</Ticker>{level > 0 && <span className="max-[22rem]:hidden">, {tone(warmth).toLowerCase()}</span>}</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
                  <Slider aria-label={`${lamp.name}, brightness`} className={wide} value={level} format={(value) => (value ? `${value} %` : "Off")} onValueChange={(value) => onLamp(lamp, value, "hand")} track={`linear-gradient(to right, light-dark(#4a4038, #211d1a), color-mix(in srgb, ${colour} 62%, #5a4430) 34%, ${colour} 74%, color-mix(in srgb, ${colour} 60%, white))`} />
                  <Slider aria-label={`${lamp.name}, warmth`} className={wide} min={WARMEST} max={COOLEST} step={100} value={warmth} format={(value) => `${tone(value)}, ${value} kelvin`} onValueChange={(value) => onWarmth(lamp, value)} track={whites} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {heated ? (
        <section className={cn("grid items-center gap-6", openings ? "grid-cols-[minmax(0,1fr)_7.5rem]" : "justify-items-center")}>
          <h3 className="sr-only">Heating{openings ? " and blinds" : ""}</h3>
          <div className="relative grid justify-items-center">
            <span aria-hidden className="absolute top-0 grid aspect-square w-52 max-w-full place-items-center"><span className="size-3/5 rounded-full bg-[radial-gradient(closest-side,#ff8a3d,transparent)] transition-opacity duration-500" style={{ opacity: Math.max(0, Math.min(0.42, (wanted - temperature) * 0.14)) }} /></span>
            <Dial look="ring" size={208} aria-label={`${room.name}, temperature`} min={14} max={26} step={0.5} ticks={0.5} origin={temperature} mark={temperature} value={wanted} onValueChange={(value) => onWanted(room.id, value)} format={(value) => `${value} degrees`}>
              <span className="text-caption text-ink-3">{heating ? "Heating to" : temperature - wanted > 0.05 ? "Cooling to" : "Resting at"}</span>
              <Ticker className="text-[2.625rem] leading-none font-semibold tracking-[-0.04em] text-ink">{`${wanted.toFixed(1)}°`}</Ticker>
              <span className="mt-1 flex items-center gap-1 text-caption text-ink-2"><Flame aria-hidden className={cn("size-3 text-warn transition-opacity duration-300", !heating && "opacity-0")} /><Ticker>{`${temperature.toFixed(1)}° now`}</Ticker><span className="size-3" /></span>
            </Dial>
          </div>
          {openings > 0 && <Blind light={light} room={room.id} name={openings > 1 ? "Blinds" : "Blind"} value={home.blinds[room.id]} onChange={(down) => onBlind(room.id, down)} className="h-68" />}
        </section>
      ) : (
        <p className="text-small text-ink-3">It’s <span className="font-medium text-ink-2 tabular-nums">{temperature.toFixed(0)}°</span> out here. The string lights go off by themselves at midnight.</p>
      )}
    </div>
  );
}
