/* Today's page: every lift, what's asked for and what was done. What was written down wrong is put right here. */
import { IconButton, NumberStepper, Reveal, SwipeRow, cn } from "@bisel/react";
import { Flame, Trash2 } from "lucide-react";
import { useState } from "react";

import type { State } from "./act.js";
import { Dot } from "./dot.js";
import { kilos } from "./iron.js";
import { liftOf, type LiftId } from "./lifts.js";
import type { DayPlanned, SetPlanned } from "./plan.js";
import { doing } from "./store.js";
import { feltLike, type SetDone } from "./strength.js";
import { many } from "./words.js";

type Row = { index: number; set: SetDone } | { index: null; set: SetPlanned };
/** The lifts of the page, and after them whatever else was done. Of each, what was done and then what's left. */
function groups(state: State, page: DayPlanned | null) {
  const planned = page?.lifts ?? [];
  const also = [...new Set([...state.done.map((set) => set.lift), state.lift])].filter((lift) => !planned.some((each) => each.lift === lift));
  return [...planned, ...also.map((lift) => ({ lift, sets: [] as SetPlanned[], change: 0 }))].map(({ lift, sets }) => {
    const done = state.done.flatMap((set, index) => (set.lift === lift ? [{ index, set }] : []));
    return { lift, done, rows: [...done, ...sets.slice(done.length).map((set) => ({ index: null, set }))] as Row[], asked: sets };
  });
}

/** "3 × 6 at 75, two left" */
function inShort(rows: Row[]) {
  const left = rows.flatMap(({ index, set }) => (index === null && !set.warm ? [set] : []));
  if (!left.length) return "";
  const [least, most] = [Math.min(...left.map(({ weight }) => weight)), Math.max(...left.map(({ weight }) => weight))];
  return `${left.length} × ${left[0].reps} ${least < most ? "up to" : "at"} ${kilos(most)}, ${feltLike(left[0].effort).toLowerCase()}`;
}

export function Sets({ state, page, onPicked, className }: { state: State; page: DayPlanned | null; onPicked?: () => void; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-3", className)}>
      {groups(state, page).map(({ lift, done, rows, asked }) => {
        const here = lift === state.lift && !state.over;
        return (
          <section key={lift} aria-label={liftOf(lift).name}>
            <button type="button" aria-pressed={here} className="forge-lift focus-ring" onClick={() => {
              doing({ type: "lift", lift: lift as LiftId });
              onPicked?.();
            }}>
              <span className="min-w-0 truncate text-body font-medium text-ink">{liftOf(lift).name}</span>
              <span className={cn("ms-auto shrink-0 text-small tabular-nums", here ? "text-accent-ink" : "text-ink-3")}>{here ? "On now" : done.length >= asked.length && done.length ? "Done" : many(asked.length - done.length, "set to go", "sets to go")}</span>
            </button>
            {!here && !state.over && rows.some(({ index }) => index === null) && <p className="-mt-2 pb-1 text-small text-ink-3 tabular-nums">{inShort(rows)}</p>}
            <ol className="grid">
              {rows.some(({ set, index }) => set.warm && (here || index !== null)) && <Warm rows={rows} now={here ? done.length : -1} />}
              {rows.map(({ index, set }, at) => {
                // What's planned for a lift that isn't on now is one line under its name.
                if (set.warm || (index === null && !here)) return null;
                const now = here && index === null && at === done.length;
                const line = (
                  <>
                    <Dot set={set} now={now} />
                    <span className="w-24 text-body tabular-nums"><span className="font-medium">{kilos(set.weight)}</span><span className="text-ink-3"> × </span>{set.reps}</span>
                    <span className="min-w-0 truncate text-small text-ink-3">{feltLike(set.effort)}</span>
                    {"record" in set && set.record && <Flame aria-label="Best yet" className={cn("ms-auto size-4 shrink-0 text-accent-ink", open === index && "me-11")} fill="currentColor" />}
                  </>
                );
                if (index === null) return <li key={at} data-now={now || undefined} className="forge-set text-ink-3">{line}</li>;
                return (
                  <li key={at} data-open={open === index || undefined} className="forge-row relative">
                    <SwipeRow name={`${kilos(set.weight)} × ${set.reps}`} actions={[{ label: "Delete", icon: <Trash2 aria-hidden />, tone: "bad", away: true, onSelect: () => doing({ type: "drop", index }) }]}>
                      <button type="button" aria-expanded={open === index} onClick={() => setOpen(open === index ? null : index)} className="forge-set focus-ring-inset cursor-pointer text-ink">{line}</button>
                    </SwipeRow>
                    {open === index && <IconButton label="Delete this set" variant="ghost" className="absolute end-0 top-0" onClick={() => {
                      setOpen(null);
                      doing({ type: "drop", index });
                    }}><Trash2 aria-hidden /></IconButton>}
                    <Reveal open={open === index}><Change set={set} index={index} /></Reveal>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** They count for nothing, so they have one line between them. */
function Warm({ rows, now }: { rows: Row[]; now: number }) {
  return (
    <li className="forge-set">
      <Dot set={rows[0].set} now={now === 0} />
      <span className="text-small text-ink-3 tabular-nums"><span className="sr-only">Warm-up: </span>{rows.map(({ index, set }, at) => set.warm && <span key={at} className={at === now ? "font-medium text-accent-ink" : index === null ? undefined : "text-ink-2"}>{at > 0 && ", "}{kilos(set.weight)} × {set.reps}</span>)}</span>
    </li>
  );
}

/** The two numbers in it, side by side on whatever is wide enough for a sheet. What they are is said over them, so that they fit. */
function Change({ set, index }: { set: SetDone; index: number }) {
  return (
    <div className="forge-change">
      <span aria-hidden className="text-caption text-ink-3">kg</span>
      <span aria-hidden className="text-caption text-ink-3">reps</span>
      <NumberStepper aria-label="Weight, in kilos" min={0} max={400} step={2.5} value={set.weight} format={kilos} onValueChange={(weight) => doing({ type: "change", index, set: { weight } })} className="w-full" />
      <NumberStepper aria-label="Reps" min={0} max={30} value={set.reps} onValueChange={(reps) => doing({ type: "change", index, set: { reps } })} className="w-full" />
    </div>
  );
}
