import { bell, once, seeded } from "./random.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const YEAR = Date.UTC(2026, 0, 1);
/** Over the banks from here, in metres. */
export const BANK = 2.4;

/** Rain on the hills by the hour, in millimetres: storms that come mostly in the cold half of the year, and four that nobody forgot. */
export const rain = once(() => {
  const random = seeded(1847);
  const hours = new Float32Array(365 * 24);
  const storm = (hour: number, long: number, most: number) => {
    const peak = 0.25 + random() * 0.4;
    for (let index = 0; index < long && hour + index < hours.length; index += 1) {
      const share = index / long;
      const shape = share < peak ? share / peak : (1 - share) / (1 - peak);
      hours[hour + index] += most * shape * (0.45 + random() * 0.9);
    }
  };
  for (let hour = 20; hour < hours.length; hour += 24 + Math.floor(random() * 130)) {
    const cold = 0.5 + 0.5 * Math.cos(((hour / 24 - 20) / 365) * 2 * Math.PI);
    storm(hour, 5 + Math.floor(random() * 22), 0.5 + random() ** 2 * (2.2 + cold * 2.6));
  }
  for (const [day, long, most] of [[45.3, 40, 8.4], [87.6, 22, 7.4], [312.2, 34, 8], [337.8, 30, 9.6]]) storm(Math.round(day * 24), long, most);
  // A thunderstorm in July: an hour and a half, and the river hardly had time to notice.
  storm(196 * 24 + 16, 3, 17);
  return { times: { start: YEAR, step: HOUR }, values: [hours.map((value) => Math.round(value * 10) / 10)] };
});

/** How high the river stood under the bridge, by the minute, in metres. From 11 to 13 January the gauge was frozen. */
export const river = once(() => {
  const noise = bell(seeded(92821));
  const drops = seeded(6151);
  const [fallen] = rain().values;
  const height = new Float32Array(365 * 1440);
  let quick = 0.25;
  let slow = 0.42;
  let gate = 0;
  let ripple = 0;
  let shower = 1;
  for (let index = 0; index < height.length; index += 1) {
    const hour = index / 60;
    // What falls takes a while to come down from the hills, and by then it isn't in hours any more.
    const [before, share] = [Math.max(0, Math.floor(hour) - 7), hour % 1];
    if (index % 17 === 0) shower += ((0.4 + drops() * 1.2) - shower) * 0.5;
    const falling = ((fallen[before] * (1 - share) + (fallen[before + 1] ?? 0) * share) * shower) / 60;
    quick += falling * 0.0245 - quick / (31 * 60);
    slow += falling * 0.0032 - (slow - 0.3) / (19 * 1440);
    // The mill opens its gate in the morning on working days, and shuts it at five.
    const day = Math.floor(hour / 24);
    const clock = hour % 24;
    const open = (day + 3) % 7 < 5 && clock > 7.2 && clock < 17 ? -0.035 : 0;
    gate += (open - gate) / 25;
    ripple += (noise() * 0.006 - ripple) / 3;
    const thirst = -0.012 * Math.max(0, Math.sin(((day - 80) / 365) * 2 * Math.PI)) * Math.sin(((clock - 9) / 24) * 2 * Math.PI);
    height[index] = quick + slow + gate + thirst + ripple;
  }
  height.fill(Number.NaN, 10.31 * 1440, 12.6 * 1440);
  return { times: { start: YEAR, step: MINUTE }, values: [height] };
});

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** When it stood over its banks, read off the figures themselves. */
export const floods = once(() => {
  const [height] = river().values;
  const found: { from: number; to: number; label: string; tone: "bad" }[] = [];
  let began = -1;
  for (let index = 0; index < height.length; index += 1) {
    const over = height[index] > BANK - (began >= 0 ? 0.05 : 0);
    if (over && began < 0) began = index;
    else if (!over && began >= 0) {
      if (index - began > 120) found.push({ from: YEAR + began * MINUTE, to: YEAR + index * MINUTE, label: `${months[new Date(YEAR + began * MINUTE).getUTCMonth()]} flood`, tone: "bad" });
      began = -1;
    }
  }
  return found;
});
export const riverEvents = [
  { at: YEAR + 10.31 * DAY, label: "Gauge freezes" },
  { at: YEAR + 104.4 * DAY, label: "Weir repaired" },
  { at: YEAR + 196.7 * DAY, label: "Thunderstorm" },
  { at: YEAR + 262.35 * DAY, label: "Gauge moved to the new bridge" },
];
