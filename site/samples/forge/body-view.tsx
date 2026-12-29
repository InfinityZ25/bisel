/* What was worked, and how much of it is still in there. It cools by the day, and tomorrow can be looked at already. */
import { Slider, addDays, cn } from "@bisel/react";
import { useMemo, useState } from "react";

import type { State } from "./act.js";
import { FRESH, wornOn, type Worn } from "./body.js";
import { Figure } from "./figure.js";
import { heatColor } from "./fire.js";
import { listed } from "./iron.js";
import { allMuscles, liftOf, muscles, type Muscle } from "./lifts.js";
import { PagesLook } from "./look.js";
import type { Following } from "./store.js";
import type { Session } from "./strength.js";
import { longDay, many, weekday } from "./words.js";

const [BACK, ON] = [6, 7];
/** Fresh is iron, with a little left in it perhaps. From there it goes up as iron does. */
const heatOf = ({ warm }: Worn) => (warm < 0.05 ? 0 : warm < FRESH ? warm * 0.4 : 0.2 + (warm - FRESH) * 1.1);
const howIs = ({ warm }: Worn) => (warm < FRESH ? "Fresh" : warm < 0.5 ? "Warm" : warm < 0.72 ? "Hot" : "Leave it alone");

export default function BodyView({ state, following: { history } }: { state: State; following: Following }) {
  const [by, setBy] = useState(0);
  const [chosen, setChosen] = useState<Muscle | null>(null);
  const day = addDays(state.today, by);
  const all = useMemo<readonly Session[]>(() => (state.over || !state.done.length ? history : [...history, { day: state.today, sets: state.done, minutes: 0 }]), [history, state.over, state.done, state.today]);
  const worn = useMemo(() => wornOn(all, day), [all, day]);
  const heat = Object.fromEntries(allMuscles.map((muscle) => [muscle, heatOf(worn[muscle])])) as Record<Muscle, number>;
  const order = allMuscles.toSorted((a, b) => worn[b].warm - worn[a].warm);
  const shown = chosen ?? order[0];
  const word = by === 0 ? "Today" : by === 1 ? "Tomorrow" : by === -1 ? "Yesterday" : weekday(day);
  const fresh = allMuscles.filter((muscle) => worn[muscle].warm < FRESH).length;
  return (
    <div className="forge-page forge-body">
      <PagesLook />
      <h1 className="sr-only">Body</h1>
      <Figure heat={heat} chosen={shown} onChoose={(muscle) => setChosen(muscle === chosen ? null : muscle)} />
      <div className="forge-body-side">
        <div>
          <p className="flex items-baseline justify-between gap-3"><span className="text-heading font-semibold">{word}</span><span className="text-small text-ink-3">{fresh === allMuscles.length ? "All of you is fresh" : `${fresh} of ${allMuscles.length} fresh`}</span></p>
          <Slider aria-label="Day" className="mt-2" min={-BACK} max={ON} origin={0} value={by} onValueChange={setBy} format={(by) => longDay(addDays(state.today, by))} />
          <p className="flex justify-between text-caption text-ink-3"><span>Last week</span><span>{by > 0 ? "If you did nothing until then" : "Next week"}</span></p>
        </div>
        <About muscle={shown} worn={worn[shown]} sessions={all} day={day} />
        <ul aria-label="By muscle" className="forge-muscles">
          {order.map((muscle) => {
            const { warm, ready } = worn[muscle];
            return (
              <li key={muscle}>
                <button type="button" aria-pressed={shown === muscle} className="forge-muscle-row focus-ring-inset" onClick={() => setChosen(muscle)}>
                  <span className="w-22 shrink-0 truncate text-small font-medium text-ink">{muscles[muscle].name}</span>
                  <span aria-hidden className="forge-muscle-bar"><span style={{ scale: `${Math.max(0.015, warm)} 1`, backgroundColor: heatColor(Math.max(0.3, heatOf(worn[muscle]))) }} /></span>
                  <span className={cn("w-23 shrink-0 text-end text-small", warm < FRESH ? "text-ink-3" : "text-ink-2")}>{ready ? weekday(ready) : "Fresh"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function About({ muscle, worn, sessions, day }: { muscle: Muscle; worn: Worn; sessions: readonly Session[]; day: string }) {
  const from = addDays(day as never, -7);
  const by = [...new Set(sessions.filter((session) => session.day > from && session.day <= day).flatMap(({ sets }) => sets.filter((set) => !set.warm && (liftOf(set.lift).works[muscle] ?? 0) >= 0.4).map((set) => set.lift)))];
  return (
    <section aria-live="polite" className="forge-about">
      <p className="text-title font-semibold">{muscles[muscle].name}<span className="font-normal text-ink-3">. {howIs(worn)}{worn.ready && `, until ${weekday(worn.ready)}`}</span></p>
      <p className="mt-1 text-small text-ink-2">{by.length ? `${listed(by.map((lift) => liftOf(lift).name))} did this. ${worn.sets ? `About ${many(worn.sets, "hard set")} in seven days.` : ""}` : "Nothing has asked anything of them for a week."}</p>
    </section>
  );
}
