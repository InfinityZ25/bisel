/* A year of days, each as hot as it was hard. A finger goes over it and reads. */
import { touch, type DateString } from "@bisel/react";
import { memo, useMemo, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";

import { calendar } from "./body.js";
import { heatColor } from "./fire.js";
import { nameOf } from "./stats.js";
import { hardest, moved, warmth, type Session } from "./strength.js";
import { longDay, month, tonnes } from "./words.js";

const [CELL, GAP] = [10, 2.5];
const PITCH = CELL + GAP;
/** For the names of the months, which are written over it by the page: letters in a picture grow and shrink with it. */
const TOP = 12;

const HIGH = TOP + 7 * PITCH - GAP;
/** Between the two halves of a year. */
const APART = 8;
type Weeks = ReturnType<typeof calendar>;
const spot = (index: number, per: number) => {
  const week = Math.floor(index / 7);
  return { x: (week % per) * PITCH, y: Math.floor(week / per) * (HIGH + APART) + TOP + (index % 7) * PITCH };
};

/** How hot a day is: how hard its hardest set was, and a little of how much there was. */
const heatOf = (session: Session) => Math.min(0.96, Math.max(0.3, 0.2 + (warmth(hardest(session.sets)) - 0.5) * 1.1 + Math.min(1, moved(session.sets) / 7000) * 0.24));

/** So many weeks to a row, and one row or two. On a phone the year is folded in half. */
export function YearMap({ sessions, today, chosen, onChoose, rows }: { sessions: readonly Session[]; today: DateString; chosen: DateString; onChoose: (day: DateString) => void; rows: 1 | 2 }) {
  const weeks = useMemo(() => calendar(sessions, today, rows === 1 ? 53 : 52), [sessions, today, rows]);
  const per = Math.ceil(weeks.length / rows);
  const flat = useMemo(() => weeks.flat(), [weeks]);
  const last = flat.findIndex(({ day }) => day === today);
  const at = Math.max(0, flat.findIndex(({ day }) => day === chosen));
  const picture = useRef<SVGSVGElement>(null);
  const [reading, setReading] = useState(false);
  const wide = per * PITCH - GAP;
  const choose = (index: number) => {
    const next = Math.min(last, Math.max(0, index));
    if (next === at) return;
    onChoose(flat[next].day);
    if (flat[next].session) touch("tick");
  };
  const read = (event: PointerEvent) => {
    const box = picture.current!.getBoundingClientRect();
    const scale = box.width / wide;
    const [x, y] = [(event.clientX - box.left) / scale, (event.clientY - box.top) / scale];
    const row = Math.min(rows - 1, Math.max(0, Math.floor(y / (HIGH + APART))));
    const [week, day] = [Math.floor(x / PITCH), Math.floor((y - row * (HIGH + APART) - TOP) / PITCH)];
    choose((row * per + Math.min(per - 1, Math.max(0, week))) * 7 + Math.min(6, Math.max(0, day)));
  };
  const steer = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, PageUp: -28, PageDown: 28, Home: -at, End: last - at }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    choose(at + by);
  };
  const { session } = flat[at];
  const { x, y } = spot(at, per);
  const high = rows * HIGH + (rows - 1) * APART;
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Day of the year"
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={at}
      aria-valuetext={`${longDay(flat[at].day)}: ${session ? `${nameOf(session)}, ${tonnes(moved(session.sets))}` : "rest"}`}
      data-reading={reading || undefined}
      className="forge-year focus-ring"
      onKeyDown={steer}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setReading(true);
        read(event);
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && read(event)}
      onPointerUp={() => setReading(false)}
      onPointerCancel={() => setReading(false)}
    >
      {monthsOf(weeks, per).map(({ index, name }) => <span key={index} aria-hidden className="forge-year-month text-micro" style={{ insetInlineStart: `${((index % per) / per) * 100}%`, bottom: `${(1 - (spot(index * 7, per).y - 3) / high) * 100}%` }}>{name.slice(0, 3)}</span>)}
      <svg ref={picture} aria-hidden viewBox={`0 0 ${wide} ${high}`} className="block w-full overflow-visible">
        <Days weeks={weeks} per={per} last={last} />
        <rect x={x - 1.75} y={y - 1.75} width={CELL + 3.5} height={CELL + 3.5} rx="4" className="forge-year-here" />
      </svg>
    </div>
  );
}

/** A month is named over the week it begins in, if there's room before the next. */
const monthsOf = (weeks: Weeks, per: number) => weeks.flatMap((week, index) => (index && month(week[0].day) === month(weeks[index - 1][0].day) ? [] : [{ index, name: month(week[0].day) }])).filter(({ index }, at, all) => (all[at + 1]?.index ?? Infinity) - index > 2 && index % per < per - 1);

/** They don't change while someone reads them. */
const Days = memo(function Days({ weeks, per, last }: { weeks: Weeks; per: number; last: number }) {
  return (
    <>
      {weeks.flat().slice(0, last + 1).map(({ day, session }, index) => {
        const { x, y } = spot(index, per);
        return <rect key={day} x={x} y={y} width={CELL} height={CELL} rx="2.5" className="forge-year-day" style={session ? { fill: heatColor(heatOf(session)) } : undefined} />;
      })}
    </>
  );
});
