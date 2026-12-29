/* What the gestures here share. */
export { holdCursor as hold, keyboardInitiated as byKeys, still, swallowClick } from "@bisel/react";

export const mix = (from: number, to: number, at: number) => from + (to - from) * at;
