import { GuardedSwitch } from "@bisel/react";

import type { Day } from "./day.js";
import { clack, creak } from "./effects.js";
import { LaunchKey, locked } from "./launch.js";
import type { Room } from "./parts.js";
import type { Run } from "./run.js";

const hinges = { onLift: creak, onShut: clack };

/** How wide each plate is, and the button between them, in pixels. */
const sizes: Record<Room, { guard: number; launch: number; flight: number }> = {
  desk: { guard: 104, launch: 144, flight: 92 },
  phone: { guard: 82, launch: 108, flight: 104 },
  small: { guard: 78, launch: 86, flight: 88 },
  lying: { guard: 66, launch: 82, flight: 80 },
};

/** The two switches it can't leave without, and the big one under its own glass. */
export function CountKeys({ run, day, cleared, room }: { run: Run; day: Day; cleared: boolean; room: Room }) {
  const off = day.phase !== "count";
  const { guard, launch } = sizes[room];
  return (
    <div className="apogee-keys">
      <GuardedSwitch label="Pressure" tone="warn" size={guard} checked={day.ground.pressing} disabled={off} {...hinges} onCheckedChange={(on) => run.order({ do: "pressure", on })} />
      <GuardedSwitch label="Own power" tone="warn" size={guard} checked={day.ground.internal} disabled={off || day.ground.swapping > 0} {...hinges} onCheckedChange={(on) => run.order({ do: "power", on })} />
      <LaunchKey run={run} why={locked(day, cleared)} gone={day.phase === "final"} size={launch} />
    </div>
  );
}

/** In the air there's little left to press: letting go of the first stage, and ending it. */
export function FlightKeys({ run, day, room }: { run: Run; day: Day; room: Room }) {
  const { phase } = day;
  const parted = day.since.parted !== null;
  const { flight } = sizes[room];
  return (
    <div className="apogee-keys">
      <GuardedSwitch label="Part them" tone="warn" size={flight} checked={parted} disabled={phase !== "parting" || parted} {...hinges} onCheckedChange={(on) => on && run.order({ do: "part" })} />
      <GuardedSwitch label="End it" cover="striped" size={flight} checked={phase === "lost" && day.cause === "ended"} disabled={!["burn", "parting", "climb", "falling"].includes(phase)} {...hinges} onCheckedChange={(on) => on && run.order({ do: "end" })} />
    </div>
  );
}
