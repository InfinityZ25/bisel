import { Button, FeelSettings, IconButton, Popover, Segmented, SoundToggle, Ticker, toast } from "@bisel/react";
import { AppWindow, ChevronDown, Columns2, Grid2x2, Map as MapIcon, SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";

import { towns, type Town } from "./model/island.js";
import { degrees, windUnits, type Units } from "./model/say.js";
import { airAt } from "./model/weather.js";
import type { Room } from "./show/address.js";
import { useShown } from "./show/clock.js";
import { isLit, pullLamp } from "./show/lamp.js";
import { forget, recall, remember, useMemory } from "./show/memory.js";
import { closeShutters } from "./window/warnings.js";

export const rooms = [
  { id: "window", label: "Window", icon: <AppWindow /> },
  { id: "map", label: "Map", icon: <MapIcon /> },
  { id: "towns", label: "Towns", icon: <Grid2x2 /> },
] as const satisfies readonly { id: Room; label: string; icon: ReactNode }[];

function Temp({ town, units }: { town: Town; units: Units }) {
  return <Ticker className="text-title font-semibold tabular-nums text-ink">{useShown(({ at }) => degrees(airAt(town, at).temp, units))}</Ticker>;
}
/** The towns by name, for a small panel. */
function List({ units, skip, onChoose }: { units: Units; skip?: string; onChoose: (town: Town) => void }) {
  return (
    <ul className="-mx-1.5 grid">
      {towns.filter(({ id }) => id !== skip).map((town) => (
        <li key={town.id}>
          <button type="button" onClick={() => onChoose(town)} className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-item px-2 py-1.5 text-start hover:bg-surface-2 touch:py-2.5">
            <span className="min-w-0 flex-1"><b className="block text-body font-medium text-ink">{town.name}</b><span className="block truncate text-small text-ink-3">{town.about}</span></span>
            <Temp town={town} units={units} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Settings() {
  const { temp, wind, shutters } = useMemory();
  const lit = useShown(isLit);
  const again = () => {
    const before = recall();
    forget();
    toast("As on the first day", { action: { label: "Undo", onSelect: () => remember(before) } });
  };
  return (
    <Popover label="Settings" align="end" className="w-80" trigger={<IconButton label="Settings" variant="secondary"><SlidersHorizontal aria-hidden /></IconButton>}>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3"><span className="text-body text-ink">Warmth in</span><Segmented size="sm" label="Warmth in" value={temp} onValueChange={(to) => remember({ temp: to })} options={[{ value: "c", label: "°C" }, { value: "f", label: "°F" }]} /></div>
        <div className="grid gap-1.5"><span className="text-body text-ink">Wind in</span><Segmented full size="sm" label="Wind in" value={wind} onValueChange={(to) => remember({ wind: to })} options={(Object.keys(windUnits) as Units["wind"][]).map((value) => ({ value, label: windUnits[value][0] }))} /></div>
        <div className="flex items-center justify-between gap-3"><span className="text-body text-ink">Shutters</span><Segmented size="sm" label="Shutters" value={shutters ? "closed" : "open"} onValueChange={(to) => closeShutters(to === "closed")} options={[{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }]} /></div>
        <div className="flex items-center justify-between gap-3"><span className="text-body text-ink">Lamp</span><Segmented size="sm" label="Lamp" value={lit ? "on" : "out"} onValueChange={(to) => (to === "on") === lit || pullLamp()} options={[{ value: "on", label: "On" }, { value: "out", label: "Out" }]} /></div>
        <FeelSettings kinds={["sound", "shake", "touch"]} className="border-t border-line pt-4" />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3"><p className="text-small text-pretty text-ink-3">Gauges, brass hands and what you’ve read stay on this device.</p><Button size="sm" onClick={again}>Forget it all</Button></div>
      </div>
    </Popover>
  );
}

/** One button all along: it asks for a second town, and once there is one it puts it away. */
function Compare({ name, id, on, units, onBeside }: { name: string; id: string; on: boolean; units: Units; onBeside: (town: Town | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      label={`Compare ${name} with`} align="end" className="w-80" open={open && !on} onOpenChange={(next) => (on && next ? onBeside(null) : setOpen(next))}
      trigger={<IconButton label={on ? "One town again" : "Compare two towns"} variant="secondary" pressed={on} data-compare=""><Columns2 aria-hidden /></IconButton>}
    >
      {({ close }) => <><p className="mb-1.5 text-small text-ink-2">Compare {name} with</p><List units={units} skip={id} onChoose={(town) => { close(); onBeside(town); }} /></>}
    </Popover>
  );
}

export function Header({ room, units, onRoom, onTown, onBeside }: { room: Room; units: Units; onRoom: (room: Room) => void; onTown: (town: Town) => void; onBeside: (town: Town | null) => void }) {
  const [name, id, about] = [useShown(({ here }) => here.town.name), useShown(({ here }) => here.town.id), useShown(({ here }) => here.town.about)];
  const beside = useShown(({ there }) => there !== null);
  return (
    <header className="cumulus-header">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <h1 className="sr-only">Cumulus, the weather in {name}</h1>
        <Popover label="Towns" className="w-80" trigger={<button type="button" className="cumulus-town focus-ring"><span className="truncate">{name}</span><ChevronDown aria-hidden /></button>}>
          {({ close }) => <List units={units} onChoose={(town) => { onTown(town); close(); }} />}
        </Popover>
        <p className="min-w-0 truncate text-small text-ink-3 max-lg:hidden">{about}</p>
      </div>
      <Segmented className="cumulus-rooms" label="Where to look" value={room} onValueChange={onRoom} options={rooms.map(({ id: value, label, icon }) => ({ value, label, icon }))} />
      <div className="flex flex-1 items-center justify-end gap-1.5">
        <Compare name={name} id={id} on={beside && room === "window"} units={units} onBeside={onBeside} />
        <SoundToggle className="cumulus-sound" />
        <Settings />
      </div>
    </header>
  );
}
