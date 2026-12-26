/*
 * What everybody drives with, made into the same three things: how far the
 * wheels are turned, how hard it goes, and how hard it stops. It goes by itself
 * until somebody shows that they'd rather do that too.
 */
import type { Feet } from "./feet.js";

const keys: Record<string, "left" | "right" | "go" | "brake" | "push"> = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "go", KeyW: "go", ArrowDown: "brake", KeyS: "brake", Space: "push", ShiftLeft: "push", ShiftRight: "push" };
/** Nearer to its middle than this a stick is only being held. */
const LOOSE = 0.12;

export type Hands = ReturnType<typeof makeHands>;
export function makeHands() {
  const down = new Set<string>();
  /** The same for a finger, each by what it's on. */
  const held = new Map<number, "brake" | "push">();
  let groove: number | null = null;
  let itself = true;
  const pad = () => {
    let [steer, go, brake, push] = [0, 0, 0, false];
    for (const each of navigator.getGamepads?.() ?? []) {
      if (!each?.connected) continue;
      const { axes, buttons } = each;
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
