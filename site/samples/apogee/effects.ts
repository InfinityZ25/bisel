import { getFeel, glowScreen, jolt, refuse, shakeScreen, shine, sound, touch } from "@bisel/react";

import { pressureAt } from "./flight.js";
import { stations } from "./stations.js";
import type { Day, Entry } from "./day.js";
import { shiver } from "./pads.js";
import type { Run } from "./run.js";
import { createRumble, type Rumble } from "./rumble.js";

/* What the room does about it: every noise, light and blow, each because of something. React knows nothing of these. */

/** How near it still is, from 1 on the pad to 0 when it's a dot. */
const nearness = (height: number) => 1 / (1 + (height / 1500) ** 1.4);

/**
 * Goes along with a run. `stage` is what trembles, and every [data-fire] in it
 * is a light that comes up from below.
 */
export function follow(run: Run, stage: HTMLElement, calm: () => boolean) {
  let rumble: Rumble | null = null;
  /** What's felt comes a moment after what's seen: sound isn't light. */
  let felt = 0;
  let clock = 0;
  let shaking = false;
  let lit = 0;
  let shivered = 0;

  const each = run.each((day, seconds) => {
    const { body, phase, throttle, flow, rocket } = day;
    const push = phase === "lost" || phase === "count" ? 0 : throttle.now;
    const near = body.stage === 0 ? nearness(body.height) : 0;
    clock += seconds;
    felt += (push - felt) * (1 - Math.exp(-seconds / (push > felt ? 0.45 : 0.12)));

    if (push > 0.01 && getFeel().sound && !rumble) rumble = createRumble();
    rumble?.set(felt, pressureAt(body.height) / 101.3, body.stage === 0 ? near : 0.2);
    if (rumble && !push && felt < 0.01) (rumble.stop(), (rumble = null));

    // A heavy one shakes slower and more. Where the air pushes hardest it buffets.
    const heavy = rocket.id === "anvil" ? 1.35 : rocket.id === "needle" ? 1 : 0.8;
    const much = calm() ? 0 : getFeel().shake * heavy * (3.1 * felt * near + (phase === "burn" ? 1.1 * flow.strain ** 5 : 0));
    if (much > 0.05) {
      const [x, y] = [Math.sin(clock * 57 / heavy) * 0.6 + Math.sin(clock * 91 / heavy + 1) * 0.4, Math.sin(clock * 67 / heavy + 2) * 0.6 + Math.sin(clock * 103 / heavy) * 0.4];
      stage.style.transform = `translate(${(x * much).toFixed(2)}px, ${(y * much).toFixed(2)}px) rotate(${(x * much * 0.02).toFixed(3)}deg)`;
      shaking = true;
    } else if (shaking) {
      stage.style.transform = "";
      shaking = false;
    }

    // In the hands it goes on for as long as it burns, a tenth of a second at a time.
    shivered += seconds;
    if (felt > 0.02 && shivered > 0.1) {
      shivered = 0;
      shiver(Math.min(1, felt * (0.12 + 0.6 * near)), Math.min(1, 0.1 * felt + (phase === "burn" ? 0.7 * flow.strain ** 4 : 0)), 170);
    }

    // The fire flickers by a few hundredths: seen, and never a flash.
    const light = getFeel().glow * push * near * (0.94 + 0.04 * Math.sin(clock * 23) + 0.02 * Math.sin(clock * 41));
    if (light || lit) shed(light);
  });
  const lamps = stage.getElementsByClassName("apogee-fire") as HTMLCollectionOf<HTMLElement>;
  const shed = (light: number) => {
    lit = light;
    const value = light.toFixed(3);
    for (const lamp of lamps) lamp.style.opacity = value;
  };

  const hear = run.hear((entry, day) => {
    // It doesn't fade: there's a roar, and then there isn't.
    if (entry.what === "lost") (rumble?.cut(), rumble?.stop(), (rumble = null), (felt = 0));
    answer(entry, day, stage);
  });
  return {
    /** Other plates have come up, and the light falls on them too. */
    relight: () => shed(lit),
    stop() {
      each();
      hear();
      rumble?.stop();
      stage.style.transform = "";
    },
  };
}

/** What a pad does of it in the hands: its heavy side, its light one, and for how long. */
const blows: Partial<Record<Entry["what"], [heavy: number, light: number, milliseconds: number]>> = {
  fault: [0.4, 0, 180], no: [0.4, 0.2, 200], "all-go": [0, 0.4, 260], commit: [0.6, 0.2, 160], ignition: [0.3, 0.6, 500], abort: [0.7, 0.2, 260], "cut-off": [0.6, 0, 160],
  part: [1, 0.4, 260], light: [0.5, 0.3, 240], "engine-out": [1, 0.6, 360], stuck: [0.5, 0.3, 300], orbit: [0, 0.6, 420], lost: [1, 1, 800],
};

function answer({ what, text, tone, station }: Entry, day: Day, stage: HTMLElement) {
  const [heavy, light, milliseconds] = blows[what] ?? [0, 0, 0];
  if (milliseconds) shiver(heavy, light, milliseconds);
  switch (what) {
    case "second": {
      if (day.phase !== "final") return;
      const left = Number(text);
      return sound("count", { volume: 0.7 + 0.03 * (10 - left), pitch: left > 3 ? -5 : 0 });
    }
    case "start": return sound("on");
    case "hold": return sound(tone === "warn" ? "warn" : "notice", { volume: 0.8 });
    case "resume": return sound("on", { volume: 0.7 });
    case "recycle": return sound("off");
    case "fault": sound("alarm", { volume: 0.55 }); return touch("warn");
    case "fixed": return sound("good", { volume: 0.6 });
    case "closing": return sound("warn", { volume: 0.5 });
    case "call": return sound("tick", { volume: 0.6 });
    // Each goes a step higher than the last.
    case "go": return sound("notice", { volume: 0.55, pitch: [0, 2, 4, 5, 7, 9][stations.findIndex(({ id }) => id === station)] ?? 0 });
    case "no": sound("bad", { volume: 0.7 }); return touch("bad");
    case "all-go": sound("good", { pitch: 5, delay: 260 }); return shine(stage.querySelector<HTMLElement>("[data-launch]"), { tone: "good", strength: 0.8, duration: 1400 });
    case "commit": sound("thud", { volume: 0.9 }); sound("go"); return touch("thud");
    case "ignition": return touch("thud");
    case "abort": sound("warn"); return void jolt(stage, 90, { strength: 0.5 });
    case "liftoff": glowScreen({ tone: "warn", from: "bottom", strength: 0.55, duration: 2600 }); return touch("thud");
    case "max-q": return sound("notice", { volume: 0.4 });
    case "cut-off": return void jolt(stage, 90, { strength: 0.35 });
    case "part": sound("thud", { volume: 0.9 }); touch("thud"); return void jolt(stage, 90, { strength: 0.9 });
    case "light": return void jolt(stage, 270, { strength: 0.3 });
    case "engine-out": sound("alarm", { volume: 0.6 }); return void jolt(stage, 0, { strength: 0.8 });
    case "stuck": sound("alarm", { volume: 0.8 }); return touch("warn");
    case "orbit": sound("level"); return void glowScreen({ tone: "accent", from: "edges", strength: 0.35, duration: 2600 });
    case "lost":
      touch("bad");
      if (day.cause === "short") return sound("bad", { volume: 0.7 });
      // Up there nobody hears it.
      if (day.body.height < 60e3) sound("boom", { volume: day.body.height < 20e3 ? 1 : 0.5 });
      glowScreen({ tone: "warn", from: day.body.height < 3000 ? "bottom" : "edges", strength: 0.6, duration: 1800 });
      return shakeScreen({ strength: day.body.height < 3000 ? 1 : 0.6, duration: 1100 });
    case "scrub": return sound("off");
  }
}

/** It can't be done now: it says so to the hand. */
export function denied(element: Element | null) {
  refuse(element);
  sound("bad", { volume: 0.5 });
}
/** A lid going up, and coming down. */
export const creak = () => sound("open", { volume: 0.35, pitch: -5 });
export const clack = () => sound("close", { volume: 0.5, pitch: -3 });
