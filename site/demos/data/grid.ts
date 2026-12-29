import type { FlowLink } from "@bisel/react";

import { once } from "./random.js";

/** How strong something is at an hour that's strongest at `peak`, and how wide its day is. */
const hill = (hour: number, peak: number, width: number) => {
  const away = Math.abs(((hour - peak + 36) % 24) - 12);
  return Math.exp(-((away / width) ** 2));
};

/** What an island’s power comes from and where it goes, for each hour of a day in March, in megawatts. */
export const grid = once((): FlowLink[][] =>
  Array.from({ length: 24 }, (_, hour) => {
    const homes = 410 + 330 * hill(hour, 7.5, 2) + 520 * hill(hour, 19, 3.2) + 90 * hill(hour, 13, 5);
    const shops = 130 + 460 * hill(hour, 13.5, 5);
    const farms = 48 + 34 * hill(hour, 6, 2.4) + 28 * hill(hour, 17.5, 2.2);
    const cars = 36 + 250 * hill(hour, 1.5, 3.4) + 40 * hill(hour, 12, 4);
    const smelter = 340;
    const factories = 210 + 240 * hill(hour, 11.5, 5.5);
    const trains = 22 + 90 * hill(hour, 8, 2.6) + 96 * hill(hour, 17.5, 2.8);
    const sun = 980 * Math.max(0, Math.sin(((hour - 6.3) / 11.8) * Math.PI)) ** 1.5 * (hour > 6.3 && hour < 18.1 ? 1 : 0);
    const sea = 430 + 170 * Math.sin((hour - 3) / 3.7) + 40 * Math.sin(hour * 1.9);
    const land = 180 + 90 * Math.sin((hour + 2) / 4.1);
    const river = 170;
    const local = (homes + shops + farms + cars) / 0.93;
    const [roofs, fields] = [sun * 0.62, sun * 0.38];
    const down = Math.max(0, local - roofs - land);
    const all = (down + smelter + factories + trains) / 0.97;
    const wood = 95;
    const abroad = Math.max(0, 60 + 190 * hill(hour, 19, 3) - sun * 0.06);
    const gas = Math.max(46, all - sea - fields - river - wood - abroad);
    const links: [string, string, number][] = [
      ["Gas", "Power stations", gas / 0.51],
      ["Wood chips", "Power stations", wood / 0.35],
      ["Wind at sea", "The grid", sea],
      ["River", "The grid", river],
      ["Sun", "The grid", fields],
      ["Sun", "Local lines", roofs],
      ["Wind on land", "Local lines", land],
      ["Cable from abroad", "The grid", abroad],
      ["Power stations", "The grid", gas + wood],
      ["Power stations", "Lost", gas / 0.51 - gas + wood / 0.35 - wood],
      ["The grid", "Local lines", down],
      ["The grid", "Smelter", smelter],
      ["The grid", "Factories", factories],
      ["The grid", "Trains", trains],
      ["The grid", "Lost", Math.max(0, all * 0.03)],
      ["Local lines", "Homes", homes],
      ["Local lines", "Shops and offices", shops],
      ["Local lines", "Farms", farms],
      ["Local lines", "Cars", cars],
      ["Local lines", "Lost", local * 0.07],
    ];
    return links.map(([from, to, value]) => ({ from, to, value: Math.round(value * 10) / 10 }));
  }),
);
/** What goes in at the busiest hour, so that every hour can be drawn on the same scale. */
export const busiest = once(() => Math.max(...grid().map((links) => links.filter(({ from }) => !["Power stations", "The grid", "Local lines"].includes(from)).reduce((sum, { value }) => sum + value, 0))));
