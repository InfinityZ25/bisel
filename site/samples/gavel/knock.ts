/* What a knock on the table sets off. It comes with the first one, because the page around it can be read without. */
import { land, sound } from "@bisel/react";

export function knock(at: DOMRect) {
  land({ x: at.x + at.width * 0.24, y: at.y + at.height * 0.6 }, 0.35);
  sound("thud", { pitch: 9, volume: 0.6, from: -0.1 });
}
