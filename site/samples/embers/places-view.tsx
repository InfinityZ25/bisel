/* Whichever of the quieter places it is. */
import css from "./css/places.css?inline";
import spread from "./css/spread.css?inline";
import { Find, Fire, Shelf, Spoils, Trader } from "./places.js";
import type { Run } from "./rules/run.js";

function Place({ run }: { run: Run }) {
  const { place } = run;
  switch (place.at) {
    case "shelf": return <Shelf run={run} place={place} />;
    case "spoils": return <Spoils run={run} place={place} />;
    case "fire": return <Fire run={run} place={place} />;
    case "trader": return <Trader run={run} place={place} />;
    case "find": return <Find run={run} place={place} />;
    default: return null;
  }
}
export default function PlacesView({ run }: { run: Run }) {
  return <><style dangerouslySetInnerHTML={{ __html: css + spread }} /><Place run={run} /></>;
}
