/* The end of a day: its lifts in a line each, and then the link it adds to the chain. */
import { Button } from "@bisel/react";
import { Flame } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { State } from "./act.js";
import type { Anvil } from "./bench.js";
import { KEEPS, chainOf } from "./body.js";
import { Dot } from "./dot.js";
import { kilos } from "./iron.js";
import { liftOf } from "./lifts.js";
import { Links } from "./links.js";
import { PagesLook } from "./look.js";
import { moved, type Session } from "./strength.js";
import { many, tonnes, weekday } from "./words.js";

/** Everything's written down, so there's nothing to turn or slide any more. */
export function AllDone({ state, onMore }: { state: State; onMore: () => void }) {
  const lifts = [...new Set(state.done.map((set) => set.lift))];
  return (
    <div className="forge-finish">
      <ul aria-label="Today, by lift" className="grid">
        {lifts.map((lift) => {
          const sets = state.done.filter((set) => set.lift === lift && !set.warm);
          return (
            <li key={lift} className="flex min-h-9 items-center gap-3 text-body">
              <span className="min-w-0 truncate font-medium text-ink">{liftOf(lift).name}</span>
              {sets.some((set) => set.record) && <Flame aria-label="With a best" className="size-4 shrink-0 text-accent-ink" fill="currentColor" />}
              <span aria-hidden className="ms-auto flex shrink-0 gap-1">{sets.map((set, index) => <Dot key={index} set={set} />)}</span>
              <span className="w-22 shrink-0 text-end text-small text-ink-2 tabular-nums"><span className="sr-only">{many(sets.length, "set")} </span>up to {kilos(Math.max(0, ...sets.map(({ weight }) => weight)))}</span>
            </li>
          );
        })}
      </ul>
      <Button variant="ghost" className="-ms-4 justify-self-start" onClick={onMore}>One more set</Button>
    </div>
  );
}

/** What this day did for the week, in a word and a half. */
function weekly(done: number, spare: number): string {
  if (done < KEEPS) return `${KEEPS - done === 1 ? "One more session" : many(KEEPS - done, "more session")} shuts this week’s link.${spare ? " You’ve a week off in hand, if it comes to that." : ""}`;
  return done === KEEPS ? "That shuts this week’s link." : "This week’s link was shut already. This one was for you.";
}

export function Closed({ state, history, fresh, place, drawn }: {
  state: State;
  history: readonly Session[];
  /** It was closed just now, in front of whoever's looking. */
  fresh: boolean;
  /** Where the anvil stands, for the one who draws it. */
  place: (anvil: Anvil | null) => void;
  /** Somebody does. Otherwise the chain is in lines. */
  drawn: boolean;
}) {
  const session = state.own.find((each) => each.day === state.today);
  const sets = session?.sets ?? state.done;
  const real = sets.filter((set) => !set.warm);
  const records = real.filter((set) => set.record).length;
  const { weeks, long, spare } = useMemo(() => chainOf(history, state.today), [history, state.today]);
  const { done } = weeks[weeks.length - 1];
  const last = done < KEEPS ? "open" : done === KEEPS && fresh ? "now" : "shut";
  const stands = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  useLayoutEffect(() => {
    place({ element: stands.current!, last, onGone: () => setGone(true) });
    return () => place(null);
  }, [last, place]);
  return (
    <div className="forge-finish">
      <div ref={stands} aria-hidden className="forge-smithy" data-last={last}>{(!drawn || gone) && <><PagesLook /><Links plain weeks={weeks.slice(-9)} /></>}</div>
      <div>
        <h2 className="text-heading font-semibold">{weekday(state.today)}’s done</h2>
        <p className="mt-1 text-body text-ink-2">{real.length ? `${many(real.length, "set")}, ${tonnes(moved(sets))}` : "Only the warm-up"}, about {session?.minutes ?? 0} minutes.{records > 0 && ` ${records === 1 ? "A best" : many(records, "best", "bests")} that’ll be hard to beat.`} {weekly(done, spare)}{done >= KEEPS && long > 1 && ` ${many(long, "week")} in a row.`} Eat something.</p>
      </div>
    </div>
  );
}
