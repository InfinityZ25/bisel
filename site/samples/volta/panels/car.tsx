/* The car as it stands. Walk round it, press what you want open, and lock it when you've done. */
import { Button, ToggleButton } from "@bisel/react";
import { Lightbulb, LightbulbOff, Lock, LockOpen } from "lucide-react";

import { BodyView } from "../body.js";
import { lock, shutAll } from "../doing.js";
import { setCar, useCar } from "../garage.js";
import { openStill } from "../model/car.js";
import { useReadings } from "../world.js";
import { PanelHead } from "./head.js";

export default function CarPanel() {
  const { open, locked, lamps } = useCar();
  const { moving } = useReadings();
  return (
    <div className="volta-stack">
      <PanelHead title="Car" end={open.length > 0 && <Button size="lg" onClick={shutAll}>Shut {open.length > 1 ? "them all" : "it"}</Button>}>{openStill(open) ?? (moving ? "All shut, and it stays so while you’re moving" : locked ? "Shut and locked" : "All shut. Press a door")}</PanelHead>
      <BodyView className="volta-right flex-1" />
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" variant={locked ? "primary" : "secondary"} aria-pressed={locked} icon={locked ? <Lock aria-hidden /> : <LockOpen aria-hidden />} onClick={() => lock(!locked)}>{locked ? "Locked" : "Lock"}</Button>
        <ToggleButton size="lg" pressed={lamps} onPressedChange={(lamps) => setCar({ lamps })} icon={lamps ? <Lightbulb aria-hidden /> : <LightbulbOff aria-hidden />}>Lamps</ToggleButton>
      </div>
    </div>
  );
}
