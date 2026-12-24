/* For whoever's at a desk: the plates by number, a rep, the big press, and back. One press of a key is one thing done, however long it's held. */
import { useEffect, useRef } from "react";

import { toLoad } from "./act.js";
import { doing, getState } from "./store.js";

type Keys = {
  /** Something else has the screen. */
  off: boolean;
  plates: readonly number[];
  reps: number;
  asked: number;
  /** What the big one does now, if it's anything to do with a set. */
  press: (() => void) | null;
  /** It's still down from the last time. */
  down: () => boolean;
  back: () => void;
};
export function useKeys(keys: Keys) {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { off, plates, reps, asked, press, down, back } = latest.current;
      const target = event.target as Element;
      if (off || event.defaultPrevented || event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
      if (target.closest("input:not([type=range]), textarea, select, dialog, [role=menu], [popover]") || document.querySelector("dialog[open]")) return;
      const kg = plates.toSorted((a, b) => b - a)[Number(event.key) - 1];
      if (kg) doing({ type: "put", kg });
      else if (event.key === "Backspace") doing({ type: "take" });
      else if (event.key === "l") doing({ type: "load", stack: toLoad(getState(), asked).stack });
      else if (event.key === "r" && press) doing({ type: "reps", reps: getState().reps === null ? 1 : reps + 1 });
      else if (event.key === "d" && press) down() || press();
      else if (event.key === "u") back();
      else return;
      event.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}
