/*
 * The sun, the moon and the tides, from the hour. Time here is one number: the
 * hours since the year 2000 began, by the clock on the wall. The island keeps
 * the time of whoever is looking, so noon is noon and there's no zone to know.
 */
import { abs, acos, around, asin, atan2, between, cos, floor, max, PI, rad, sin, tan } from "./maths.js";

export const HOUR = 1;
export const DAY = 24;
const EPOCH = Date.UTC(2000, 0, 1);
/** What the clock says, as the model counts it. */
export const hoursOf = (date: Date) => (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()) - EPOCH) / 3.6e6;
/** The same for a time written down: "2027-05-14T06:10". */
export const readTime = (text: string) => {
  const [, year, month, day, hour = "12", minute = "0"] = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):?(\d\d))?/.exec(text) ?? [];
  return year ? (Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)) - EPOCH) / 3.6e6 : null;
};
/** A date whose UTC parts are what the island's calendar says. */
export const dateOf = (at: number) => new Date(EPOCH + at * 3.6e6);
/** The midnight before. */
export const midnight = (at: number) => floor(at / DAY) * DAY;
/** From 0 on the first of January to just under 1. */
export const yearShare = (at: number) => {
  const time = EPOCH + at * 3.6e6;
  // It's asked thousands of times for the same year.
  if (time < year.from || time >= year.to) {
    const which = new Date(time).getUTCFullYear();
    year = { from: Date.UTC(which, 0, 1), to: Date.UTC(which + 1, 0, 1) };
  }
  return (time - year.from) / (year.to - year.from);
};
let year = { from: 0, to: 0 };

/** How far north the island lies. */
const LATITUDE = 44 * rad;
const TILT = 23.439 * rad;

type Spot = {
  /** Degrees over the horizon. */
  high: number;
  /** Degrees from due south, west of it positive. */
  way: number;
  /** Degrees since it was due south, and how many it has from there to where it sets. */
  past: number;
  arc: number;
};

function placed(along: number, off: number, days: number): Spot {
  const right = atan2(sin(along) * cos(TILT) - tan(off) * sin(TILT), cos(along));
  const up = asin(sin(off) * cos(TILT) + cos(off) * sin(TILT) * sin(along));
  const past = around((280.46062 + 360.98564737 * days) - right / rad + 180, 360) - 180;
  const turn = past * rad;
  return {
    high: asin(sin(LATITUDE) * sin(up) + cos(LATITUDE) * cos(up) * cos(turn)) / rad,
    way: atan2(sin(turn), cos(turn) * sin(LATITUDE) - tan(up) * cos(LATITUDE)) / rad,
    past,
    arc: acos(between(-tan(LATITUDE) * tan(up), -1, 1)) / rad,
  };
}
const sunAlong = (days: number) => {
  const swing = (357.528 + 0.9856003 * days) * rad;
  return (280.46 + 0.9856474 * days + 1.915 * sin(swing) + 0.02 * sin(2 * swing)) * rad;
};
const moonAlong = (days: number) => (218.316 + 13.176396 * days + 6.289 * sin((134.963 + 13.064993 * days) * rad)) * rad;
const daysOf = (at: number) => at / DAY - 0.5;

export const sunAt = (at: number): Spot => placed(sunAlong(daysOf(at)), 0, daysOf(at));

export type Moon = Spot & {
  /** How far round it is: 0 new, 0.25 the first quarter, 0.5 full. */
  phase: number;
  /** How much of its face is lit, from 0 to 1. */
  lit: number;
};
export function moonAt(at: number): Moon {
  const days = daysOf(at);
  const along = moonAlong(days);
  const phase = around((along - sunAlong(days)) / rad, 360) / 360;
  return { ...placed(along, 5.128 * rad * sin((93.272 + 13.22935 * days) * rad), days), phase, lit: (1 - cos(phase * 2 * PI)) / 2 };
}
/** Days from one full moon to the next. */
const MONTH = 29.53;
const phases = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
/** By the day it's full it's full, and the evening before it only looks it. */
export const phaseName = (phase: number) => {
  const past = (around(phase, 1) - 0.5) * MONTH;
  return past > 0.5 && past < 2 ? "Waning gibbous" : past < -0.5 && past > -2 ? "Nearly full" : phases[floor(around(phase + 1 / 16, 1) * 8)];
};
/** Days until it's next at a phase. */
export const daysTo = (phase: number, wanted: number) => around(wanted - phase, 1) * MONTH;

/** The top edge touches the horizon, bent up a little by the air. */
const RISEN = -0.83;
export type Daylight = { rise: number; set: number; noon: number; highest: number };
const days = new Map<number, Daylight>();
/** When the sun comes and goes on the day an hour belongs to. */
export function daylight(at: number): Daylight {
  const start = midnight(at);
  let found = days.get(start);
  if (!found) {
    const cross = (from: number, to: number) => {
      let [below, above] = [from, to];
      for (let turn = 0; turn < 18; turn++) {
        const half = (below + above) / 2;
        if (sunAt(half).high < RISEN) below = half;
        else above = half;
      }
      return above;
    };
    let noon = start + 12;
    for (let turn = 0; turn < 3; turn++) noon -= sunAt(noon).past / 15;
    found = { rise: cross(start, noon), set: cross(start + DAY, noon), noon, highest: sunAt(noon).high };
    days.set(start, found);
  }
  return found;
}

export type Tides = { /** Metres at an ordinary spring tide, from low to high. */ range: number; /** Hours the tide is behind the moon. */ late: number };
/** Two waves a day after the moon and two after the sun. When both pull together the tides are springs, and nobody has to say so. */
export function tideAt({ range, late }: Tides, at: number): number {
  const [moon, sun] = [moonAt(at - late).past * 2 * rad, sunAt(at - late).past * 2 * rad];
  return range * (0.37 * cos(moon) + 0.13 * cos(sun));
}
export type Turn = { at: number; metres: number; high: boolean };
/** The tides that turn between two hours. */
export function turnsOfTide(tides: Tides, from: number, to: number): Turn[] {
  const turns: Turn[] = [];
  const step = 0.25;
  let [before, now] = [tideAt(tides, from - step), tideAt(tides, from)];
  for (let at = from; at < to; at += step) {
    const next = tideAt(tides, at + step);
    if ((now - before) * (next - now) <= 0 && abs(now - before) + abs(next - now) > 0) {
      // The top of the curve through the three.
      const lean = (before - next) / (2 * (before - 2 * now + next) || 1);
      const moment = at + lean * step;
      if (moment >= from && moment <= to) turns.push({ at: moment, metres: tideAt(tides, moment), high: now >= max(before, next) });
    }
    [before, now] = [now, next];
  }
  return turns;
}
