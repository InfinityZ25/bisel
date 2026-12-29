/* What can be done to the car from the glass and from a pocket alike, with what follows from it. */
import { sound, touch } from "@bisel/react";

import { getCar, setCar } from "./garage.js";
import { openStill } from "./model/car.js";
import { tell } from "./tell.js";
import { say, world } from "./world.js";

let winking: ReturnType<typeof setTimeout>[] = [];
/** What they were before it began, which is what they go back to however often it's asked. */
let resting: boolean | null = null;
/** The lamps go on and off, twice, slower than anyone could call a flash. */
export function wink(times = 2) {
  const lamps = (resting ??= getCar().lamps);
  winking.forEach(clearTimeout);
  winking = Array.from({ length: times * 2 }, (_, index) => setTimeout(() => {
    setCar({ lamps: index % 2 === 0 ? !lamps : lamps });
    if (index === times * 2 - 1) resting = null;
  }, index * 420));
}
/** Gives back whether it did. */
export function lock(on: boolean): boolean {
  const { open } = getCar();
  if (on && world.drive.speed > 0) {
    say("It locks itself when you get out.");
    sound("bad", { volume: 0.6 });
    return false;
  }
  const still = on && openStill(open);
  if (still) {
    sound("bad");
    touch("bad");
    tell(`${still} It can’t lock like that.`, { tone: "warn", action: { label: "Shut and lock", onSelect: () => { setCar({ open: [] }); lock(true); } } });
    return false;
  }
  setCar({ locked: on });
  sound(on ? "thud" : "release");
  touch(on ? "thud" : "tap");
  wink(on ? 1 : 2);
  world.wake();
  return true;
}
export function shutAll() {
  const { open } = getCar();
  setCar({ open: [] });
  sound("thud");
  touch("thud");
  if (open.length > 1) tell("All shut", { action: { label: "Undo", onSelect: () => setCar({ open }) } });
}
