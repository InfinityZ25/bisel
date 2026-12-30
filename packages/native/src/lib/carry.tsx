import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { SensorType, useAnimatedReaction, useAnimatedSensor, useSharedValue } from "react-native-reanimated";

import { needsOnWeb } from "./needs";
import { between } from "./physics";

/*
 * How the phone is turned in the hand, from how it's usually held. The web's own
 * sums from src/lib/carry.ts, and here it's all on the thread that draws.
 */

/** This many degrees is as far as it counts. */
const FULL = 22;
/** Someone who sits down holds the phone differently from then on. Seconds until that's the usual way. */
const SETTLE = 6;
/** Nobody holds a phone quite still, and less than this isn't worth drawing anything again. */
const TREMBLE = 0.012;

const degrees = (radians: number) => {
  "worklet";
  return (radians * 180) / Math.PI;
};

/** Which way is down as two angles in degrees: how far its right side is down, and how far its top is up. */
export const anglesOf = ({ x, y, z }: { x: number; y: number; z: number }): { x: number; y: number } => {
  "worklet";
  const all = Math.hypot(x, y, z) || 1;
  return { x: degrees(Math.asin(between(x / all, -1, 1))), y: degrees(Math.atan2(-y, -z)) };
};

type Held = { /** The usual way, in degrees. */ x: number; y: number; /** When it was last asked. */ at: number; /** What was last told. */ told: { x: number; y: number } };

/** Tells how it's turned, from -1 to 1 each way and 0 as it was. `onTurn` is a worklet. It's mounted for as long as anyone looks, and a phone reads its sensor once for all that ask. */
export function Carried({ onTurn }: { onTurn: (x: number, y: number) => void }) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  const held = useSharedValue<Held | null>(null);
  useAnimatedReaction(() => sensor.value, (down) => {
    // Before the first word of it there's no down at all.
    if (Math.hypot(down.x, down.y, down.z) < 1) return;
    const now = anglesOf(down);
    const at = Date.now();
    const before = held.value;
    if (!before) {
      held.value = { ...now, at, told: { x: 0, y: 0 } };
      return;
    }
    const drift = Math.min(1, (at - before.at) / 1000 / SETTLE);
    /** Past a half turn the figures start again from the other end. */
    const usual = (is: number, was: number) => (Math.abs(is - was) > 90 ? is : was + (is - was) * drift);
    const next = { x: usual(now.x, before.x), y: usual(now.y, before.y) };
    const turn = { x: between((now.x - next.x) / FULL, -1, 1), y: between((now.y - next.y) / FULL, -1, 1) };
    const moved = Math.hypot(turn.x - before.told.x, turn.y - before.told.y) > TREMBLE;
    held.value = { ...next, at, told: moved ? turn : before.told };
    if (moved) onTurn(turn.x, turn.y);
  }, needsOnWeb([sensor, held, onTurn]));
  return null;
}

declare const process: { env: { NODE_ENV?: string } };
/** Whether there's anything to feel it with. A browser asks whoever is reading for leave first, and that isn't worth a question. */
const feels = () => (Platform.OS !== "web" && process.env.NODE_ENV !== "test") || "GravitySensor" in globalThis;

/** Whether to follow the phone now: it's wanted, there's a way, and the app is in sight. */
export function useCarried(wanted: boolean): boolean {
  const [awake, setAwake] = useState(() => AppState.currentState !== "background");
  useEffect(() => {
    if (!wanted) return;
    const heard = AppState.addEventListener("change", (state) => setAwake(state !== "background"));
    return () => heard.remove();
  }, [wanted]);
  return wanted && awake && feels();
}
