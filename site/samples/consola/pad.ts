/* A real gamepad, through the browser's own door. Nothing is asked of it until there is one. */
import { getFeel } from "bisel";
import { useSyncExternalStore } from "react";

import { leaning, type Way } from "./way.js";

/** By where they are, whatever is printed on them: `a` is the lowest of the four, `b` the one on the right. */
export type PadButton = "a" | "b" | "x" | "y" | "l" | "r" | "menu";
export type Pads = { /** Its two motors: the heavy one and the light one, each from 0 to 1, for so many milliseconds. Of all of them, or only the one with this number. */ rumble: (heavy: number, light: number, milliseconds: number, index?: number) => void };

/** What's printed on it: letters, shapes, or the same letters in each other's places. */
export type Marks = "letters" | "shapes" | "swapped";
export const marksOf = (id = ""): Marks => (/\b0?54c\b|dualsense|dualshock|playstation/i.test(id) ? "shapes" : /\b0?57e\b|nintendo|joy-con|switch pro/i.test(id) ? "swapped" : "letters");

type Laid = { axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] };
/** Where each of the first twelve is, on one with shapes that the browser hands over as it came. */
const ASIS = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Up, down, left and right of the cross, each by the eighths of a turn it can be at. */
const EIGHTHS = [[7, 0, 1], [3, 4, 5], [5, 6, 7], [1, 2, 3]];
/**
 * A pad with everything where a page expects it. Browsers do that themselves for
 * all they know. One that doesn't know this one gives its buttons in the order
 * they're soldered in, so a press on the lowest would be one on the right.
 */
export function laid(pad: Gamepad): Laid {
  const { axes, buttons } = pad;
  if (pad.mapping !== "" || marksOf(pad.id) !== "shapes" || buttons.length < 13) return pad;
  const press = (pressed: boolean, value = Number(pressed)) => ({ pressed, value });
  // Until it's touched for the first time a trigger says it's halfway. Its button knows better.
  const trigger = (index: number, axis: number) => (buttons[index].pressed ? press(true, Math.max(0.35, ((axes[axis] ?? 1) + 1) / 2)) : press(false));
  // The cross is either four more buttons or a tenth axis, that points somewhere from -1 to 1 and past it when it's let go.
  const eighth = Math.round((((axes[9] ?? 9) + 1) * 7) / 2);
  const cross = EIGHTHS.map((at, way) => press(axes.length > 9 ? at.includes(eighth) : buttons.length > 17 && buttons[buttons.length - 4 + way].pressed));
  return {
    axes: [axes[0], axes[1], axes[2], axes[5] ?? 0],
    buttons: [...ASIS.map((from) => (from === 6 ? trigger(6, 3) : from === 7 ? trigger(7, 4) : buttons[from])), ...cross, buttons[12]],
  };
}
/** Every one there is. */
export const padsNow = (): Gamepad[] => navigator.getGamepads?.().filter((pad): pad is Gamepad => Boolean(pad?.connected)) ?? [];

/** Which there are, by number, and what's printed on each. A browser only tells of one once it has been touched. */
export type PadThere = { index: number; marks: Marks; /** It can be made to shake. */ shakes: boolean };
const nobody: PadThere[] = [];
let [there, told, last] = [nobody, "", 0];
const listeners = new Set<() => void>();
const read = () => {
  const next = padsNow().map(({ index, id, vibrationActuator }) => ({ index, marks: marksOf(id), shakes: Boolean(vibrationActuator?.playEffect) }));
  const said = `${last} ${next.map(({ index, marks }) => `${index}${marks}`).join()}`;
  if (said !== told) [there, told] = [next, said];
  return there;
};
const say = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  for (const type of ["gamepadconnected", "gamepaddisconnected"]) addEventListener(type, listener);
  return () => {
    listeners.delete(listener);
    for (const type of ["gamepadconnected", "gamepaddisconnected"]) removeEventListener(type, listener);
  };
};
export const usePads = () => useSyncExternalStore(subscribe, read, () => nobody);
/** What's printed on the one that was used last: that's the one somebody has in their hands. */
export const useMarks = (): Marks => {
  const pads = usePads();
  return (pads.find(({ index }) => index === last) ?? pads[0])?.marks ?? "letters";
};

/** Its number. */
export const lastPad = () => (there.find(({ index }) => index === last) ?? there[0])?.index;

const buttons: Record<number, PadButton> = { 0: "a", 1: "b", 2: "x", 3: "y", 4: "l", 5: "r", 9: "menu" };
const cross: [number, Way][] = [[14, "left"], [15, "right"], [12, "up"], [13, "down"]];

export function startPads({ onWay, onButton, onLean }: { onWay: (way: Way | null, moment: number) => void; onButton: (name: PadButton, down: boolean, moment: number, index: number) => void; onLean: (x: number, y: number) => void }, signal: AbortSignal): Pads {
  let [frame, way, leant] = [0, null as Way | null, false];
  const held = new Set<string>();
  const look = () => {
    const pads = padsNow();
    frame = pads.length && !document.hidden && !signal.aborted ? requestAnimationFrame(look) : 0;
    let next: Way | null = null;
    let [x, y] = [0, 0];
    // A pad says when it last had news. It's looked at once a picture, and what's pressed between two of them was pressed before now.
    const now = performance.now();
    const told = Math.max(0, ...pads.map(({ timestamp = 0 }) => (timestamp <= now ? timestamp : 0)));
    const moment = now - told < 40 ? told : now;
    for (const pad of pads) {
      const { axes, buttons: all } = laid(pad);
      const [ax = 0, ay = 0, bx = 0, by = 0] = axes;
      next ??= cross.find(([index]) => all[index]?.pressed)?.[1] ?? leaning(ax, ay, way);
      if (Math.hypot(bx, by) > 0.16) [x, y] = [bx, by];
      for (const [index, name] of Object.entries(buttons)) {
        const [id, down] = [`${pad.index}${name}`, Boolean(all[Number(index)]?.pressed)];
        if (down === held.has(id)) continue;
        held[down ? "add" : "delete"](id);
        if (last !== pad.index) {
          last = pad.index;
          say();
        }
        onButton(name, down, moment, pad.index);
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
  if (padsNow().length) wake();
  return {
    rumble(heavy, light, milliseconds, index) {
      const much = getFeel().touch;
      if (!much) return;
      for (const pad of padsNow()) if (index === undefined || pad.index === index) pad.vibrationActuator?.playEffect?.("dual-rumble", { duration: milliseconds, strongMagnitude: heavy * much, weakMagnitude: light * much }).catch(() => {});
    },
  };
}
