/* Said in more than one place. */
import { formatDate, type DateString } from "@bisel/react";

import { kilos, listed, totalOf } from "./iron.js";

export const totalOfWords = (stack: readonly number[], bar: number) => (stack.length ? `${kilos(totalOf(stack, bar))} kilos on the bar: ${listed(stack.map(kilos))} on each side` : `An empty bar, ${kilos(bar)} kilos`);
export const longDay = (day: DateString) => formatDate(day, "en-GB", { weekday: "long", day: "numeric", month: "long" });
export const shortDay = (day: DateString) => formatDate(day, "en-GB", { weekday: "short", day: "numeric", month: "short" });
export const plainDay = (day: DateString) => formatDate(day, "en-GB", { day: "numeric", month: "long" });
export const month = (day: DateString) => formatDate(day, "en-GB", { month: "long" });
/** 12,340 kg is 12.3 tonnes. */
export const tonnes = (weight: number) => (weight >= 100_000 ? `${Math.round(weight / 1000)} t` : weight >= 10_000 ? `${(weight / 1000).toFixed(1)} t` : `${Math.round(weight).toLocaleString("en-GB")} kg`);
export const many = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;

/** "Put on 5 a side." What there is to do to the bar, as somebody would say it across the room. */
export function loadWords({ off, on, weight }: { off: readonly number[]; on: readonly number[]; weight: number }, asked: number): string {
  const near = weight === asked ? "" : `No ${kilos(asked)} with these plates. `;
  if (!off.length && !on.length) return near || "It’s on the bar already.";
  const parts = [off.length && `take off ${listed(off.map(kilos))}`, on.length && `put on ${listed(on.map(kilos))}`].filter(Boolean).join(", ");
  return `${near}${parts[0].toUpperCase()}${parts.slice(1)} a side${near && `, for ${kilos(weight)}`}.`;
}
export const weekday = (day: DateString) => formatDate(day, "en-GB", { weekday: "long" });
export const tinyDay = (day: DateString) => formatDate(day, "en-GB", { day: "numeric", month: "short" });
