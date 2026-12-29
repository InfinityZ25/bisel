/* What the gestures here share. */
export { holdCursor, still } from "@bisel/react";

let last: "hand" | "key" = "hand";
/** Whether what has the focus was reached with the keyboard: then Space is its own. */
let reached: "hand" | "key" = "hand";
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (event) => event.isTrusted && (last = "hand"), true);
  document.addEventListener("keydown", (event) => event.isTrusted && !["Shift", "Meta", "Control", "Alt"].includes(event.key) && (last = "key"), true);
  document.addEventListener("focusin", () => (reached = last), true);
}
export const reachedByKey = () => reached === "key";
