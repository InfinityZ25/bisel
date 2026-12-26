/*
 * What everybody drives with, made into the same three things: how far the
 * wheels are turned, how hard it goes, and how hard it stops. It goes by itself
 * until somebody shows that they'd rather do that too.
 */
import { laid, padsNow } from "../../../parts/pad/pad.js";
import type { Feet } from "./feet.js";
import type { Device } from "./seats.js";

type Does = "left" | "right" | "go" | "brake" | "push";
/** The two halves of a keyboard. Whoever has all of it has both, and Space is under either thumb. */
const arrows: Record<string, Does> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "go", ArrowDown: "brake", ShiftRight: "push", Enter: "push", Slash: "push" };
const letters: Record<string, Does> = { KeyA: "left", KeyD: "right", KeyW: "go", KeyS: "brake", ShiftLeft: "push", Space: "push" };
const all: Record<string, Does> = { ...letters, ArrowLeft: "left", ArrowRight: "right", ArrowUp: "go", ArrowDown: "brake", ShiftRight: "push" };
const keysOf = (only?: Device): Record<string, Does> => (only === undefined ? all : only === "arrows" ? arrows : only === "letters" ? letters : {});
/** Nearer to its middle than this a stick is only being held. */
const LOOSE = 0.12;

export type Hands = ReturnType<typeof makeHands>;
/** All there is to drive with, or only what one of several has. */
export function makeHands(only?: Device) {
  const keys = keysOf(only);
  const down = new Set<string>();
  /** The same for a finger, each by what it's on. */
  const held = new Map<number, "brake" | "push">();
  let groove: number | null = null;
  let itself = true;
  const pad = () => {
    let [steer, go, brake, push] = [0, 0, 0, false];
    if (typeof only === "string") return { steer, go, brake, push };
    for (const each of padsNow()) {
      if (only !== undefined && each.index !== only) continue;
      const { axes, buttons } = laid(each);
      const [x = 0] = axes;
      // Finer near the middle, and all of it at the end.
      const far = Math.max(0, Math.abs(x) - LOOSE) / (1 - LOOSE);
      const cross = Number(Boolean(buttons[15]?.pressed)) - Number(Boolean(buttons[14]?.pressed));
      steer = cross || Math.sign(x) * far ** 1.5 || steer;
      go = Math.max(go, buttons[7]?.value ?? 0);
      brake = Math.max(brake, buttons[6]?.value ?? 0, Number(Boolean(buttons[2]?.pressed)));
      push ||= Boolean(buttons[0]?.pressed || buttons[5]?.pressed);
    }
    return { steer, go, brake, push };
  };
  const pressed = (what: string) => [...down].some((code) => keys[code] === what);
  return {
    /** Says whether it was one of its own. */
    key(code: string, on: boolean) {
      if (!keys[code]) return false;
      down[on ? "add" : "delete"](code);
      if (on && keys[code] === "go") itself = false;
      return true;
    },
    hold(pointer: number, what: "brake" | "push" | null) {
      if (what) held.set(pointer, what);
      else held.delete(pointer);
    },
    /** Where the lever is, from -1 to 1, or null when nobody has it. */
    lean(to: number | null) {
      groove = to;
      if (to !== null) itself = true;
    },
    letGo() {
      down.clear();
      held.clear();
      groove = null;
    },
    read(): Feet {
      const own = pad();
      if (own.go > 0.05) itself = false;
      const fingers = [...held.values()];
      const brake = Math.max(own.brake, Number(pressed("brake") || fingers.includes("brake")));
      return {
        steer: groove ?? (Number(pressed("right")) - Number(pressed("left")) || own.steer),
        go: brake > 0.3 ? 0 : itself ? 1 : Math.max(own.go, Number(pressed("go"))),
        brake,
        push: own.push || pressed("push") || fingers.includes("push"),
      };
    },
  };
}
