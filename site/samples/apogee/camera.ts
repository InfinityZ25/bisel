import { RADIUS, pressureAt } from "./flight.js";
import { LAST_STOP } from "./ground.js";
import type { Day } from "./day.js";
import { rockets } from "./rockets.js";
import type { View } from "./scene.js";

/* Where one stands to look at it, and what of the day can be seen from there. Worked out from the day alone, so the same moment is the same picture. */

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** From 0 to 1 on the way from one place to another, setting off and arriving gently. */
export const ease = (value: number, from: number, to: number) => {
  const share = between((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
};
const mix = (one: number, other: number, share: number) => one + (other - one) * share;

/** The sun is on its way down on the left. By night it went a while ago. */
const HOUR = { day: 0.155, night: -0.1 };
const ASIDE = 0.62;

export type Light = { glow: [number, number, number]; /** What the figures turn when somebody says no. */ bad: [number, number, number]; stripe: [number, number, number] };

/** What's seen from the window at this moment. `aspect` is how many times wider than tall it is, and `time` keeps the water moving while the count stands still. */
export function look(day: Day, { aspect, dark, time, text, light, alarm = false }: { aspect: number; dark: boolean; time: number; text: string; light: Light; /** Whether something's wrong with the last ten seconds. */ alarm?: boolean }): View {
  const { rocket, body, phase, since, ground } = day;
  const kind = rockets.indexOf(rocket);
  const upper = body.stage === 1;
  const flying = day.time > 0 && phase !== "count" && phase !== "ready";
  const flown = flying ? day.time : 0;
  const { height } = body;
  const wideWindow = ease(aspect, 0.9, 2.2);

  // Near at first, and further away as there's more to see and less to see it by.
  const frame = (mix(24, 9, ease(height, 8e3, 60e3)) + rocket.height * 0.86) * (1 + 0.3 * ease(aspect, 2.1, 0.9));
  const away = 1 + 1.05 * ease(flown, 0.4, 4.6) - 0.75 * ease(flown, 7, 16) + 1 * ease(height, 4e3, 40e3) - (upper ? 1.35 * ease(since.parted ?? 0, 6, 16) : 0);
  const scale = 1 / (frame * away);
  // Once it leans, it's the middle of it that goes in the middle, and all the more where there's little room to the sides.
  const leans = Math.sin((body.tilt * Math.PI) / 180) * rocket.height * scale * (upper ? 0.8 : 0.5) * mix(1, 0.4, wideWindow);
  const across = mix(mix(0.76, 0.7, wideWindow), 0.5, ease(flown, 5, 22)) * aspect - leans;
  // It goes up in the window before the window goes up with it.
  const rise = mix(0.262, 0.17, ease(flown, 0.2, 4)) + height * scale;
  const most = mix(0.5, 0.44, ease(flown, 8, 18));
  const foot = rise < most - 0.16 ? rise : most - 0.16 * Math.exp(-(rise - most + 0.16) / 0.16);

  // The horizon sinks as it climbs, and comes back up to be looked at once there's nothing else.
  const horizon = mix(mix(0.3, 0.1, ease(height, 400, 9e3)), 0.36, ease(height, 30e3, 170e3));
  const round = body.round;
  const up0 = dark ? HOUR.night : HOUR.day;
  const [x, y] = [-Math.cos(up0) * Math.sin(ASIDE), Math.sin(up0)];
  const sun: View["sun"] = [x * Math.cos(round) - y * Math.sin(round), x * Math.sin(round) + y * Math.cos(round), -Math.cos(up0) * Math.cos(ASIDE)];

  const left = -day.time;
  const box = signBox(across, frame, rocket.width, text);
  const lit = since.ignition !== null && phase !== "count";
  const lost = since.lost !== null;
  // What comes apart all at once leaves its trail where it was. What doesn't goes on, head over heels.
  const burst = lost && (day.cause === "warm" || day.cause === "burst" || day.cause === "air" || day.cause === "ended");
  const near = 1 - ease(height, 0, 14e3);
  return {
    time, dark, height, along: round * RADIUS,
    tilt: (body.tilt * Math.PI) / 180 + (lost && !burst ? Math.min(2.4, since.lost! * 0.5) : 0),
    at: [across, foot], scale,
    wide: Math.min(0.78, 1.75 / aspect), horizon,
    // The eye opens as it gets dark.
    exposure: mix(dark ? 2.7 : 0.92, mix(2.4, 0.54, ease(sun[1], -0.25, 0.3)), ease(height, 15e3, 90e3)),
    sun,
    shape: { long: rocket.height, round: rocket.width / 2, split: [0.6, 0.62, 0.58][kind], kind, stripe: light.stripe },
    push: lost ? 0 : day.throttle.now, air: pressureAt(height) / 101.3,
    heat: flying || lit ? (day.throttle.now ? ease(upper ? (since.lit ?? 0) : 4, 0, 4) : Math.exp(-(since.cut ?? 9) / 3)) : 0,
    hydrogen: rocket.cold,
    upper, apart: since.parted === null ? 0 : 0.4 + 7 * since.parted + 1.6 * since.parted ** 2, tumble: (since.parted ?? 0) ** 1.4 * 0.05, parted: since.parted ?? 99,
    smoke: lit ? since.ignition! : -1,
    trail: flying ? 0.95 * near * ease(flown, 1.5, 5) * (lost ? Math.exp(-since.lost! * 0.7) : 1) : 0,
    vapour: flying ? 0 : between(ground.ox[0] * 1.6, 0, 1) * (left < 6 ? ease(left, 2, 6) : 1) * (ground.vent === "stuck" ? 0.12 : 1),
    tower: ease(left, 32, 18) * 0.55 + ease(left, 3, -1.5) * 0.45,
    frost: between(ground.ox[0] * 1.3 - 0.1, 0, 1) * (flying ? 1 - ease(flown, 20, 90) : 1),
    flood: dark ? 1 - ease(flown, 1, 7) : 0,
    sign: { box, text, glow: alarm ? light.bad : light.glow, lamps: flying ? 1 - ease(height, 500, 900) : 1, burns: ease(left, 10.6, 9.6) },
    boom: burst ? since.lost! : -1,
    big: height < 50 ? rocket.height * 1.25 : 15 + rocket.width * 7,
    veil: 0.8 * Math.exp(-(((height - 6200) / 420) ** 2)),
  };
}

/** Room for the figures between the left of the window and the rocket: as tall as they can be, and standing on the grass. */
function signBox(across: number, frame: number, width: number, text: string): View["sign"]["box"] {
  const [from, to] = [-across * frame + frame * 0.07, -width * 2 - frame * 0.12];
  // As tall as they are on the sheet, where they have half of it. A figure is a bit wider than half its height.
  const wide = (text.length - (text.includes(":") ? 0.5 : 0)) * 0.94;
  const tall = Math.min(frame * (text.length < 3 ? 0.5 : 0.42), (to - from) / wide);
  const middle = from + (to - from) * 0.5;
  return [middle - tall * 2, 0.9 - tall / 2, tall * 4, tall * 2];
}

/** What the figures by the water say. The last ten are one figure alone. */
export function written({ time, phase }: Pick<Day, "time" | "phase">) {
  const left = Math.max(0, Math.ceil(-time - 1e-6));
  if (phase === "final" || left <= LAST_STOP) return String(left);
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}
