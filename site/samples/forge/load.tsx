/* Four weeks of one lift: what's asked for, and over it what was done, as hot as it was hard. A point is a day, and pressing it opens that day below. */
import { Segmented } from "@bisel/react";
import { useState, type CSSProperties } from "react";

import { heatColor } from "./fire.js";
import { kilos } from "./iron.js";
import { big, liftOf, type LiftId } from "./lifts.js";
import { waves, type DayPlanned, type Plan } from "./plan.js";
import { feltLike, warmth, type SetDone } from "./strength.js";
import { shortDay } from "./words.js";

const short: Partial<Record<LiftId, string>> = { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" };
const heaviest = <T extends { weight: number; warm?: boolean }>(sets: readonly T[]): T | undefined => sets.filter((set) => !set.warm).reduce<T | undefined>((most, set) => (!most || set.weight > most.weight ? set : most), undefined);

type Point = { day: DayPlanned; at: number; asked: { weight: number; reps: number; effort: number }; done?: SetDone };
function pointsOf(plan: Plan, start: string, lift: LiftId): Point[] {
  return plan.days.flatMap((day) => {
    const asked = heaviest(day.lifts.find((each) => each.lift === lift)?.sets ?? []);
    if (!asked) return [];
    const gone = Math.min(27, Math.max(0, Math.round((Date.parse(day.date) - Date.parse(start)) / 864e5)));
    // A Monday stands clear of the line its week begins with.
    return [{ day, asked, at: (Math.floor(gone / 7) + ((gone % 7) + 1.4) / 8) / 4, done: heaviest(day.session?.sets.filter((set) => set.lift === lift) ?? []) }];
  });
}

/** `lit` is the day somebody has under a finger, here or below. */
export function Load({ plan, start, lit, onLit, onOpen }: { plan: Plan; start: string; lit: string | null; onLit: (slot: string | null) => void; onOpen: (slot: string) => void }) {
  const [lift, setLift] = useState<LiftId>("squat");
  const points = pointsOf(plan, start, lift);
  const all = points.flatMap(({ asked, done }) => (done ? [asked.weight, done.weight] : [asked.weight]));
  const [least, most] = [Math.min(...all), Math.max(...all)];
  const span = Math.max(10, most - least);
  /** In parts of the height, from the bottom. The light week doesn't lie on the floor. */
  const up = (weight: number) => 0.14 + 0.66 * ((weight - least) / span);
  const told = points.find(({ day }) => day.slot === lit) ?? points.findLast(({ done }) => done) ?? points[0];
  const spot = (at: number, weight: number) => `${(at * 100).toFixed(2)} ${((1 - up(weight)) * 100).toFixed(2)}`;
  const line = (points: string[]) => (points.length > 1 ? `M${points.join("L")}` : "");
  const top = points.findLast(({ asked, done }) => Math.max(asked.weight, done?.weight ?? 0) === most);
  return (
    <section aria-label="Asked for and done" className="forge-card forge-load">
      <Segmented full label="Lift" size="lg" value={lift} options={big.map((lift) => ({ value: lift, label: short[lift] ?? liftOf(lift).name }))} onValueChange={setLift} />
      <p className="forge-load-told text-small text-ink-3">
        <span className="font-medium text-ink">{shortDay(told.day.date)}.</span>{" "}
        {told.done
          ? <><span className="text-ink-2 tabular-nums">{told.done.reps} at {kilos(told.done.weight)}, {feltLike(told.done.effort).toLowerCase()}.</span> {told.done.weight === told.asked.weight && told.done.reps >= told.asked.reps ? "As asked." : <span className="tabular-nums">Asked for {told.asked.reps} at {kilos(told.asked.weight)}.</span>}</>
          : <span className="tabular-nums">{told.day.state === "missed" ? "Left out. It was " : "Asks for "}{told.asked.reps} at {kilos(told.asked.weight)}, {feltLike(told.asked.effort).toLowerCase()}.</span>}
      </p>
      <div className="forge-load-room" onPointerLeave={() => onLit(null)}>
        {waves.map((wave, index) => <span key={wave.name} aria-hidden className="forge-load-week text-micro" style={{ insetInlineStart: `${index * 25}%` }}>{wave.name}</span>)}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="forge-load-lines">
          <path d={line(points.map(({ at, asked }) => spot(at, asked.weight)))} className="forge-load-asked" />
          <path d={line(points.flatMap(({ at, done }) => (done ? [spot(at, done.weight)] : [])))} className="forge-load-done" />
        </svg>
        {points.map((point, index) => {
          const { day, at, asked, done } = point;
          const [before, after] = [points[index - 1]?.at ?? -at, points[index + 1]?.at ?? 2 - at];
          const [from, to] = [(before + at) / 2, (at + after) / 2];
          const high = up(done?.weight ?? asked.weight);
          return (
            <button
              key={day.slot}
              type="button"
              data-lit={told === point || undefined}
              data-state={day.state}
              aria-label={`${day.name}, ${shortDay(day.date)}. Asked for ${asked.reps} at ${kilos(asked.weight)}. ${done ? `Done: ${done.reps} at ${kilos(done.weight)}, ${feltLike(done.effort).toLowerCase()}` : day.state === "missed" ? "Left out" : "To come"}`}
              className="forge-load-day focus-ring-inset"
              style={{ insetInlineStart: `${from * 100}%`, width: `${(to - from) * 100}%`, "--at": `${((at - from) / (to - from)) * 100}%` } as CSSProperties}
              onPointerEnter={() => onLit(day.slot)}
              onFocus={() => onLit(day.slot)}
              onBlur={() => onLit(null)}
              onClick={() => onOpen(day.slot)}
            >
              {(!done || done.weight !== asked.weight) && <span className="forge-load-ring" style={{ bottom: `${up(asked.weight) * 100}%` }} />}
              {done && <span className="forge-load-dot" style={{ bottom: `${up(done.weight) * 100}%`, "--hot": heatColor(0.32 + warmth(done.effort) * 0.6) } as CSSProperties} />}
              {(told === point || top === point) && <span className="forge-load-name text-micro" style={{ bottom: `${high * 100}%` }}>{kilos(done?.weight ?? asked.weight)}</span>}
            </button>
          );
        })}
      </div>
      <p aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-3"><span className="flex items-center gap-1.5"><span className="forge-load-ring" />Asked for</span><span className="flex items-center gap-1.5"><span className="forge-load-dot" style={{ "--hot": heatColor(0.42) } as CSSProperties} /><span className="forge-load-dot -ms-1" style={{ "--hot": heatColor(0.88) } as CSSProperties} />Done, and how hard it was</span></p>
    </section>
  );
}
