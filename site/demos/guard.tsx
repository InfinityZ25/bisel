import { GuardedSwitch, Readout, sound } from "@bisel/react";
import { useEffect, useState } from "react";

/** Two presses, and never by accident. The first lifts the cover, or you do it by hand; the second throws the switch. */
export function Basic() {
  const [armed, setArmed] = useState(false);
  const [left, setLeft] = useState(10);
  useEffect(() => {
    if (!armed) return setLeft(10);
    const timer = setInterval(() => setLeft((each) => Math.max(0, each - 1)), 1000);
    return () => clearInterval(timer);
  }, [armed]);
  return (
    <div className="flex flex-wrap -mt-5 items-end justify-center gap-x-12 gap-y-8">
      <GuardedSwitch room label="Launch" checked={armed} onCheckedChange={setArmed} onLift={() => sound("release", { kit: "metal" })} onShut={() => sound("press", { kit: "metal" })} />
      <Readout look="led" tone={armed ? "bad" : "accent"} size={72} places={2} className="sm:mb-10">{left}</Readout>
    </div>
  );
}

/** Glass shows how the switch stands. Painted metal hides it, so its lamp says so. */
export function Covers() {
  return (
    <div className="flex flex-wrap items-start justify-center -mt-5 gap-x-8 gap-y-3">
      <GuardedSwitch room label="Pump" tone="accent" defaultChecked />
      <GuardedSwitch room label="Vent" tone="good" />
      <GuardedSwitch room label="Cut the power" cover="striped" defaultChecked />
      <GuardedSwitch room label="Out of use" cover="striped" tone="warn" disabled />
    </div>
  );
}
