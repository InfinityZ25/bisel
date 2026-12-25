/* A real gamepad, through the browser's own door. Nothing is asked of it until there is one. */
import { getFeel } from "bisel";

import { leaning, type Way } from "./way.js";

export type PadButton = "a" | "b" | "x" | "y" | "l" | "r" | "menu";
export type Pads = { /** Its two motors: the heavy one and the light one, each from 0 to 1, for so many milliseconds. */ rumble: (heavy: number, light: number, milliseconds: number) => void };

const buttons: Record<number, PadButton> = { 0: "a", 1: "b", 2: "x", 3: "y", 4: "l", 5: "r", 9: "menu" };
const cross: [number, Way][] = [[14, "left"], [15, "right"], [12, "up"], [13, "down"]];

export function startPads({ onWay, onButton, onLean }: { onWay: (way: Way | null, moment: number) => void; onButton: (name: PadButton, down: boolean, moment: number) => void; onLean: (x: number, y: number) => void }, signal: AbortSignal): Pads {
  let [frame, way, leant] = [0, null as Way | null, false];
  const held = new Set<string>();
  const connected = () => navigator.getGamepads?.().filter((pad): pad is Gamepad => Boolean(pad?.connected)) ?? [];
  const look = () => {
    const pads = connected();
    frame = pads.length && !document.hidden && !signal.aborted ? requestAnimationFrame(look) : 0;
    let next: Way | null = null;
    let [x, y] = [0, 0];
    // A pad says when it last had news. It's looked at once a picture, and what's pressed between two of them was pressed before now.
    const now = performance.now();
    const told = Math.max(0, ...pads.map(({ timestamp = 0 }) => (timestamp <= now ? timestamp : 0)));
    const moment = now - told < 40 ? told : now;
    for (const pad of pads) {
      const [ax = 0, ay = 0, bx = 0, by = 0] = pad.axes;
      next ??= cross.find(([index]) => pad.buttons[index]?.pressed)?.[1] ?? leaning(ax, ay, way);
      if (Math.hypot(bx, by) > 0.16) [x, y] = [bx, by];
      for (const [index, name] of Object.entries(buttons)) {
        const [id, down] = [`${pad.index}${name}`, Boolean(pad.buttons[Number(index)]?.pressed)];
        if (down === held.has(id)) continue;
        held[down ? "add" : "delete"](id);
        onButton(name, down, moment);
      }
    }
    if (next !== way) onWay((way = next), moment);
    if (x || y || leant) onLean(x, y);
    leant = Boolean(x || y);
  };
  const wake = () => {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(look);
  };
  addEventListener("gamepadconnected", wake, { signal });
  document.addEventListener("visibilitychange", wake, { signal });
  // One that was there before the page only shows itself once it's touched, but one that has been touched is there already.
  if (connected().length) wake();
  return {
    rumble(heavy, light, milliseconds) {
      const much = getFeel().touch;
      if (!much) return;
      for (const pad of connected()) pad.vibrationActuator?.playEffect?.("dual-rumble", { duration: milliseconds, strongMagnitude: heavy * much, weakMagnitude: light * much }).catch(() => {});
    },
  };
}
