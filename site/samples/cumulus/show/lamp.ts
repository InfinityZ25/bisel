/*
 * The lamp over the desk. It comes on by itself when it gets dark and goes out
 * when it's light, in one swell, and whoever pulls its cord has the last word
 * until they pull it again. Without it, eyes get used to the dark, and there
 * turns out to be more out there than there was.
 */
import { between, max } from "../model/maths.js";
import { onShow, redraw, show, writeAll } from "./clock.js";
import { run, type Mover } from "./loop.js";
import { recall, remember } from "./memory.js";

/** Seconds from nothing to all of it, and for eyes to get used to the dark, and to forget it. */
const [SWELL, USED, FORGET] = [0.6, 2.6, 0.5];
const isDark = () => show.inside.dark > 0.42;
let lit = false;
const wants = () => {
  const { lamp } = recall();
  return lamp === "on" || (lamp === null && isDark());
};
/** For what's written about it. */
export const isLit = () => lit;

/** How far its swell has got, in a straight line. What's seen of it starts and ends softly. */
let along = 0;
const soft = (share: number) => share * share * (3 - 2 * share);
const swell: Mover = (seconds) => {
  along = between(along + (lit ? seconds : -seconds) / SWELL, 0, 1);
  show.lamp = soft(along);
  // Only a room that's dark gets eyes used to it.
  const used = show.lamp < 0.05 ? show.inside.dark ** 2 : 0;
  show.eyes = used > show.eyes ? Math.min(used, show.eyes + seconds / USED) : max(used, show.eyes - seconds / FORGET);
  const rests = along === Number(lit) && show.eyes === used;
  redraw(rests);
  return !rests;
};
/** Looks whether it's dark, and what they want. */
export function mindLamp() {
  const [was, now] = [lit, wants()];
  lit = now;
  // Its switch says so at once, and not when it's done swelling.
  if (was !== now) writeAll();
  if (was !== now || (!now && Math.abs(show.eyes - show.inside.dark ** 2) > 0.02)) run(swell);
}
/** From the first picture on it's as it would have been, with nothing to see of it coming on. */
export function startLamp(): () => void {
  lit = wants();
  along = show.lamp = Number(lit);
  show.eyes = lit ? 0 : show.inside.dark ** 2;
  // Whatever the light falls on is there already, as it was drawn before anyone knew the time.
  redraw(true);
  return onShow(mindLamp);
}
/** Somebody pulls the cord. Pulled twice, it's as it was. */
export function pullLamp() {
  remember({ lamp: isDark() === lit ? (lit ? "out" : "on") : null });
  mindLamp();
}
