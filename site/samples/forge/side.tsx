/* Beside the bar on a desk: the whole page, how this lift has gone, and what to remember about it. A phone never asks for it. */
import { LineChart, Textarea } from "@bisel/react";
import { useMemo } from "react";

import type { State } from "./act.js";
import { kilos } from "./iron.js";
import { liftOf } from "./lifts.js";
import { Sets } from "./sets.js";
import { readings } from "./stats.js";
import { doing, type Following } from "./store.js";
import { tinyDay } from "./words.js";

export default function Side({ state, following: { history, page } }: { state: State; following: Following }) {
  const { lift } = state;
  const all = useMemo(() => readings(history, lift).slice(-26), [history, lift]);
  const last = all.at(-1);
  return (
    <>
      <Sets state={state} page={page} />
      <section aria-label={`${liftOf(lift).name}, lately`} className="grid gap-4">
        {last ? (
          <div>
            <p className="text-small text-ink-3">Good for one at about</p>
            <p className="text-heading font-semibold tabular-nums">{kilos(last.one)} kg</p>
            <LineChart className="mt-2" height={132} zero={false} label={`${liftOf(lift).name}, what it’s good for once, over the last ${all.length} times`} series={[{ name: "For one" }]} data={all.map(({ day, one }) => ({ label: tinyDay(day), values: [one] }))} format={(value) => `${kilos(value)} kg`} />
          </div>
        ) : <p className="text-small text-ink-3">Nothing written down for this lift yet. The line starts with the first set.</p>}
        <label className="grid gap-1.5">
          <span className="text-small text-ink-3">Tell yourself, next time</span>
          <Textarea rows={2} value={state.cues[lift] ?? ""} maxLength={90} placeholder="Knees out. Breathe first." onChange={(event) => doing({ type: "cue", lift, cue: event.target.value })} />
        </label>
      </section>
    </>
  );
}
