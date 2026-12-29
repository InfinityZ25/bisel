import { getFeel, glowScreen, hum, jolt, sound, touch, type Hum } from "@bisel/react";

import { shiver } from "../pads.js";
import { createRumble, type Rumble } from "../rumble.js";
import { createBreath, type Breath } from "./breath.js";
import type { Happened, Trip } from "./state.js";
import { pew, plop, quack } from "./zaps.js";

/* What it sounds like, and what the hand feels of it. Out there there's no air: only what comes up through your boots, and you. */

/** What a pad does of it in the hands: its heavy side, its light one, and for how long. With `much`, as hard as it was. */
const blows: Partial<Record<Happened, [heavy: number, light: number, milliseconds: number, much?: true]>> = {
  bump: [0.3, 0, 60, true], door: [0.4, 0, 90], pull: [0.8, 0.2, 160], power: [0, 0.6, 400], stow: [0, 0.4, 180], burnt: [0.4, 0, 120], land: [1, 0.5, 300, true], jump: [0, 0.2, 50], fell: [0.4, 0, 80, true],
  rock: [0, 0.4, 120], plant: [0.7, 0.2, 200], wake: [0, 0.4, 300], part: [1, 0.4, 260], chute: [0.9, 0.3, 320], splash: [1, 0.6, 420], crystal: [0, 0.35, 45], vent: [0.5, 0.5, 220], ride: [0.3, 0.2, 120], friend: [0, 0.5, 260],
  knock: [0.9, 0.3, 200, true], gate: [0.2, 0.7, 260], boost: [0.3, 0.3, 120], move: [0, 0.12, 18], make: [0, 0.6, 400],
  dash: [0.35, 0.5, 90], stomp: [0.9, 0.3, 180, true], duck: [0, 0.2, 40], ball: [0, 0.2, 40], throw: [0, 0.3, 50], quack: [0, 0.3, 40, true], box: [0.3, 0.6, 420], shoot: [0, 0.16, 26, true], swap: [0, 0.14, 20], hit: [0, 0.2, 26],
  pop: [0.45, 0.4, 90, true], hurt: [1, 0.5, 220], fetched: [0.2, 0.5, 400], heart: [0, 0.4, 90], charge: [0.2, 0.6, 280], raid: [0.3, 0, 120], big: [0.8, 0.2, 500], safe: [0.2, 0.6, 420],
};

export function createAnswers(stage: HTMLElement) {
  let [rumble, breath, wind]: [Rumble | null, Breath | null, Hum | null] = [null, null, null];
  let hard = 0;
  let shivered = 0;
  /** How many crystals there have been in a row, and how long ago the last was. Each is a note higher. */
  let [row, ago] = [0, 9];

  const answer = (what: Happened, much: number, trip: Trip) => {
    const out = !trip.you.inside;
    /** The same thing, heard through a suit. */
    const dull = out ? { by: 0.4, down: -9 } : { by: 1, down: 0 };
    const [heavy, light, milliseconds, by] = blows[what] ?? [0, 0, 0];
    const share = by ? 0.25 + 0.75 * much : 1;
    if (milliseconds) shiver(heavy * share, light * share, milliseconds);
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
      case "crystal": {
        row = ago < 0.9 ? Math.min(12, row + 1) : 0;
        ago = 0;
        sound("coin", { volume: 0.32, pitch: [-5, -3, -1, 0, 2, 4, 6, 7, 9, 11, 12, 14, 16][row] });
        return touch("tick");
      }
      case "vent": sound("whoosh", { volume: 0.6, pitch: -6 }); return touch("press");
      case "flap": return sound("whoosh", { volume: 0.16, pitch: -10 });
      case "ride": sound("on", { volume: 0.6, pitch: -5 }); return touch("press");
      case "leave": return sound("off", { volume: 0.4, pitch: -5 });
      case "wave": sound("pop", { volume: 0.5, pitch: 7, delay: 500 }); return sound("pop", { volume: 0.5, pitch: 11, delay: 680 });
      case "friend": sound("good", { volume: 0.7 }); return touch("good");
      case "knock": sound("thud", { volume: 0.4 + 0.4 * much }); touch("thud"); return void jolt(stage, 90, { strength: 0.3 + 0.4 * much });
      case "gate": sound("sparkle", { volume: 0.5 }); sound("whoosh", { volume: 0.6 }); return touch("good");
      case "boost": sound("whoosh", { volume: 0.4, pitch: -4 }); return touch("press");
      case "open": sound("open", { volume: 0.5 }); return touch("press");
      case "move": sound("detent", { volume: 0.6 }); return touch("tick");
      case "shut": return sound("close", { volume: 0.4 });
      case "make": sound("level", { volume: 0.7 }); touch("good"); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2200 });
      case "go": sound("go", { volume: 0.4, pitch: -5 }); return touch("press");
      case "dash": sound("whoosh", { volume: 0.5, pitch: 5 }); return touch("press");
      case "stomp": sound("thud", { volume: 0.6 + 0.3 * much }); touch("thud"); return void jolt(stage, 90, { strength: 0.3 + 0.3 * much });
      case "duck": return quack(0.3);
      case "ball": return sound("pop", { volume: 0.35, pitch: 3 });
      case "throw": return sound("whoosh", { volume: 0.35, pitch: 7 });
      case "quack": return quack(much);
      case "box": sound("open", { volume: 0.6, pitch: -4 }); sound("level", { volume: 0.8, delay: 300 }); touch("good"); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2200 });
      case "shoot": return pew(trip.arm, much);
      case "swap": sound("detent", { volume: 0.7, pitch: trip.arms.indexOf(trip.arm) * 2 }); return touch("tick");
      case "hit": return sound("tap", { volume: 0.2 + 0.2 * much, pitch: 9 });
      case "pop": {
        plop(much);
        if (much < 1) return touch("tick");
        sound("boom", { volume: 0.7 });
        touch("thud");
        return void jolt(stage, 90, { strength: 0.8 });
      }
      case "hurt": sound("thud", { volume: 0.8, pitch: 3 }); touch("thud"); return void jolt(stage, 270, { strength: 0.5 });
      case "fetched": return sound("whoosh", { volume: 0.7, pitch: -4 });
      case "heart": sound("good", { volume: 0.5 }); return touch("good");
      case "charge": sound("sparkle", { volume: 0.6 }); return touch("good");
      case "raid": return sound("notice", { volume: 0.5, pitch: -7 });
      case "big": sound("notice", { volume: 0.7, pitch: -12 }); return sound("thud", { volume: 0.7, pitch: -6, delay: 260 });
      case "beaten": return sound("good", { volume: 0.6, delay: 250 });
      case "safe": sound("level", { volume: 0.8, delay: 500 }); touch("good"); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2600 });
      case "siege": return sound("notice", { volume: 0.6, pitch: -4 });
      case "row": return sound("coin", { volume: 0.4, pitch: 12, delay: 60 });
      case "splat": return sound("pop", { volume: 0.4, pitch: -8 });
      case "chapter": return trip.chapter === "sea" ? sound("level", { delay: 1800 }) : undefined;
    }
  };
  return {
    follow(trip: Trip, seconds: number) {
      for (const { what, hard: much } of trip.news) answer(what, much, trip);
      ago += seconds;
      const loud = getFeel().sound > 0;
      const { engine, hot } = trip.ship;
      const push = Math.max(engine * 0.8, hot);
      shivered += seconds;
      if (push > 0.05 && shivered > 0.1) (shivered = 0), shiver(0.35 * push, 0.12 + 0.2 * hot, 170);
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
