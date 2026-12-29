/* Where to, when, and whether there's enough in the battery to get there. */
import { Button, IconButton, Notice, Swap, Switch, Ticker } from "@bisel/react";
import { ArrowLeft, BedDouble, ChevronRight, Plug, Route as RouteIcon, Truck } from "lucide-react";
import { useState } from "react";

import { Arrow, distance } from "../cluster.js";
import { getCar, setCar, useCar } from "../garage.js";
import { roadOf } from "../model/road.js";
import { routes, type Way } from "../model/routes.js";
import { useTime } from "../clock.js";
import { tell } from "../tell.js";
import { useReadings, world } from "../world.js";
import { RouteMap } from "./map.js";
import { PanelHead } from "./head.js";

function choose(id: string, name: string) {
  const { route, plugged } = getCar();
  const { at } = world.drive;
  world.go(id);
  tell(`Off to ${name}`, { description: `${Math.round(roadOf(id).long / 1000)} km, from your own door.`, action: { label: "Undo", onSelect: () => { world.go(route, at); if (plugged) world.plug(true); } } });
}

function Choose({ onDone }: { onDone: () => void }) {
  const { route } = useCar();
  return (
    <>
      <PanelHead title="Where to?" start={<IconButton size="lg" label="Back to the way there" onClick={onDone}><ArrowLeft aria-hidden /></IconButton>} />
      <ul className="grid gap-2">
        {routes.map(({ id, name, about }) => (
          <li key={id}>
            <button type="button" onClick={() => { choose(id, name); onDone(); }} className="volta-row raised press-wide focus-ring">
              <span className="min-w-0 flex-1"><span className="block text-title font-semibold">{name}</span><span className="block text-small text-ink-3">{about}</span></span>
              <span className="text-small text-ink-2 tabular-nums">{id === route ? "Again" : `${Math.round(roadOf(id).long / 1000)} km`}</span>
              <ChevronRight aria-hidden className="size-4 text-ink-3" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** What the battery has to say about all this. */
function Enough() {
  const car = useCar();
  const { there, toCharger, left, range, flat, parked } = useReadings();
  const { charger } = world.road;
  if (flat && parked) return <Notice tone="warn" title="Empty" action={<Button size="lg" icon={<Truck aria-hidden />} onClick={() => world.rescue()}>Call the van</Button>}>It comes from the nearest farm, with enough to reach a charger.</Notice>;
  const ahead = toCharger > 0;
  const at = Math.round(((world.drive.energy - (world.drive.usage * toCharger) / 1000) / 62) * 100);
  return (
    <div className="grid gap-2">
      {ahead && (
        <Switch
          checked={car.stops}
          onCheckedChange={(stops) => setCar({ stops })}
          end
          label={`Stop at ${charger.name}`}
          description={`In ${toCharger} km, with ${Math.max(0, at)} % left. ${charger.power} kW, €${charger.price.toFixed(2)} a kWh.`}
        />
      )}
      {(!ahead || !car.stops) && (there >= 0 ? <p className="text-small text-ink-2">You’ll have {there} % when you get there.</p> : <p className="text-small text-warn">It runs out about {Math.max(1, Math.round(left - range))} km short. {ahead ? "A stop would see to that." : "Driving gently helps a little."}</p>)}
    </div>
  );
}

function Arrived({ onChoose }: { onChoose: () => void }) {
  const { used, back, clock } = useReadings();
  return (
    <div className="grid gap-4">
      <p className="text-body text-ink-2">{clock > 0 ? <>That took {clock} minutes and {Math.max(0, Math.round((used - back) * 10) / 10)} kWh. Going down the hills gave {back} of it back.</> : "You’re here already."}</p>
      <div className="flex gap-2">
        <Button size="lg" variant="primary" icon={<RouteIcon aria-hidden />} onClick={onChoose} className="flex-1">Somewhere else</Button>
        <Button size="lg" icon={<Plug aria-hidden />} onClick={() => world.plug(true)}>Plug in</Button>
      </div>
    </div>
  );
}

function Way_() {
  const { left, minutes, next, napping, drowsy, toCharger } = useReadings();
  return (
    <>
      <div className="volta-step">
        <Arrow way={next.what === "turn" ? (next.way as Way) : toCharger >= 0 ? "charge" : "stop"} />
        <p className="min-w-0 flex-1"><span className="block truncate text-body font-medium">{next.onto}</span><span className="block text-small text-ink-3 tabular-nums">{next.metres ? `in ${distance(next.metres)}` : "right here"}{!drowsy && !napping && next.metres > 0 && ". Stay up"}</span></p>
        <Button size="lg" icon={<BedDouble aria-hidden />} disabled={!drowsy && !napping} onClick={() => (napping ? world.wakeUp() : world.nap())}>{napping ? "Wake up" : "Nod off"}</Button>
      </div>
      <p className="sr-only">{left} km and {minutes} minutes to go</p>
    </>
  );
}

export default function RoutePanel() {
  const { route, stops } = useCar();
  const [choosing, setChoosing] = useState(false);
  const { left, minutes, parked } = useReadings();
  const arrives = useTime(minutes);
  const road = roadOf(route);
  return (
    <Swap id={choosing ? "choose" : "way"} direction={choosing ? 1 : -1} className="h-full">
      {choosing ? <Choose onDone={() => setChoosing(false)} /> : (
        <div className="volta-stack">
          <PanelHead title={road.route.name} end={<Button size="lg" onClick={() => setChoosing(true)}>Change</Button>}>
            {parked === "end" ? "You’re there" : <span className="tabular-nums"><Ticker>{arrives || "–"}</Ticker> · {left} km · {minutes} min</span>}
          </PanelHead>
          <RouteMap route={route} stops={stops} className="volta-right flex-1" />
          {parked === "end" ? <Arrived onChoose={() => setChoosing(true)} /> : (
            <>
              {parked === "charger" ? <Button size="lg" variant="primary" icon={<Plug aria-hidden />} onClick={() => world.plug(true)}>Plug in at {road.charger.name}</Button> : <Way_ />}
              <Enough />
            </>
          )}
        </div>
      )}
    </Swap>
  );
}
