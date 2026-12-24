import { LEAST } from "./day.js";
import { LAST_STOP } from "./ground.js";
import type { Mission } from "./mission.js";
import type { Remedy } from "./stations.js";

/** A flight director who does everything right, and as soon as it can be done: for the tests, and to get to a moment of a flight to look at it. */
export function tend(mission: Mission) {
  const { day } = mission;
  if (day.phase === "burn") {
    // Off a little as the needle comes up to the red, and back as it falls. In steps of five, as a hand would.
    const to = Math.round(Math.min(1, Math.max(LEAST, 1 - (day.flow.strain - 0.8) * 3)) * 20) / 20;
    mission.order({ do: "throttle", to });
    return;
  }
  for (const { id, remedies } of mission.stations()) if (remedies && id !== "guidance") mission.order({ do: "mend", with: remedies[0].id });
  const { odd, out } = day.ground;
  if (odd && out === null) mission.order({ do: "mend", with: `out-${odd.which}` as Remedy });
  if (day.time > -60) mission.order({ do: "pressure", on: true });
  if (day.time > -40 && day.ground.battery > 90) mission.order({ do: "power", on: true });
  if (day.stuck) mission.order({ do: "part" });
  if (day.time < -LAST_STOP) return;
  if (!day.poll && mission.stations().every(({ says }) => says === "go")) mission.order({ do: "poll" });
  mission.order({ do: "commit" });
}
