/*
 * The one sheet over everything, for what lights up and what flies: in the top
 * layer, so that it's over a dialog too, in nobody's way, and gone when there's
 * nothing on it. And the one loop that moves what's there.
 */
let sheet: HTMLElement | null = null;

/** Lays something on it. Gives back what takes it off again. */
export function layAbove(node: HTMLElement): () => void {
  if (!sheet?.isConnected) {
    sheet ??= document.createElement("div");
    sheet.popover = "manual";
    sheet.ariaHidden = "true";
    sheet.dataset.above = "";
    sheet.style.cssText = "position:fixed;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0;border:0;padding:0;background:none;overflow:hidden;pointer-events:none;contain:strict";
    document.body.append(sheet);
  }
  const open = sheet.matches(":popover-open");
  sheet.append(node);
  // Something may have been opened since, and stands over it.
  if (open && document.querySelector(":modal, [popover]:popover-open:not([data-above], [data-bisel-hold])")) sheet.hidePopover();
  if (!sheet.matches(":popover-open")) sheet.showPopover();
  return () => {
    node.remove();
    if (!sheet?.childElementCount) sheet?.remove();
  };
}

/** Moves something on by so many seconds. False when there's nothing left to move. */
type Step = (seconds: number, now: number) => boolean;
const steps = new Set<Step>();
let frame = 0;
let last = 0;
function tick(now: number) {
  // Away for a while, it carries on from about where it was.
  const seconds = Math.min(0.4, Math.max(0, (now - last) / 1000));
  last = now;
  for (const step of steps) if (!step(seconds, now)) steps.delete(step);
  frame = steps.size ? requestAnimationFrame(tick) : 0;
}
/** Calls it on every frame until it says that it's done. One loop for all of them, and none when there are none. */
export function everyFrame(step: Step) {
  steps.add(step);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
