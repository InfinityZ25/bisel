/* The clocks, in the shape at the top: the rest, the rounds, and iron that's cooling. They're told by the time of day, so a phone in a pocket loses nothing. */
import { Button, Island, IslandActivity, IslandPiece, cn } from "@bisel/react";
import { Flame, Pause, Play, SkipForward, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { gained, toLoad, type Fire, type State, type Turn } from "./act.js";
import { useAwake } from "./awake.js";
import { LINGERS, clock, phaseAt, restLeft, type Interval, type Rest } from "./clock.js";
import { useCooling, useEnding } from "./ending.js";
import { heatAt, heatColor } from "./fire.js";
import { goNow, lastSeconds, restNow } from "./hear.js";
import { kilos } from "./iron.js";
import { liftOf } from "./lifts.js";
import { useMedia } from "./media.js";
import { say } from "./say.js";
import { doing, useNow } from "./store.js";
import { loadWords, plainDay } from "./words.js";

/** What's left of something, as a ring that empties. */
function Ring({ share, hot, className }: { share: number; hot?: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("forge-ring", className)} data-hot={hot || undefined}>
      <circle cx="12" cy="12" r="9.5" className="forge-ring-room" />
      <circle cx="12" cy="12" r="9.5" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - Math.min(1, Math.max(0, share))} transform="rotate(-90 12 12)" className="forge-ring-left" />
    </svg>
  );
}

/** Calls once for every second that comes by while it's looked at, and never for one that was slept through. */
function useSeconds(left: number, going: boolean, on: (left: number) => void) {
  const known = useRef(left);
  useEffect(() => {
    const before = known.current;
    known.current = left;
    if (going && before - left === 1) on(left);
  });
}

function RestPill({ rest }: { rest: Rest }) {
  const left = restLeft(rest, useNow(true, rest.until));
  return <span className={cn("tabular-nums", left <= 10 && "forge-soon")} data-over={left <= 0 || undefined}>{left > 0 ? clock(left) : left > -2 ? "Go" : `+${clock(-left)}`}</span>;
}
function RestIcon({ rest, className }: { rest: Rest; className?: string }) {
  const left = restLeft(rest, useNow(true, rest.until));
  return <Ring share={left / Math.max(1, (rest.until - rest.from) / 1000)} hot={left <= 10} className={className} />;
}
function RestCard({ rest, state, turn, close }: { rest: Rest; state: State; turn: Turn; close: () => void }) {
  const left = restLeft(rest, useNow(true, rest.until));
  const { asked } = turn;
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <IslandPiece name="ring"><Ring share={left / Math.max(1, (rest.until - rest.from) / 1000)} hot={left <= 10} className="size-14" /></IslandPiece>
        <div className="min-w-0">
          <p className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">{left > 0 ? clock(left) : `+${clock(-left)}`}</p>
          <p className="mt-1 truncate text-small text-ink-3">{left > 0 ? "until the next one" : "It’ll wait. So will you, apparently."}</p>
        </div>
      </div>
      <p className="text-body text-ink-2"><span className="font-medium text-ink">{liftOf(state.lift).name}, {asked.reps} at {kilos(asked.weight)}.</span> {loadWords(toLoad(state, asked.weight), asked.weight)}</p>
      <div className="grid grid-cols-3 gap-2">
        <Button size="lg" onClick={() => doing({ type: "longer", seconds: -30 })} disabled={left <= 0}>−30 s</Button>
        <Button size="lg" onClick={() => doing({ type: "longer", seconds: 30 })}>+30 s</Button>
        <Button size="lg" variant="primary" onClick={() => {
          close();
          doing({ type: "rested" });
        }}>{left > 0 ? "Skip" : "Done"}</Button>
      </div>
    </div>
  );
}
/** The last ten are seen, the last five are heard. */
function RestEnds({ rest }: { rest: Rest }) {
  const left = restLeft(rest, useNow(true, rest.until));
  useSeconds(left, true, (left) => {
    if (left > 0 && left <= 5) lastSeconds(left);
    if (left === 0) {
      goNow();
      say("Rest’s over. Go.");
    }
  });
  const late = left * -1000 > LINGERS;
  useEffect(() => {
    if (late) doing({ type: "rested" });
  }, [late]);
  return null;
}

const phaseWords = { ready: "Get set", work: "Work", rest: "Rest", over: "That’s it" } as const;
/** What's heard and said of them, wherever they're looked at. */
function RoundsRun({ interval }: { interval: Interval }) {
  const now = useNow(interval.paused === undefined, interval.from);
  const phase = phaseAt(interval, now);
  const first = useRef(phase);
  useSeconds(phase.left, interval.paused === undefined, (left) => left > 0 && left <= 3 && lastSeconds(left));
  useEffect(() => {
    const before = first.current;
    first.current = phase;
    if (before.kind === phase.kind && before.round === phase.round) return;
    phase.kind === "work" ? goNow() : restNow();
    say(phase.kind === "over" ? `${interval.rounds} rounds done` : `${phaseWords[phase.kind]}, ${phase.left} seconds${phase.kind === "work" ? `. Round ${phase.round} of ${interval.rounds}` : ""}`);
  });
  return null;
}
function RoundsPill({ interval }: { interval: Interval }) {
  const phase = phaseAt(interval, useNow(interval.paused === undefined, interval.from));
  return phase.kind === "over" ? <span>{phaseWords.over}</span> : <span className="flex items-baseline gap-2"><span className={phase.kind === "work" ? "forge-soon" : undefined}>{phaseWords[phase.kind]}</span><span className="tabular-nums">{clock(phase.left)}</span></span>;
}
function RoundsCard({ interval, close }: { interval: Interval; close: () => void }) {
  const phase = phaseAt(interval, useNow(interval.paused === undefined, interval.from));
  const over = phase.kind === "over";
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <Ring share={phase.left / phase.of} hot={phase.kind === "work"} className="size-14" />
        <div>
          <p className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">{over ? "Done" : clock(phase.left)}</p>
          <p className="mt-1 text-small text-ink-3">{over ? `${interval.rounds} rounds. Breathe.` : `${phaseWords[phase.kind]}, round ${phase.round} of ${interval.rounds}`}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {!over && <Button size="lg" icon={interval.paused === undefined ? <Pause aria-hidden /> : <Play aria-hidden />} onClick={() => doing({ type: "hold" })}>{interval.paused === undefined ? "Hold" : "Go on"}</Button>}
        <Button size="lg" icon={<X aria-hidden />} className={over ? "col-span-2" : undefined} onClick={() => {
          close();
          doing({ type: "quit" });
        }}>{over ? "Put it away" : "Stop"}</Button>
      </div>
    </div>
  );
}

function FireCard({ fire }: { fire: Fire }) {
  const { set, before } = fire;
  const by = gained(fire);
  return (
    <div className="grid gap-3">
      <p className="text-small text-ink-3">Best {liftOf(set.lift).name.toLowerCase()} yet</p>
      <p className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">{kilos(set.weight)}<span className="text-heading text-ink-3"> × {set.reps}</span></p>
      <p className="text-body text-ink-2">It was {kilos(before.weight)} × {before.reps}, on {plainDay(before.day)}. For a single that’s about {by < 1 ? "a kilo" : `${Math.round(by)} kilos`} more. It’ll have cooled by the time you’re due.</p>
    </div>
  );
}

/** Only where there's a page: on a server it isn't any time. */
export default function Clocks({ state, turn, beside }: { state: State; turn: Turn; /** The bar is on the screen, or the rounds are, and they say it larger than this can. */ beside: boolean }) {
  const { rest, interval } = state;
  const { hot, fresh } = useCooling(state.fire);
  const [open, setOpen] = useState<string | null>(null);
  const ending = useEnding(rest);
  const handed = beside && ending !== null && open !== "rest";
  // On the narrowest there is, two of them would lie over what's beside them. There it's what matters most.
  const tiny = useMedia("(max-width: 21.99rem)", false);
  const large = beside && interval !== null;
  useAwake(rest !== null || (interval !== null && interval.paused === undefined));
  const first = hot && fresh ? "fire" : interval && !large ? "rounds" : rest && !handed ? "rest" : "fire";
  const shows = (which: string) => !tiny || which === first;
  return (
    <>
    {rest && <RestEnds key={rest.from} rest={rest} />}
    {interval && <RoundsRun interval={interval} />}
    <Island label="Clocks" contained className="forge-island" onOpenChange={setOpen}>
      {rest && !handed && shows("rest") && (
        <IslandActivity key="rest" id="rest" label="Resting" priority={1} icon={<IslandPiece name="ring"><RestIcon rest={rest} className="size-5" /></IslandPiece>} compact={<RestPill rest={rest} />} expanded={(close) => <RestCard rest={rest} state={state} turn={turn} close={close} />} width={366} />
      )}
      {interval && !large && shows("rounds") && <IslandActivity key="rounds" id="rounds" label="Intervals" priority={2} icon={<SkipForward aria-hidden />} compact={<RoundsPill interval={interval} />} expanded={(close) => <RoundsCard interval={interval} close={close} />} width={340} />}
      {hot && state.fire && shows("fire") && (
        <IslandActivity
          key="fire"
          id="fire"
          label={`Best ${liftOf(state.fire.set.lift).name.toLowerCase()} yet: ${state.fire.set.reps} at ${kilos(state.fire.set.weight)}`}
          priority={fresh ? 3 : 0}
          icon={<Flame aria-hidden style={{ color: heatColor(Math.max(0.42, heatAt(Date.now() - state.fire.at))) }} fill="currentColor" />}
          compact="Best yet"
          expanded={<FireCard fire={state.fire} />}
          width={340}
        />
      )}
    </Island>
    </>
  );
}
