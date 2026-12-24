import { feelOf } from "./feel.js";

export type TouchName = "tick" | "tap" | "press" | "thud" | "good" | "bad" | "warn";
/** Milliseconds on, off, on. A motor takes ten to get going, so what's under that is only just felt. */
const patterns: Record<TouchName, number[]> = { tick: [7], tap: [12], press: [18], thud: [42], good: [12, 70, 24], bad: [26, 44, 26, 44, 40], warn: [30, 90, 30] };

let latest = 0;
/** An iPhone has no call for this. But a switch of its own ticks as it's switched, seen or not. */
function tickSwitch() {
  const label = document.createElement("label");
  label.ariaHidden = "true";
  label.style.display = "none";
  label.innerHTML = '<input type="checkbox" switch>';
  document.head.append(label);
  label.click();
  label.remove();
}

/** Whether what's in the hand can be felt at all. */
export const canTouch = () => typeof navigator !== "undefined" && matchMedia("(pointer: coarse)").matches && ("vibrate" in navigator || "switch" in HTMLInputElement.prototype);

/** What the hand feels, on a phone that can. Where it can't, nothing happens, so it's never the only answer. Yours is milliseconds on, off, on. */
export function touch(name: TouchName | number[]) {
  const much = feelOf("touch");
  const now = performance.now();
  // A motor that's asked every frame never stops, and says nothing.
  if (!much || now - latest < 24 || navigator.userActivation?.hasBeenActive === false) return;
  latest = now;
  const pattern = (typeof name === "string" ? patterns[name] : name).map((time, index) => (index % 2 ? time : Math.max(4, Math.round(time * (0.35 + 0.65 * much)))));
  if ("vibrate" in navigator) navigator.vibrate(pattern);
  else if ("switch" in HTMLInputElement.prototype && canTouch()) {
    let at = 0;
    pattern.forEach((time, index) => {
      if (index % 2 === 0) setTimeout(tickSwitch, at);
      at += time;
    });
  }
}
