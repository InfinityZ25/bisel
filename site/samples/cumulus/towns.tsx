import { cn, Ticker } from "@bisel/react";
import { useEffect, useRef } from "react";

import { towns, type Town } from "./model/island.js";
import { degrees, skyName, type Units } from "./model/say.js";
import { airAt } from "./model/weather.js";
import { sunAt } from "./model/heavens.js";
import { Shaded } from "./desk/room.js";
import { useShown } from "./show/clock.js";
import { askStill } from "./window/stills.js";

/** One of the eight, as it is out there at the hour that's shown. */
function Small({ town, units, here, onChoose }: { town: Town; units: Units; here: boolean; onChoose: (town: Town) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // A new picture for every half hour that's gone by, and none in between.
  const half = useShown(({ at }) => Math.round(at * 2) / 2);
  useEffect(() => {
    let cancel = () => {};
    const timer = setTimeout(() => (cancel = askStill(canvas.current!, town, half)), 60);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [town, half]);
  const temp = useShown(({ at }) => degrees(airAt(town, at).temp, units));
  const sky = useShown(({ at }) => skyName(airAt(town, at), sunAt(at).high < -0.5));
  return (
    <li>
      <Shaded high={1.2} className="h-full">
        <button type="button" onClick={() => onChoose(town)} aria-label={`${town.name}: ${temp}, ${sky.toLowerCase()}. ${town.about}`} aria-current={here || undefined} className={cn("cumulus-small edge focus-ring bg-surface", here && "chosen")}>
          <span className="view"><canvas ref={canvas} aria-hidden /></span>
          <span className="cumulus-label"><b className="truncate">{town.name}</b><span>{sky}</span><Ticker>{temp}</Ticker></span>
        </button>
      </Shaded>
    </li>
  );
}
/** A wall of eight windows. */
export function Towns({ units, onChoose }: { units: Units; onChoose: (town: Town) => void }) {
  const here = useShown((now) => now.here.town.id);
  return <ul className="cumulus-towns">{towns.map((town) => <Small key={town.id} town={town} units={units} here={town.id === here} onChoose={onChoose} />)}</ul>;
}
