/* How figures and hours are written. Nothing here depends on the reader's computer, so a server says the same. */
import { DAY, dateOf, midnight } from "./heavens.js";
import { floor, round } from "./maths.js";
import { type Air, type Day, forceOf } from "./weather.js";

export type Units = { temp: "c" | "f"; wind: "kmh" | "mph" | "ms" | "knots" };
export const windUnits = { kmh: ["km/h", 1], mph: ["mph", 0.6214], ms: ["m/s", 0.2778], knots: ["knots", 0.54] } as const;

/** Minus as it should be, and never minus nothing. */
export const whole = (value: number) => String(round(value) || 0).replace("-", "−");
export const degrees = (celsius: number, { temp }: Units) => `${whole(temp === "c" ? celsius : celsius * 1.8 + 32)}°`;
/** Degrees of difference, which have no freezing point. */
export const difference = (celsius: number, { temp }: Units) => whole(celsius * (temp === "c" ? 1 : 1.8));
export const speed = (wind: number, { wind: unit }: Units) => whole(wind * windUnits[unit][1]);
export const millimetres = (much: number) => (much < 0.05 ? "0" : much < 9.95 ? much.toFixed(1) : String(round(much)));

const two = (figure: number) => String(figure).padStart(2, "0");
export const clock = (at: number, step = 1) => {
  const minutes = round((at * 60) / step) * step;
  return `${two(floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
};
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const weekdayOf = (at: number) => weekdays[dateOf(at).getUTCDay()];
export const dateName = (at: number) => `${weekdayOf(at)} ${dateOf(at).getUTCDate()} ${months[dateOf(at).getUTCMonth()]}`;
/** The same where there's no room for it: "Thu 24 Dec". */
export const shortDate = (at: number) => `${weekdayOf(at).slice(0, 3)} ${dateOf(at).getUTCDate()} ${months[dateOf(at).getUTCMonth()].slice(0, 3)}`;
/** Today, tomorrow, or its name. */
export const dayName = (at: number, now: number) => {
  const days = (midnight(at) - midnight(now)) / DAY;
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : weekdayOf(at);
};
/** "Tomorrow, 06:40". */
export const momentName = (at: number, now: number) => `${dayName(at, now)}, ${clock(at, 5)}`;
/** The same in the middle of a sentence: only the names of days keep their capital. */
export const whenSaid = (at: number, now: number) => momentName(at, now).replace(/^(To|Yes)/, (start) => start.toLowerCase());
const said = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
/** As you'd say it to someone at the door: "about four", "about half past nine". */
export const roughly = (at: number) => {
  const halves = round(at * 2);
  const hour = floor(halves / 2) % 24;
  if (halves % 2 === 0 && hour === 0) return "midnight";
  if (halves % 2 === 0 && hour === 12) return "noon";
  return `${halves % 2 ? "half past " : ""}${said[hour % 12]}`;
};

/** The weather in two or three words. */
export function skyName(air: Air, night = false): string {
  if (air.strikes > 0.7) return air.rain <= 0.3 ? "Thunder about" : air.white > 0.5 ? "Thunder and snow" : "Thunder and rain";
  if (air.rain > 0.1) {
    if (air.white > 0.65) return air.rain < 0.5 ? "A little snow" : air.rain < 2 ? "Snow" : "Heavy snow";
    if (air.white > 0.25) return "Sleet";
    if (air.rain > 4.5) return "Heavy rain";
    if (air.behind > 0.4) return "Showers";
    return air.rain < 0.45 ? "Drizzle" : "Rain";
  }
  if (air.fog > 0.5) return "Fog";
  if (air.fog > 0.22) return "Mist";
  if (air.cover > 0.88) return "Overcast";
  if (air.cover > 0.6) return "Mostly cloudy";
  if (air.cover > 0.42) return "Broken cloud";
  if (air.cover > 0.24) return "A few clouds";
  if (air.veil > 0.5) return night ? "High cloud" : "Hazy sun";
  return night ? "Clear" : "Sunny";
}
/** The same for a whole day, by what most of it was like. */
export const dayWeather = (day: Day) => (day.rain > 1 && day.air.rain <= 0.1 ? (day.snow > day.rain * 0.5 ? "Snow at times" : "Rain at times") : skyName(day.air));
export const windName = (wind: number) => forceOf(wind)[1];

export const trendName = (trend: number) => (trend < -3.4 ? "Falling fast" : trend < -0.9 ? "Falling" : trend < 0.9 ? "Steady" : trend < 3.4 ? "Rising" : "Rising fast");
/** What a brass barometer has engraved round it, by what it shows. */
export const engraved = (pressure: number) => (pressure < 984 ? "Stormy" : pressure < 1000 ? "Rain" : pressure < 1017 ? "Change" : pressure < 1031 ? "Fair" : "Very dry");
export const list = (words: readonly string[]) => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
