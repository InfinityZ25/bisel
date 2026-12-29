/* The three machines and the stand they're shown on. It comes after the page, which can be read without it. */
import { sound } from "@bisel/react";

import { makeBall, type BallKnobs, type Path } from "./ball/machine.js";
import { makeGear, type GearKnobs } from "./gear/machine.js";
import type { Machine, Name, Part } from "./machine.js";
import { makeStand, type Free } from "./stand.js";
import { makeWatch, type WatchKnobs } from "./watch/machine.js";

export type Knobs = { watch: WatchKnobs; gear: GearKnobs; ball: BallKnobs };
export type Bench = ReturnType<typeof makeBench>;

export type Calls = {
  onRead: (figures: Readonly<Record<string, string>>) => void;
  onHeld: (held: boolean) => void;
  onMotor: (on: boolean) => void;
  onPath: (path: Path) => void;
};
export function makeBench(canvas: HTMLCanvasElement, calls: Calls) {
  const stand = makeStand(canvas, { onRead: (machine) => calls.onRead(machine.read()) });
  const makes = {
    watch: () => {
      let beat = 0;
      return makeWatch({ onTick: () => sound("tick", { kit: "metal", volume: 0.5, pitch: beat++ % 2 ? 3 : 0, from: canvas }), onHeld: calls.onHeld });
    },
    gear: () => makeGear({ onNotch: () => sound("detent", { kit: "metal", volume: 0.5, from: canvas }), onHand: () => calls.onMotor(false) }),
    ball: () => makeBall({ onPath: calls.onPath, onBump: (speed) => sound("tap", { kit: "metal", volume: Math.min(1, speed / 220), from: canvas }) }),
  };
  /** Each is built when it's first asked for, and kept. */
  const built: { [Which in Name]?: ReturnType<(typeof makes)[Which]> } = {};
  const get = <Which extends Name>(name: Which) => (built[name] ??= makes[name]() as never) as ReturnType<(typeof makes)[Which]>;
  let now: Name = "watch";

  return {
    draws: stand.draws,
    show(name: Name) {
      now = name;
      stand.show(get(name) as Machine);
    },
    set<Which extends Name>(name: Which, knobs: Partial<Knobs[Which]>) {
      (get(name) as { set: (knobs: Partial<Knobs[Which]>) => void }).set(knobs);
      stand.wake();
    },
    knock() {
      get("ball").knock();
      stand.wake();
    },
    look: (part: Part | null) => stand.look(part),
    turn: stand.turn,
    fit: (width: number, height: number, free: Free) => stand.fit(width, height, free),
    key(key: string, far: boolean) {
      const machine = get(now) as Machine;
      if (!machine.key(key, far, stand.around)) return null;
      stand.wake();
      return machine.say(stand.around);
    },
    say: () => (get(now) as Machine).say(stand.around),
    /** For the tests, and whoever's curious. */
    stop: stand.stop,
  };
}
