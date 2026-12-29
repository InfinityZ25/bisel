/* What's being lifted now. All of it is for a thumb: what's looked at is above, and what's pressed is below. */
import { Button, IconButton, NumberStepper, Ticker, WheelPicker, shine } from "@bisel/react";
import { ChevronDown, Undo2 } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { bestSoFar, liftAfter, nextDay, recordsCount, setNow, toLoad, type State } from "./act.js";
import { Bar } from "./bar.js";
import type { Anvil } from "./bench.js";
import { Dot } from "./dot.js";
import { Effort } from "./effort.js";
import { useCooling, useEnding } from "./ending.js";
import { forged } from "./fire.js";
import { recordFalls, setDone } from "./hear.js";
import { kilos, totalOf } from "./iron.js";
import { useKeys } from "./keys.js";
import { liftOf } from "./lifts.js";
import { useMedia } from "./media.js";
import { openSheet } from "./place.js";
import { Press, useDown } from "./press.js";
import { say } from "./say.js";
import { reach } from "./strength.js";
import { doing, getState, undo, useUndoable, type Following } from "./store.js";
import { Warm } from "./warm.js";
import { loadWords, many, plainDay, totalOfWords, weekday } from "./words.js";

const Side = lazy(() => import("./side.js"));
const [Closed, AllDone] = [lazy(() => import("./finish.js").then(({ Closed }) => ({ default: Closed }))), lazy(() => import("./finish.js").then(({ AllDone }) => ({ default: AllDone })))];
const upTo = Array.from({ length: 21 }, (_, reps) => String(reps));

export function Today({ state, following }: { state: State; following: Following }) {
  const { history, plan, page, turn } = following;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const down = useDown();
  const wide = useMedia("(min-width: 64rem)", false);
  /** What has really got to the bar. What's still in the air weighs nothing yet. */
  const [landed, setLanded] = useState<number[] | null>(null);
  const { asked } = turn;
  const { lift, stack, bar, over } = state;
  const set = setNow(state, turn);
  const seen = useMemo(() => ({ stack: landed ?? stack, bar, plates: state.plates }), [landed, stack, bar, state.plates]);
  const before = useMemo(() => bestSoFar(history, { done: state.done, today: state.today, over }), [history, state.done, state.today, over])[lift];
  const needs = over || !recordsCount(history) ? null : reach({ ...set, weight: totalOf(seen.stack, bar) }, asked, before);
  const way = useMemo(() => toLoad(seen, asked.weight), [seen, asked.weight]);
  const loaded = !way.off.length && !way.on.length;
  /** What's on it is there from the last lift, and nobody has touched it since. */
  const lastOnes = !over && !loaded && state.laden !== lift;
  /** It's still hot, and nobody has touched it. */
  const { hot } = useCooling(state.fire);
  const fell = hot && state.fire!.set.lift === lift && state.fire!.set.weight === set.weight && !over;
  const [more, setMore] = useState(false);
  const every = !over && page !== null && state.done.length > 0 && liftAfter(page, state.done, lift) === null;
  const nothing = every && !more;
  if (more && !every) setMore(false);
  const ending = useEnding(over ? null : state.rest);
  /** The day was closed just now and here: that's worth seeing, once. */
  const [was, setWas] = useState(over);
  const [fresh, setFresh] = useState(false);
  if (was !== over) {
    setWas(over);
    setFresh(over);
  }
  const [anvil, setAnvil] = useState<Anvil | null>(null);

  const load = () => {
    down.push("On its way");
    doing({ type: "load", stack: toLoad(getState(), asked.weight).stack });
  };
  const done = () => {
    const was = getState();
    down.push("Written down");
    doing({ type: "done" });
    const { fire, done } = getState();
    const last = done[done.length - 1];
    if (fire && fire.at !== was.fire?.at) {
      const box = root.current!.querySelector(".forge-stage")!.getBoundingClientRect();
      recordFalls({ x: box.left + box.width * 0.42, y: box.top + box.height * 0.5 });
      say(`Best ${liftOf(fire.set.lift).name.toLowerCase()} yet: ${fire.set.reps} at ${kilos(fire.set.weight)}. It was ${fire.before.reps} at ${kilos(fire.before.weight)}.`);
    } else {
      setDone(last.weight, button.current);
      say(`Written down: ${many(last.reps, "rep")} at ${kilos(last.weight)}`);
    }
  };
  const press = lastOnes ? load : done;
  const back = useCallback(() => {
    const what = undo();
    down.lift();
    if (what) say(`Undone: ${what}`);
  }, []);
  useKeys({ off: state.interval !== null, plates: state.plates, reps: set.reps, asked: asked.weight, press: over || nothing ? null : press, down: down.isDown, back });

  const quiet = useRef(true);
  useEffect(() => {
    if (quiet.current) return void (quiet.current = false);
    say(totalOfWords(stack, bar), 900);
  }, [stack, bar]);
  useEffect(() => {
    if (ending === 0) shine(button.current, { tone: "accent", strength: 0.9, duration: 1400 });
  }, [ending]);

  const sets = page?.lifts.find((each) => each.lift === lift)?.sets ?? [];
  const mine = state.done.filter((set) => set.lift === lift);
  const which = turn.extra ? "One more than was asked for" : asked.warm ? `Warm-up ${turn.number} of ${turn.of}` : `Set ${turn.number} of ${turn.of}`;
  const next = over ? "The day’s closed." : nothing ? "That was the last of them." : state.reps !== null ? `${which}. Counted ${state.reps} of ${asked.reps}` : `${which}, ${asked.reps} at ${kilos(asked.weight)}`;
  const head = (
    <>
      <div className="flex items-start justify-between gap-3">
        <button type="button" className="forge-name focus-ring" onClick={() => openSheet("sets")}>
          <span className="truncate">{liftOf(lift).name}</span><ChevronDown aria-hidden className="size-5 shrink-0 text-ink-3 lg:hidden" />
        </button>
        <div className="forge-pips flex h-11 items-center gap-1.5" aria-hidden>
          {[...mine, ...sets.slice(mine.length)].map((set, index) => <Dot key={index} set={set} now={index === mine.length && !over} />)}
        </div>
      </div>
      {/* For the last ten seconds of a rest it's the clock that's written this large. */}
      <p className="forge-weight" data-ending={ending || undefined} style={ending ? ({ "--step": 11 - ending } as CSSProperties) : undefined}><Ticker>{ending ? String(ending) : kilos(totalOf(seen.stack, bar))}</Ticker><span className="forge-unit">{ending ? "s" : "kg"}</span></p>
      <p className="forge-next text-small text-ink-3">{next}</p>
    </>
  );
  const foot = over ? <p className="forge-told">{stack.length ? "Put your plates back." : "That’s how to leave a bar. Thank you."}</p> : nothing ? <p className="forge-told">Rack it. That’s everything there was today.</p> : (
    <div className="flex items-center gap-3">
      <Told needs={needs} before={before} cue={state.cues[lift]} threw={state.threw} fell={fell} load={loaded ? null : loadWords(way, asked.weight)} />
      {!loaded && <span className="relative shrink-0 rounded-control"><Button variant="secondary" data-sound="none" onClick={() => doing({ type: "load", stack: toLoad(getState(), asked.weight).stack })}>Load it</Button><Warm fire={state.fire} className="forge-warm-edge" /></span>}
    </div>
  );
  const iron = forged(over || nothing || lastOnes ? 6 : set.effort);
  return (
    <div ref={root} inert={state.interval !== null} className="forge-today" data-over={over || undefined} data-hot={hot || undefined}>
      <Warm fire={state.fire} className="forge-warm-page" />
      <section aria-label="Now" className="forge-now" data-over={over || undefined}>
        <h1 className="sr-only">Today</h1>
        <Bar state={state} reps={set.reps} counted={state.reps !== null} near={needs !== null && !hot} next={over || nothing || way.off.length ? null : (way.on[0] ?? null)} ending={ending} anvil={anvil} fresh={fresh} onLanded={setLanded} said={say} head={head} foot={foot} />
        <div className={over || nothing ? "forge-closed" : "forge-console"}>
          {over || nothing ? (
            <Suspense fallback={<div className="forge-finish" />}>{over ? <Closed state={state} history={history} fresh={fresh} place={setAnvil} drawn={landed !== null} /> : <AllDone state={state} onMore={() => setMore(true)} />}</Suspense>
          ) : (
            <>
              <div className="forge-wheel">
                <WheelPicker label="Reps" rows={3} options={upTo} value={String(Math.min(20, set.reps))} onValueChange={(reps) => Number(reps) !== set.reps && doing({ type: "reps", reps: Number(reps) })} unit="reps" />
              </div>
              <div className="forge-stepper">
                <NumberStepper aria-label="Reps" size="lg" min={0} max={30} value={set.reps} format={(value) => many(value, "rep")} onValueChange={(reps) => doing({ type: "reps", reps })} className="w-full" />
              </div>
              <Effort value={set.effort} onChange={(effort) => doing({ type: "effort", effort })} />
            </>
          )}
          <div className="forge-go">
            <Undo back={back} />
            <Press ref={button} down={down} iron={iron} fire={state.fire} onPress={() => {
              if (over) {
                down.push();
                return void doing({ type: "onward" });
              }
              if (!nothing) return press();
              down.push();
              doing({ type: "finish" });
            }}>
              {over ? onwards(nextDay(plan, state.today)?.date) : nothing ? `Finish ${weekday(state.today)}` : lastOnes ? `Load ${kilos(way.weight)}` : <>Done: <span className="tabular-nums">{set.reps} at {kilos(set.weight)}</span></>}
            </Press>
          </div>
        </div>
      </section>
      <aside aria-label="Today" className="forge-side">
        {wide && <Suspense><Side state={state} following={following} /></Suspense>}
      </aside>
    </div>
  );
}
const onwards = (next: State["today"] | undefined) => (next ? `On to ${weekday(next)}` : "The next four weeks");

/** Before the set, and in few words: what to do to the bar, that a record's within reach, or what you told yourself the last time. */
function Told({ needs, before, cue, threw, fell, load }: { needs: number | null; before: { weight: number; reps: number; day: string } | undefined; cue?: string; threw: boolean; fell: boolean; load: string | null }) {
  const near = needs !== null && before !== undefined && !fell;
  return (
    <p className="forge-told" data-near={near || undefined}>
      {fell && <span className="font-medium text-accent-ink">Your best yet. </span>}
      {near && <><span className="font-medium text-accent-ink">{needs} here would be your best.</span> {!load && <>It’s {kilos(before.weight)} × {before.reps}, from {plainDay(before.day as never)}.</>}</>}
      {load ?? (fell ? "Sit down a minute." : near ? null : cue || (threw ? "All yours. Tap the bar for every rep, if you like." : "Throw a plate at the bar, or tap it."))}
    </p>
  );
}

function Undo({ back }: { back: () => void }) {
  const name = useUndoable();
  return <IconButton label={name ? `Undo: ${name}` : "Nothing to undo"} variant="secondary" size="lg" disabled={!name} className="forge-undo" onClick={back}><Undo2 aria-hidden /></IconButton>;
}
