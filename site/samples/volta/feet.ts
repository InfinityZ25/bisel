/* Two feet: on the drawn pedals, or on the arrow keys. Whoever draws a pedal hears how far down it is, wherever the pressing is done. */
import { useEffect } from "react";

import { world } from "./world.js";

export type Foot = "go" | "brake";
const down: Record<Foot, number> = { go: 0, brake: 0 };
const watchers = new Set<(foot: Foot, much: number) => void>();

export function press(foot: Foot, much: number) {
  if (down[foot] === much) return;
  down[foot] = much;
  if (foot === "go") world.press(much);
  else world.brake(much);
  watchers.forEach((watcher) => watcher(foot, much));
}
export const lift = () => (["go", "brake"] as const).forEach((foot) => press(foot, 0));
export const onFeet = (watcher: (foot: Foot, much: number) => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};

/** What goes up and down by itself keeps those two keys. Everywhere else they're the feet: whoever has just pressed something wants to drive on. */
const own = "input, select, textarea, [contenteditable], [role=slider], [role=listbox], [role=menu], dialog";
/** And these have a left and a right of their own. */
const sideways = `${own}, [role=radiogroup], [role=toolbar], [data-arrows], nav`;
const feet: Record<string, Foot> = { ArrowUp: "go", ArrowDown: "brake" };
/** Up goes, down brakes, and the other two change lanes. */
export function useKeys() {
  useEffect(() => {
    const onDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const within = (which: string) => Boolean((event.target as Element).closest?.(which));
      if (event.key === "Escape" && world.napping) world.wakeUp();
      if (event.key in feet) {
        if (within(own)) return;
        // Before a row of buttons takes it for a step along the row.
        event.preventDefault();
        event.stopPropagation();
        // Kept down, it goes further down. Shift is the floor.
        press(feet[event.key], event.shiftKey || event.repeat ? 1 : 0.7);
      } else if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !event.repeat && !within(sideways)) {
        event.preventDefault();
        world.lane(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    const onUp = (event: KeyboardEvent) => void (event.key in feet && press(feet[event.key], 0));
    addEventListener("keydown", onDown, true);
    addEventListener("keyup", onUp, true);
    // Looking elsewhere is taking the foot off.
    addEventListener("blur", lift);
    document.addEventListener("visibilitychange", lift);
    return () => {
      lift();
      removeEventListener("keydown", onDown, true);
      removeEventListener("keyup", onUp, true);
      removeEventListener("blur", lift);
      document.removeEventListener("visibilitychange", lift);
    };
  }, []);
}
