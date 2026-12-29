import { cn, Glide } from "@bisel/react";
import { useEffect, useMemo, useRef } from "react";

import { DAY, midnight } from "../model/heavens.js";
import { townOf, type Town } from "../model/island.js";
import { max, min } from "../model/maths.js";
import { dayName, dayWeather, degrees, millimetres, shortDate, type Units } from "../model/say.js";
import { dayOf, type Day } from "../model/weather.js";
import { goToDay, useShown } from "../show/clock.js";
import { askStill } from "../window/stills.js";
import { Shaded } from "./room.js";
import { lookUp } from "./scroll.js";

function Still({ town, at }: { town: Town; at: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => askStill(canvas.current!, town, at), [town, at]);
  return <canvas ref={canvas} aria-hidden />;
}

/** Ten small windows, one a day. Press one and the large one is there. */
export function Days({ units, className }: { units: Units; className?: string }) {
  const town = townOf(useShown(({ here }) => here.town.id))!;
  const today = useShown(({ now }) => midnight(now));
  const chosen = useShown(({ at }) => midnight(at));
  const days = useMemo(() => Array.from({ length: 10 }, (_, index) => dayOf(town, today + index * DAY)), [town, today]);
  const [low, high] = [min(...days.map(({ least }) => least)), max(...days.map(({ most }) => most))];
  const place = (temp: number) => ((temp - low) / max(1, high - low)) * 100;
  /** After a week the same weekday comes round again. */
  const named = (start: number) => (start - today < 7 * DAY ? dayName(start, today) : shortDate(start));
  const label = (day: Day) => `${named(day.start)}: ${dayWeather(day).toLowerCase()}, ${degrees(day.least, units)} to ${degrees(day.most, units)}, ${day.rain < 0.2 ? "dry" : `${millimetres(day.rain)} millimetres`}`;
  return (
    <Shaded className={className}>
      <section aria-label="Ten days" className="cumulus-piece edge bg-surface">
        <h2 className="px-4 pt-3.5 text-small font-medium text-ink-2">Ten days</h2>
        <div className="relative">
        <Glide watch={chosen} className="raised cumulus-chosen" />
        <ol className="cumulus-days">
          {days.map((day) => (
            <li key={day.start}>
              <button type="button" aria-pressed={chosen === day.start} data-selected={chosen === day.start || undefined} onClick={() => { goToDay(day.start, day.typical); lookUp(); }} className={cn("focus-ring press-wide", chosen === day.start && "chosen raised")}>
                <span className="sr-only">{label(day)}</span>
                <b aria-hidden>{named(day.start)}</b>
                <span aria-hidden className="view"><Still town={town} at={day.typical} /></span>
                <span aria-hidden className="said">{dayWeather(day)}</span>
                <span aria-hidden className="range"><i>{degrees(day.least, units)}</i><span><span style={{ left: `${place(day.least)}%`, right: `${100 - place(day.most)}%` }} /></span><b>{degrees(day.most, units)}</b></span>
                <span aria-hidden className="wet">{day.rain < 0.2 ? "Dry" : `${millimetres(day.rain)} mm`}</span>
              </button>
            </li>
          ))}
        </ol>
        </div>
      </section>
    </Shaded>
  );
}
