import { getFeel, glowScreen, hum, jolt, sound, touch, type Hum } from "bisel";

import { createRumble, type Rumble } from "../rumble.js";
import { createBreath, type Breath } from "./breath.js";
import type { Happened, Trip } from "./trip.js";

/* What it sounds like, and what the hand feels of it. Out there there's no air: only what comes up through your boots, and you. */

export function createAnswers(stage: HTMLElement) {
  let [rumble, breath, wind]: [Rumble | null, Breath | null, Hum | null] = [null, null, null];
  let hard = 0;

  const answer = (what: Happened, much: number, trip: Trip) => {
    const out = !trip.you.inside;
    /** The same thing, heard through a suit. */
    const dull = out ? { by: 0.4, down: -9 } : { by: 1, down: 0 };
    switch (what) {
      case "bump": return sound("tap", { volume: (0.12 + 0.3 * much) * dull.by, pitch: -9 });
      case "toy": return sound("pop", { volume: 0.18 + 0.3 * much, pitch: Math.round(4 - 9 * much) });
      case "ring": return sound("coin", { volume: 0.3 + 0.4 * much, pitch: -5 });
      case "water": return sound("drop", { volume: 0.5 });
      case "drink": return sound("pop", { volume: 0.35, pitch: 8 });
      case "spin": return out ? undefined : sound("whoosh", { volume: 0.3 });
      case "look": return sound("slide", { volume: 0.35 });
      case "door": sound("open", { volume: 0.7, pitch: -9 }); return touch("press");
      case "in": return sound("close", { volume: 0.6, pitch: -9 });
      case "sit": sound("press", { volume: 0.6, pitch: -4 }); return touch("press");
      case "stand": return sound("release", { volume: 0.5, pitch: -4 });
      case "pull": hard = 1; sound("thud", { volume: 0.35, pitch: -4 }); return touch("thud");
      case "power": sound("level", { volume: 0.6 }); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2200 });
      case "take": sound("notice", { volume: 0.5 }); return touch("press");
      case "stow": sound("good", { volume: 0.7 }); return touch("good");
      case "burning": touch("thud"); return void jolt(stage, 90, { strength: 0.35 * much });
      case "burnt": sound("off", { volume: 0.6 }); return void jolt(stage, 270, { strength: 0.3 });
      case "caught": return sound("warn", { volume: 0.45 });
      case "land": sound("thud", { volume: 0.45 + 0.5 * much }); touch("thud"); return void jolt(stage, 90, { strength: 0.3 + 0.7 * much });
      case "step": return sound("tap", { volume: out ? 0.07 : 0.14, pitch: -14 });
      case "jump": hard = Math.min(1, hard + 0.25); return sound("release", { volume: 0.2, pitch: -12 });
      case "fell": sound("tap", { volume: 0.12 + 0.2 * much, pitch: -14 }); return touch("tick");
      case "rock": sound("coin", { volume: 0.5 }); return touch("good");
      case "plant": sound("level", { volume: 0.8, delay: 500 }); touch("thud"); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2600 });
      case "wake": sound("sparkle", { volume: 0.7, delay: 450 }); return touch("good");
      case "climb": return sound("slide", { volume: 0.3, pitch: -6 });
      case "part": sound("thud", { volume: 0.9 }); touch("thud"); return void jolt(stage, 90, { strength: 0.8 });
      case "chute": sound("whoosh", { volume: 0.9 }); touch("thud"); return void setTimeout(jolt, 500, stage, 270, { strength: 0.7 });
      case "splash": sound("drop", { volume: 1, pitch: -8 }); sound("whoosh", { volume: 0.7, pitch: -5 }); touch("thud"); return void jolt(stage, 90, { strength: 0.9 });
      case "chapter": return trip.chapter === "sea" ? sound("level", { delay: 1800 }) : undefined;
    }
  };
  return {
    follow(trip: Trip, seconds: number) {
      for (const { what, hard: much } of trip.news) answer(what, much, trip);
      const loud = getFeel().sound > 0;
      const { engine, hot } = trip.ship;
      const push = Math.max(engine * 0.8, hot);
      if (loud && push > 0.02 && !rumble) rumble = createRumble();
      rumble?.set(push, hot > engine ? 0.55 : 0.3, 0.35);
      if (rumble && push < 0.01) (rumble.stop(), (rumble = null));
      hard = Math.max(0, Math.min(1, hard - seconds * 0.12));
      const outside = !trip.you.inside;
      if (loud && outside && !breath) breath = createBreath();
      breath?.set(outside ? 1 : 0, hard, seconds);
      if (breath && !outside) (breath.stop(), (breath = null));
      const falling = trip.chapter === "fall" && trip.high < 11 && trip.high > 0.05;
      if (loud && falling && !wind) wind = hum("wind");
      wind?.set(trip.chute > 0.5 ? 0.15 : 0.7);
      if (wind && !falling) (wind.stop(), (wind = null));
    },
    /** Nobody's there to hear it. */
    hush() {
      rumble?.stop();
      breath?.stop();
      wind?.stop();
      [rumble, breath, wind] = [null, null, null];
    },
  };
}
