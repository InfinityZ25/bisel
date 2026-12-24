import { everyFrame } from "./above.js";
import { burst, ripple, spotOf, type BurstKind, type BurstOptions, type Spot } from "./burst.js";
import { feelOf } from "./feel.js";
import { shake, shakeScreen, refuse, thump, type ShakeOptions } from "./shake.js";
import { glowScreen, shine, type ScreenGlowOptions } from "./shine.js";
import { hum, sound, type SoundName, type SoundOptions } from "./sound.js";
import { touch, type TouchName } from "./touch.js";
import type { LightTone } from "./tone.js";

/*
 * Whole answers in one call. Each is its own function, so an app only gets the
 * ones it uses, and each is what the parts would say if they had talked to each
 * other first: one thing happened, and this is all of it.
 */

const elementOf = (at: Spot) => (at instanceof HTMLElement ? at : null);
/** The middle of its foot, where it stands. */
const footOf = (at: Spot) => {
  if (!(at instanceof Element)) return spotOf(at);
  const box = at.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.bottom };
};
const sideOf = (at: Spot) => (spotOf(at).x / innerWidth) * 2 - 1;

/** Something worth a party: finished, won, paid off. Not for every save. */
export function celebrate(at?: Spot, { tones, strength = 0.7 }: { tones?: LightTone[]; strength?: number } = {}) {
  const from = spotOf(at);
  sound("level", { from: sideOf(at) });
  touch("good");
  thump(elementOf(at), { strength });
  shine(elementOf(at), { tone: tones?.[0] ?? "warn", strength: 0.5 + strength * 0.5, duration: 1300 });
  // Two throws, one after the other: the second is what makes it generous.
  burst(from, { kind: "confetti", count: 50 + 60 * strength, power: 0.35 + strength * 0.5, angle: -90, spread: 74, tones });
  burst(from, { kind: "stars", count: 10, power: 0.7, angle: -90, spread: 150, tones });
  setTimeout(() => burst(from, { kind: "confetti", count: 26 + 30 * strength, power: 0.3 + strength * 0.35, angle: -90, spread: 120, tones }), 190);
}

/** Something heavy came down. How heavy is its strength, from 0 to 1, and everything follows from that. */
export function land(at?: Spot, strength = 0.6) {
  const foot = footOf(at);
  const heavy = Math.min(1, Math.max(0, strength));
  const from = sideOf(at);
  sound("thud", { volume: 0.35 + heavy * 0.65, pitch: 5 - heavy * 8, from });
  if (heavy > 0.72) sound("boom", { volume: (heavy - 0.5) * 1.3, pitch: 4, from });
  touch(heavy > 0.4 ? "thud" : "tap");
  thump(elementOf(at), { strength: 0.3 + heavy * 0.7 });
  if (heavy > 0.18) shakeScreen({ strength: heavy, angle: -90 });
  // It's squeezed out from under it, along the ground.
  const dust = { kind: "dust", count: 3 + heavy * 11, power: 0.2 + heavy * 0.8, spread: 26 } as const;
  const half = at instanceof Element ? at.getBoundingClientRect().width * 0.4 : 0;
  burst({ x: foot.x - half, y: foot.y - 2 }, { ...dust, angle: 190 });
  burst({ x: foot.x + half, y: foot.y - 2 }, { ...dust, angle: -10 });
  if (heavy > 0.5) ripple(foot, { tone: "ink", reach: 240 + 700 * heavy, strength: heavy * 0.6 });
}

/** No. Say why in words as well. */
export function deny(at?: Spot) {
  sound("bad", { from: sideOf(at) });
  touch("bad");
  refuse(elementOf(at));
  shine(elementOf(at), { tone: "bad", strength: 0.45, duration: 700 });
}

export type Armed = { /** How near it is, from 0 to 1. It rises, and starts to tremble. */ set: (value: number) => void; /** Let go, or gone off. */ stop: () => void };

/** Something dangerous is being held: it hums, the edges of the screen warm up and what's held starts to tremble. Always stop it. */
export function arm(at?: Spot, { tone = "warn" }: { tone?: LightTone } = {}): Armed {
  const charge = hum("charge");
  const out = glowScreen({ tone, strength: 0.55, from: "edges", hold: true, breathe: 14 });
  const element = elementOf(at);
  let trembled = 0;
  sound("press", { pitch: -5, from: sideOf(at) });
  touch("press");
  return {
    set(value) {
      charge.set(value);
      const now = performance.now();
      if (value < 0.15 || now - trembled < 90) return;
      trembled = now;
      shake(element, { strength: 0.1 + value * 0.22, duration: 260 });
      if (value > 0.4) touch([4 + value * 10]);
    },
    stop() {
      charge.stop();
      out();
    },
  };
}

/** It lifts off: light from below, a long shake, and fire out of its foot that goes where it goes, for as long as it can be seen. Move it yourself, from the same moment. Once in a visit, if that. */
export function launch(at?: Spot, { strength = 1, tone = "warn" }: { strength?: number; tone?: LightTone } = {}) {
  const pad = footOf(at);
  const from = sideOf(at);
  const lasts = 1.5;
  sound("boom", { volume: 0.5 + strength * 0.5, from });
  sound("whoosh", { pitch: -5, delay: 130, from });
  touch([60, 30, 90, 40, 160]);
  shakeScreen({ strength: 0.45 + strength * 0.5, duration: lasts * 1000 });
  glowScreen({ tone, from: "bottom", strength: 0.5 + strength * 0.5, duration: 2200 });
  ripple(pad, { tone, reach: 900, strength: strength * 0.8 });
  if (!feelOf("sparks")) return;
  let [gone, due, side] = [0, 14 * strength, 1];
  everyFrame((seconds) => {
    gone += seconds;
    const left = 1 - gone / lasts;
    const foot = footOf(at);
    if (left <= 0 || foot.y < -20) return false;
    // Most of it at the start, when it has to be lifted off the ground.
    due += seconds * strength * (90 + 190 * left);
    if (due < 7) return true;
    burst(foot, { kind: "sparks", count: due, power: 0.45 + left * 0.35, angle: 90, spread: 34 + left * 26, tones: [tone] });
    // What's still burning when it has gone by.
    burst(foot, { kind: "embers", count: 1 + left, power: 0.4, tones: [tone] });
    due = 0;
    side = -side;
    if (foot.y > pad.y - 150) burst(pad, { kind: "dust", count: 3, power: 1, angle: side > 0 ? 174 : 6, spread: 22 });
    return true;
  });
}

/** Coins, or points, or stars: so many come out of a place, each with its own note, higher every time. Given where to, they end up there. */
export function collect(at?: Spot, count = 6, { to, kind = "coins", tones, onArrive }: { /** The purse, or the count. */ to?: Spot; kind?: BurstKind; tones?: LightTone[]; /** As each one gets there: the moment to count it. Also when nothing flies. */ onArrive?: (index: number) => void } = {}) {
  const many = Math.max(1, Math.round(count));
  const seen = Math.min(many, 24);
  let arrived = 0;
  const arrive = () => {
    if (arrived >= many) return;
    // More than are worth seeing fly: the last few stand for the rest.
    const due = Math.ceil(((++landed) / flying) * many);
    if (landed <= 10) sound("coin", { pitch: Math.min(12, landed * 1.5) - 3, volume: 0.75, from: to ? sideOf(to) : sideOf(at) });
    touch("tick");
    thump(elementOf(to), { strength: 0.35 });
    for (; arrived < due && arrived < many; arrived++) onArrive?.(arrived);
  };
  let landed = 0;
  sound("pop", { from: sideOf(at) });
  const flying = burst(at, { kind, count: seen, power: 0.35, angle: -90, spread: 100, tones, ...(to ? { to, onArrive: arrive } : {}) }) || 0;
  if (flying && to) return;
  // Nothing flies, or it only falls: they still count.
  for (let index = 0; index < Math.min(seen, 6); index++) sound("coin", { pitch: index * 2, volume: 0.7, delay: 60 + index * 70, from: sideOf(at) });
  for (let index = 0; index < many; index++) onArrive?.(index);
  if (to) shine(elementOf(to), { tone: "warn", strength: 0.5 });
}

export type MomentOptions = {
  /** One sound, or several with their own options: ["good", { pitch: 3 }]. */
  sound?: SoundName | (SoundName | [SoundName, SoundOptions])[];
  /** Shakes what it happens to. With screen, all of it. */
  shake?: number | (ShakeOptions & { screen?: boolean });
  /** Light round what it happens to. With `from`, at the edge of the screen. */
  glow?: LightTone | ScreenGlowOptions;
  burst?: BurstKind | BurstOptions;
  ripple?: LightTone;
  touch?: TouchName;
};

/** Makes one of your own: what it sounds like, shakes, lights and throws, as one function to call wherever it happens. */
export function moment({ sound: sounds, shake: shaking, glow, burst: thrown, ripple: ring, touch: felt }: MomentOptions) {
  return (at?: Spot) => {
    const element = elementOf(at);
    for (const each of typeof sounds === "string" ? [sounds] : (sounds ?? [])) {
      const [name, options] = typeof each === "string" ? [each] : each;
      sound(name, { from: sideOf(at), ...options });
    }
    if (felt) touch(felt);
    if (shaking) {
      const options = typeof shaking === "number" ? { strength: shaking } : shaking;
      if ("screen" in options && options.screen) shakeScreen(options);
      else shake(element, options);
    }
    if (glow) {
      const options = typeof glow === "string" ? { tone: glow } : (glow as ScreenGlowOptions);
      if (options.from || !element) glowScreen(options);
      else shine(element, options);
    }
    if (ring) ripple(at, { tone: ring });
    if (thrown) burst(at, typeof thrown === "string" ? { kind: thrown } : thrown);
  };
}
