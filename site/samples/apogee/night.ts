/* By day the room gets dark as it climbs out of the air, as it would. It's lent, not chosen: nothing is remembered, and it's given back when it's over. */

import { getAppearance, lendAppearance } from "@bisel/react";

let lent = false;
let giveBack: (() => void) | null = null;

/** Changes it as slowly as dusk. The window goes on by itself meanwhile: only the room is a picture turning into another. */
function turn(change: () => unknown, how: "dusk" | "dawn") {
  if (!document.startViewTransition || document.hidden) return change();
  const html = document.documentElement;
  html.dataset.apogeeTurn = how;
  const done = () => delete html.dataset.apogeeTurn;
  document.startViewTransition(() => void change()).finished.then(done, done);
}

export const isDark = () => getAppearance() === "dark" || (getAppearance() === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

/** `atOnce` for whoever's gone through a door into it. While it turns nothing on the page can be pressed. */
export function nightfall(atOnce = false) {
  if (lent || isDark()) return;
  lent = true;
  if (atOnce) return void (giveBack = lendAppearance("dark"));
  // The picture takes a moment to be made, and they may have been called in meanwhile.
  turn(() => lent && (giveBack = lendAppearance("dark")), "dusk");
}

/** Day again, unless someone has chosen otherwise since. */
export function daybreak() {
  if (!lent) return;
  lent = false;
  const back = giveBack;
  giveBack = null;
  if (back && getAppearance() === "dark") turn(back, "dawn");
}
export const isLent = () => lent;
