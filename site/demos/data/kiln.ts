import { bell, seeded } from "./random.js";

export const KILN = Date.UTC(2026, 11, 24, 9, 30);
/** Three thermometers in a drying kiln, a reading a second: the air, the wet one, and the middle of a board, which knows nothing of hurry. */
export function kiln() {
  const noise = bell(seeded(77));
  let [air, wet, board] = [61.5, 54, 47.2];
  let second = 0;
  let fan = 0;
  return () => {
    second += 1;
    // The burner goes on and off, and every four minutes the fans turn round.
    const burning = Math.sin(second / 21) > -0.2 ? 1 : 0;
    fan += ((second % 240 < 14 ? -2.6 : 0) - fan) / 6;
    air += (63.4 + burning * 1.8 - air) / 28 + noise() * 0.09;
    wet += (55.2 + burning * 0.7 - wet) / 40 + noise() * 0.05;
    board += (62 - board) / 5200 + noise() * 0.006;
    return [air + fan, wet + fan * 0.4, board].map((value) => Math.round(value * 100) / 100);
  };
}
