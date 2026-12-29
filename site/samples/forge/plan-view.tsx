/* Four weeks, written from what the last ones said. What's coming can be moved. What it has changed, it says why. */
import { Badge, Button, Reveal, addDays, cn, still, toast } from "@bisel/react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, TrendingDown, TrendingUp } from "lucide-react";
import { useRef, useState } from "react";

import type { State } from "./act.js";
import { Chain } from "./chain.js";
import { kilos, stackFor } from "./iron.js";
import { liftOf } from "./lifts.js";
import { Load } from "./load.js";
import { PagesLook } from "./look.js";
import { go } from "./place.js";
import { waves, type DayPlanned, type LiftPlanned, type Plan } from "./plan.js";
import { Sleeve } from "./sleeve.js";
import { doing, undo, type Following } from "./store.js";
import { feltLike, hardest, moved, warmth } from "./strength.js";
import { plainDay, shortDay, tonnes } from "./words.js";

export default function PlanView({ state, following }: { state: State; following: Following }) {
  const { plan, history } = following;
  const week = plan.days.find((day) => day.date === state.today)?.week ?? 0;
  const [open, setOpen] = useState<string | null>(null);
  /** On a phone the weeks that are over are put away, but for these. */
  const [shown, setShown] = useState<number[]>([]);
  /** The day under a finger: it's lit in the drawing and in the weeks, whichever of them the finger is on. */
  const [lit, setLit] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const reveal = (slot: string) => {
    const day = plan.days.find((each) => each.slot === slot)!;
    if (day.week < week && !shown.includes(day.week)) setShown([...shown, day.week]);
    setOpen(slot);
    requestAnimationFrame(() => root.current?.querySelector(`[data-slot="${slot}"]`)?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }));
  };
  return (
    <div ref={root} className="forge-page">
      <PagesLook />
      <header className="forge-page-head">
        <div>
          <h1 className="text-display font-semibold">Four weeks</h1>
          <p className="mt-1 text-body text-ink-3">{plainDay(state.start)} to {plainDay(addDays(state.start, 27))}. It changes its mind when you do.</p>
        </div>
        <Chain sessions={history} today={state.today} />
      </header>
      <div className="forge-plan-told">
        <Load plan={plan} start={state.start} lit={lit} onLit={setLit} onOpen={reveal} />
        <Lessons plan={plan} />
      </div>
      <div className="forge-weeks">
        {waves.map((wave, index) => (
          <section key={wave.name} aria-label={`Week ${index + 1}, ${wave.name}`} data-folded={(index < week && !shown.includes(index)) || undefined} className="forge-week">
            <div className="forge-week-head">
              <h2 className="text-title font-semibold">{wave.name}</h2>
              {index === week && <Badge tone="accent">This week</Badge>}
              {index < week && <Button variant="ghost" aria-expanded={shown.includes(index)} className="forge-week-fold" onClick={() => setShown(shown.includes(index) ? shown.filter((each) => each !== index) : [...shown, index])}>{shown.includes(index) ? "Put away" : `${plan.days.filter((day) => day.week === index && day.state === "done").length} of 3 done`}</Button>}
              <p className="col-span-full text-small text-ink-3">{wave.about}</p>
            </div>
            <div className="forge-week-days">
              {plan.days.filter((day) => day.week === index).map((day) => <Day key={day.slot} day={day} state={state} plan={plan} open={open === day.slot} onOpen={() => setOpen(open === day.slot ? null : day.slot)} lit={lit === day.slot} onLit={setLit} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Lessons({ plan: { lessons, days } }: { plan: Plan }) {
  if (!lessons.length) return null;
  return (
    <section aria-label="What it has learnt" className="forge-lessons">
      {lessons.slice(-4).reverse().map(({ slot, lift, by, why }) => {
        const from = days.find((day) => day.slot === slot)!;
        return (
          <p key={slot + lift} className="flex items-start gap-3">
            <span aria-hidden className={cn("-mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", by > 0 ? "bg-accent-soft text-accent-ink" : "bg-surface-3 text-ink-3")}>{by > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}</span>
            <span className="text-small text-ink-2"><span className="font-medium text-ink">{liftOf(lift).name} {by > 0 ? "up" : "down"} {kilos(Math.abs(by))}.</span> {why}, {shortDay(from.date)}.</span>
          </p>
        );
      })}
    </section>
  );
}

const counting = ({ sets }: LiftPlanned) => sets.filter((set) => !set.warm);
/** "4 × 3 at 112.5", and the heavy one said by itself. */
function asked(lift: LiftPlanned): string {
  const sets = counting(lift);
  const top = sets.reduce((most, set) => (set.weight > most.weight ? set : most));
  const plain = sets.filter((set) => set.weight !== top.weight);
  return plain.length ? `${plain.length} × ${plain[0].reps} at ${kilos(plain[0].weight)}, and one at ${kilos(top.weight)} that’s hard` : `${sets.length} × ${top.reps} at ${kilos(top.weight)}, ${feltLike(top.effort).toLowerCase()}`;
}
const briefly = (lift: LiftPlanned) => {
  const sets = counting(lift);
  const [least, most] = [Math.min(...sets.map((set) => set.weight)), Math.max(...sets.map((set) => set.weight))];
  return `${sets.length} × ${sets[0].reps} ${least < most ? "up to" : "at"} ${kilos(most)}`;
};

function Day({ day, state, plan, open, onOpen, lit, onLit }: { day: DayPlanned; state: State; plan: Plan; open: boolean; onOpen: () => void; lit: boolean; onLit: (slot: string | null) => void }) {
  const { session } = day;
  const heavy = Math.max(...(session ? session.sets.filter((set) => set.lift === day.lifts[0].lift) : day.lifts[0].sets).map((set) => set.weight));
  const words = { done: "Done", missed: "Missed", today: state.over ? "Done" : "Today", next: "To come" }[day.state];
  const to = (by: number) => {
    const at = plan.days.findIndex((each) => each.slot === day.slot);
    const date = addDays(day.date, by);
    const [before, after] = [plan.days[at - 1], plan.days[at + 1]];
    return date > state.today && (!before || date > before.date) && (!after || date < after.date) ? date : null;
  };
  const move = (by: number) => {
    const date = to(by);
    if (!date) return;
    doing({ type: "put-off", slot: day.slot, to: date });
    toast(`${day.name} is on ${plainDay(date)}`, { action: { label: "Undo", onSelect: undo } });
  };
  return (
    <article data-state={day.state} data-slot={day.slot} data-lit={lit || undefined} className="forge-day" onPointerEnter={(event) => event.pointerType === "mouse" && onLit(day.slot)} onPointerLeave={() => onLit(null)}>
      <button type="button" aria-expanded={open} className="forge-day-face focus-ring" onClick={onOpen}>
        <Sleeve stack={stackFor(heavy, state.bar).stack} heat={session ? warmth(hardest(session.sets)) : 0} className="forge-day-bar" />
        <span className="min-w-0">
          <span className="block text-caption text-ink-3">{shortDay(day.date)}</span>
          <span className="block truncate text-body font-medium text-ink">{day.name}</span>
          <span className="block truncate text-small text-ink-2 tabular-nums">{session ? `${tonnes(moved(session.sets))}, up to ${kilos(heavy)}` : briefly(day.lifts[0])}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-caption text-ink-3">
          {day.state === "done" && <Check aria-hidden className="size-4 text-ink-2" />}
          <span className={cn(day.state === "today" && "font-medium text-accent-ink", (day.state === "done" || day.state === "next") && "sr-only")}>{words}</span>
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <Reveal open={open}>
        <div className="grid gap-3 px-4 pt-1 pb-4">
          <ul className="grid gap-1.5">
            {day.lifts.map((each) => {
              const done = session?.sets.filter((set) => set.lift === each.lift && !set.warm) ?? [];
              return (
                <li key={each.lift} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 text-small">
                  <span className="truncate font-medium text-ink">{liftOf(each.lift).name}</span>
                  {each.change !== 0 && !session && <span className="text-accent-ink tabular-nums">{each.change > 0 ? "+" : "−"}{kilos(Math.abs(each.change))}</span>}
                  <span className="col-span-full text-ink-3 tabular-nums">{session ? (done.length ? `${done.map((set) => `${kilos(set.weight)} × ${set.reps}`).join(", ")}` : "Left out") : asked(each)}</span>
                </li>
              );
            })}
          </ul>
          {session?.note && <p className="text-small text-ink-2 italic">“{session.note}”</p>}
          {day.state === "today" && <Button variant="primary" size="lg" onClick={() => go("today")}>To the bar</Button>}
          {day.state === "next" && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" icon={<ArrowLeft aria-hidden />} disabled={!to(-1)} onClick={() => move(-1)}>Day earlier</Button>
              <Button size="lg" icon={<ArrowRight aria-hidden />} disabled={!to(1)} onClick={() => move(1)}>Day later</Button>
            </div>
          )}
          {day.state === "missed" && <p className="text-small text-ink-3">Not done, and nothing to catch up. The weights stay where they were.</p>}
        </div>
      </Reveal>
    </article>
  );
}
