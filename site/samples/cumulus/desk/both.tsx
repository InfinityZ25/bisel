import { Ticker } from "@bisel/react";
import { useMemo } from "react";

import { AHEAD } from "../model/ahead.js";
import { DAY, midnight, sunAt } from "../model/heavens.js";
import { apart, townOf, type Town } from "../model/island.js";
import { abs, round } from "../model/maths.js";
import { degrees, difference, list, millimetres, speed, windUnits, type Units } from "../model/say.js";
import { airAt, dayOf, fallenBetween, seesFar } from "../model/weather.js";
import { useShown } from "../show/clock.js";
import { Shaded } from "./room.js";

/** Hours of sun over the two days on the rail. */
const sunny = (town: Town, from: number) => {
  let hours = 0;
  for (let at = from; at < from + AHEAD; at += 0.5) if (sunAt(at).high > 0) hours += 0.5 * Math.max(0, 1 - airAt(town, at).cover * 1.15);
  return round(hours);
};

/** The two towns in figures, and which of them to go to. */
export function Both({ units, className }: { units: Units; className?: string }) {
  const ids = useShown(({ here, there }) => (there ? `${here.town.id} ${there.town.id}` : null));
  // As one line of text, so that the table's only written again when a figure in it changes.
  const figures = useShown(({ here, there }) => (there ? [here, there].flatMap(({ air }) => [degrees(air.temp, units), degrees(air.feels, units), speed(air.wind, units), seesFar(air) < 10 ? seesFar(air).toFixed(1) : String(round(seesFar(air)))]).join(" ") : "")).split(" ");
  const from = useShown((now) => Math.floor(now.from));
  const pair = ids?.split(" ").map((id) => townOf(id)!);
  const days = useMemo(() => pair?.map((town) => ({ rain: fallenBetween(town, from, from + AHEAD), sun: sunny(town, from), most: dayOf(town, midnight(from) + DAY).most, gust: Math.max(dayOf(town, from).gust, dayOf(town, from + DAY).gust) })), [ids, from]);
  if (!pair || !days) return null;
  const rows: [name: string, one: string, other: string][] = [
    ...["Now", "Feels like", `Wind, ${windUnits[units.wind][0]}`, "You see, km"].map((name, index) => [name, figures[index], figures[index + 4]]),
    ["Rain in two days, mm", ...days.map((day) => millimetres(day.rain))],
    ["Sun in two days, hours", ...days.map((day) => String(day.sun))],
  ] as [string, string, string][];
  // What makes for a day out: dry, bright, warm and not blown off your feet, more or less in that order.
  const worth = days.map((day) => day.sun * 1.3 - day.rain * 0.9 + day.most * 0.5 - Math.max(0, day.gust - 45) * 0.12);
  const best = worth[0] >= worth[1] ? 0 : 1;
  const [go, stay] = [days[best], days[1 - best]];
  const reasons = [
    stay.rain - go.rain > 1 && `${millimetres(stay.rain - go.rain)} mm drier`,
    go.sun - stay.sun > 1 && `${go.sun - stay.sun} more hours of sun`,
    go.most - stay.most > 1.4 && `${difference(go.most - stay.most, units)} degrees warmer`,
    stay.gust - go.gust > 14 && "out of the wind",
  ].filter((reason): reason is string => Boolean(reason)).slice(0, 2);
  const even = abs(worth[0] - worth[1]) < 1.5 || !reasons.length;
  return (
    <Shaded className={className}>
      <section aria-label="Side by side" className="cumulus-piece cumulus-both edge bg-surface p-4">
        <div className="min-w-0">
          <p className="text-heading font-semibold text-balance text-ink">{even ? `Nothing in it. Stay in ${pair[0].name}.` : `${best ? "Go to" : "Stay in"} ${pair[best].name}: ${list(reasons)}.`}</p>
          <p className="mt-1 text-small text-ink-3">They’re {round(apart(...(pair as [Town, Town])))} km apart.</p>
        </div>
        <table className="cumulus-table">
          <thead><tr><th scope="col"><span className="sr-only">What</span></th>{pair.map((town) => <th key={town.id} scope="col">{town.name}</th>)}</tr></thead>
          <tbody>{rows.map(([name, one, other]) => <tr key={name}><th scope="row">{name}</th><td><Ticker>{one}</Ticker></td><td><Ticker>{other}</Ticker></td></tr>)}</tbody>
        </table>
      </section>
    </Shaded>
  );
}

