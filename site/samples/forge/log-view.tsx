/* Everything there has been: a year to put a finger on, four lines to follow, and what still stands. */
import { Button, EmptyState, LineChart, Panel, Segmented, addDays, cn, type DateString } from "@bisel/react";
import { Flame, NotebookPen } from "lucide-react";
import { useMemo, useState } from "react";

import type { State } from "./act.js";
import { Chain } from "./chain.js";
import { kilos, stackFor } from "./iron.js";
import { big, liftOf, type LiftId } from "./lifts.js";
import { PagesLook } from "./look.js";
import { useMedia } from "./media.js";
import { go } from "./place.js";
import { Sleeve } from "./sleeve.js";
import { nameOf, readings, records, standing, waveOf } from "./stats.js";
import type { Following } from "./store.js";
import { feltLike, hardest, moved, warmth, type Session } from "./strength.js";
import { longDay, many, plainDay, shortDay, tinyDay, tonnes } from "./words.js";
import { YearMap } from "./year-map.js";

export default function LogView({ state, following: { history } }: { state: State; following: Following }) {
  const narrow = useMedia("(max-width: 47.99rem)", true);
  const last = history.at(-1);
  const [day, setDay] = useState<DateString>(last?.day ?? state.today);
  const [open, setOpen] = useState<Session | null>(null);
  if (!last)
    return (
      <div className="forge-page">
        <PagesLook />
        <EmptyState className="my-auto" icon={<NotebookPen />} title="Nothing yet, which is how all of them began" action={<Button variant="primary" size="lg" onClick={() => go("today")}>To the bar</Button>}>Finish a session and it’s here, a little warm.</EmptyState>
      </div>
    );
  const session = history.find((each) => each.day === day) ?? null;
  const since = addDays(state.today, -364);
  const year = history.filter((each) => each.day >= since);
  return (
    <div className="forge-page">
      <PagesLook />
      <header className="forge-page-head">
        <div>
          <h1 className="text-display font-semibold">{tonnes(year.reduce((sum, { sets }) => sum + moved(sets), 0))}</h1>
          <p className="mt-1 text-body text-ink-3">moved in a year, over {many(year.length, "session")}. Nobody asked you to.</p>
        </div>
        <Chain sessions={history} today={state.today} />
      </header>
      <section aria-label="The year" className="forge-card forge-year-card">
        <YearMap sessions={history} today={state.today} chosen={day} onChoose={setDay} rows={narrow ? 2 : 1} />
        <div className="forge-year-told">
          <p className="min-w-0 flex-1 text-small text-ink-2"><span className="block text-body font-medium text-ink">{longDay(day)}</span>{session ? <span className="tabular-nums">{nameOf(session)}, {tonnes(moved(session.sets))}, {feltLike(hardest(session.sets)).toLowerCase()} at the hardest</span> : day === state.today ? "Today isn’t over." : "Rest. It counts too."}</p>
          {session && <Button size="lg" onClick={() => setOpen(session)}>Look</Button>}
        </div>
      </section>
      <div className="forge-log">
        <Lines history={history} />
        <Standing history={history} />
        <Sessions history={history} onOpen={setOpen} />
      </div>
      <Panel dismissible open={open !== null} onClose={() => setOpen(null)} eyebrow={open && longDay(open.day)} title={open ? nameOf(open) : ""} context={open && [waveOf(open), tonnes(moved(open.sets)), many(open.minutes, "minute")].filter(Boolean).join(", ")}>
        {open && <SessionPage session={open} bar={state.bar} />}
      </Panel>
    </div>
  );
}

function Lines({ history }: { history: readonly Session[] }) {
  const [lift, setLift] = useState<LiftId>("squat");
  const [at, setAt] = useState<number | null>(null);
  const all = useMemo(() => readings(history, lift), [history, lift]);
  const now = all[at ?? all.length - 1];
  const from = all[0];
  return (
    <section aria-label="How it has gone" className="forge-card grid content-start gap-4">
      <Segmented full label="Lift" size="lg" value={lift} options={big.map((lift) => ({ value: lift, label: { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" }[lift as string]! }))} onValueChange={(next) => {
        setAt(null);
        setLift(next);
      }} />
      {now ? (
        <>
          <div className="flex items-end justify-between gap-4">
            <p><span className="block text-display font-semibold tabular-nums">{kilos(now.one)} kg</span><span className="text-small text-ink-3">for one, going by {kilos(now.set.weight)} × {now.set.reps} on {plainDay(now.day)}</span></p>
            {at === null && all.length > 1 && <p className="shrink-0 text-end text-small text-ink-3"><span className="block text-title font-semibold text-ink tabular-nums">{now.one >= from.one ? "+" : "−"}{kilos(Math.abs(now.one - from.one))}</span>since {tinyDay(from.day)}</p>}
          </div>
          <LineChart card={false} height={190} zero={false} label={`${liftOf(lift).name}: from ${kilos(from.one)} to ${kilos(all[all.length - 1].one)} kilos for one`} series={[{ name: "For one" }]} data={all.map(({ day, one }) => ({ label: tinyDay(day), values: [one] }))} format={(value) => `${kilos(value)}`} onRead={(reading) => setAt(reading?.at ?? null)} />
        </>
      ) : <EmptyState size="sm" title="No line yet">It takes two sessions to draw one.</EmptyState>}
    </section>
  );
}

function Standing({ history }: { history: readonly Session[] }) {
  const best = standing(history);
  const lately = useMemo(() => records(history), [history]);
  return (
    <section aria-label="What stands" className="forge-card">
      <h2 className="text-title font-semibold">What stands</h2>
      <ul className="mt-2 grid">
        {big.map((lift) => {
          const set = best[lift];
          return (
            <li key={lift} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line last:border-0">
              <span><span className="block truncate text-body font-medium">{liftOf(lift).name}</span><span className="text-small text-ink-3">{set ? shortDay(set.day) : "Nothing yet"}</span></span>
              {set && <span className="text-heading font-semibold tabular-nums">{kilos(set.weight)}<span className="text-body font-normal text-ink-3"> × {set.reps}</span></span>}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-small text-ink-3">{lately.length ? `${many(lately.length, "record")} fell in the year. The last was ${liftOf(lately[0].set.lift).name.toLowerCase()}, ${kilos(lately[0].set.weight)} × ${lately[0].set.reps}, ${plainDay(lately[0].day)}.` : "No records yet. The first weeks don’t count: everything’s a best in those."}</p>
    </section>
  );
}

const SOME = 6;
function Sessions({ history, onOpen }: { history: readonly Session[]; onOpen: (session: Session) => void }) {
  const [shown, setShown] = useState(SOME);
  const last = useMemo(() => history.toReversed(), [history]);
  return (
    <section aria-label="Sessions" className="forge-card">
      <h2 className="text-title font-semibold">Sessions</h2>
      <ul className="mt-1 grid grid-cols-[minmax(0,1fr)]">
        {last.slice(0, shown).map((session) => {
          const record = session.sets.some((set) => set.record);
          return (
            <li key={session.day} className="border-b border-line last:border-0">
              <button type="button" className="forge-session focus-ring-inset" onClick={() => onOpen(session)}>
                <span className="w-14 shrink-0"><Sleeve stack={stackFor(Math.max(...session.sets.map((set) => set.weight)), 20).stack} heat={warmth(hardest(session.sets))} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-body font-medium text-ink">{nameOf(session)}</span><span className="block truncate text-small text-ink-3">{session.note ?? shortDay(session.day)}</span></span>
                {record && <Flame aria-label="With a record" className="size-4 shrink-0 text-accent-ink" fill="currentColor" />}
                <span className="shrink-0 text-end text-small text-ink-2 tabular-nums">{tonnes(moved(session.sets))}{session.note && <span className="block text-ink-3">{tinyDay(session.day)}</span>}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown < last.length && <Button size="lg" className="mt-3 w-full" onClick={() => setShown(shown + 12)}>Further back</Button>}
    </section>
  );
}

function SessionPage({ session, bar }: { session: Session; bar: number }) {
  const lifts = [...new Set(session.sets.map((set) => set.lift))];
  return (
    <>
      {session.note && <p className="text-body text-ink-2 italic">“{session.note}”</p>}
      {lifts.map((lift) => {
        const sets = session.sets.filter((set) => set.lift === lift && !set.warm);
        if (!sets.length) return null;
        return (
          <section key={lift}>
            <h3 className="text-body font-semibold">{liftOf(lift).name}</h3>
            <ul className="mt-1 grid grid-cols-[minmax(0,1fr)]">
              {sets.map((set, index) => (
                <li key={index} className="flex min-h-11 items-center gap-4">
                  <span className="w-11 shrink-0"><Sleeve stack={stackFor(set.weight, bar).stack} heat={warmth(set.effort)} /></span>
                  <span className="w-28 text-body font-medium tabular-nums">{kilos(set.weight)}<span className="text-ink-3"> × </span>{set.reps}</span>
                  <span className={cn("text-small text-ink-3", set.record && "text-accent-ink")}>{set.record ? "The best yet, that day" : feltLike(set.effort)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
