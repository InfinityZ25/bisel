/* What a press on the front page sets off. None of it is heard or seen until the dial is turned, so it only comes then. */
import { burst, getFeel, glowScreen, ripple, setFeel, shakeScreen, shine, sound, thump, touch } from "@bisel/react";

import { sky } from "../loudness.js";

const TOP = 11;

/** One notch of the dial. */
export function notch(level: number) {
  touch("tick");
  sound("tick", { pitch: level - 6 });
}

/** The more it's turned up, the more goes off with it. */
export function bang(element: HTMLElement | null, level: number, x: number, y: number) {
  sky.stir?.({ x, y, power: level / TOP });
  if (level >= 6) shine(element, { strength: Math.min(1, level / TOP) });
  if (level >= 7) ripple(element, { reach: 300 + 90 * (level - 6), strength: 0.5 + (level - 7) * 0.1 });
  if (level >= 8) burst(element, { count: 14 + (level - 8) * 14, power: 0.45 + (level - 8) * 0.15 });
  if (level >= 9) shakeScreen({ strength: 0.3 + (level - 9) * 0.3 });
  if (level >= 10) sound(level === TOP ? "boom" : "thud");
  if (level === TOP) glowScreen({ strength: 0.8 });
  if (level >= 2) thump(element, { strength: level / 14 });
  if (level >= 3) touch(level > 8 ? "thud" : "tap");
}

/** Sound on, unless they have it on already. Gives back what puts it as it was. */
export function speakUp() {
  if (getFeel().sound > 0) return;
  setFeel({ sound: 0.6 }, { keep: false });
  return () => setFeel({ sound: 0 }, { keep: false });
}
