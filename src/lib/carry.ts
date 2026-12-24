import { moveLamp } from "./lamp.js";

/** How the phone is turned from how it's usually held: -1 to 1 each way, 0 when it's as it was. */
export type Turn = { x: number; y: number };
type Asks = { requestPermission?: () => Promise<PermissionState> };

/** This many degrees is as far as it counts. */
const FULL = 22;
/** Someone who sits down holds the phone differently from then on. Seconds until that's the usual way. */
const SETTLE = 6;

const listeners = new Set<(turn: Turn) => void>();
let usual: Turn | null = null;
let before = 0;

const hear = ({ beta, gamma, timeStamp }: DeviceOrientationEvent) => {
  if (beta === null || gamma === null) return;
  // Lying down, what's across the phone runs along the screen.
  const angle = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  const now = { x: gamma * Math.cos(angle) + beta * Math.sin(angle), y: beta * Math.cos(angle) - gamma * Math.sin(angle) };
  usual ??= now;
  const drift = Math.min(1, (timeStamp - before) / 1000 / SETTLE);
  before = timeStamp;
  const turn = { x: 0, y: 0 };
  for (const axis of ["x", "y"] as const) {
    const off = now[axis] - usual[axis];
    // Past a half turn the numbers start again from the other end.
    if (Math.abs(off) > 90) usual[axis] = now[axis];
    else usual[axis] += off * drift;
    turn[axis] = Math.max(-1, Math.min(1, (now[axis] - usual[axis]) / FULL));
  }
  for (const listener of listeners) listener(turn);
};

/** Whether this phone has to ask the person first, which it only does from a tap. */
export const mustAsk = () => typeof DeviceOrientationEvent !== "undefined" && "requestPermission" in DeviceOrientationEvent;

/** Hears how the phone is turned, until what it gives back is called. null where there's nothing to hear, or the person would rather not. */
export async function followPhone(listener: (turn: Turn) => void): Promise<(() => void) | null> {
  if (typeof DeviceOrientationEvent === "undefined" || !matchMedia("(pointer: coarse)").matches) return null;
  if (mustAsk() && (await (DeviceOrientationEvent as unknown as Asks).requestPermission!().catch(() => "denied")) !== "granted") return null;
  if (!listeners.size) addEventListener("deviceorientation", hear);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    removeEventListener("deviceorientation", hear);
    usual = null;
  };
}

/**
 * The lamp hangs still while the phone turns under it, so everything on the
 * page that's lit answers the hand that holds it. Call it from a tap: some
 * phones ask first. Gives back what stops it, or null where it can't be done.
 */
export function carryLamp(): Promise<(() => void) | null> {
  return followPhone(({ x, y }) => moveLamp({ x: innerWidth * (0.5 + x * 0.6), y: innerHeight * (0.5 + y * 0.6) })).then(
    (stop) =>
      stop && (() => {
        stop();
        moveLamp(null);
      }),
  );
}
