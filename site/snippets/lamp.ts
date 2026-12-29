import { underLamp } from "@bisel/react";

/** Turns a needle to the light. */
export const follow = (needle: HTMLElement) =>
  underLamp(needle, ({ x, y, near, width, height }) => {
    const turn = Math.atan2(y - height / 2, x - width / 2);
    needle.style.transform = near ? `rotate(${turn}rad)` : "";
  }, { reach: 600 });
