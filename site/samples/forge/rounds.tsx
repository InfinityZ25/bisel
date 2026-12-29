/*
 * The rounds while they run, for somebody at the other end of the room with the
 * phone on the floor: a number as large as there's room for, hot for as long as
 * there's work and cold for the rest. Under it a bar of iron for every round,
 * heated from one end to the other, and cooling behind the one that's on.
 */
import { IconButton, still } from "@bisel/react";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";

import { READY, clock, lengthOf, phaseAt, type Interval } from "./clock.js";
import { forged } from "./fire.js";
import { PagesLook } from "./look.js";
import { Press, useDown } from "./press.js";
import { doing, useNow } from "./store.js";
import { many } from "./words.js";

/** The one that's on: it's moved by the graphics card alone, from wherever it has got to. */
function Heat({ interval, round }: { interval: Interval; round: number }) {
  const own = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const { from, work, rest, paused } = interval;
    const going = own.current!.animate([{ transform: "translateX(-100%)" }, { transform: "none" }], { duration: work * 1000, fill: "both", easing: still() ? `steps(${Math.min(work, 12)})` : "linear" });
    going.currentTime = (paused ?? Date.now()) - from - (READY + (round - 1) * (work + rest)) * 1000;
    if (paused !== undefined) going.pause();
    return () => going.cancel();
  }, [interval, round]);
  return <i ref={own} />;
}

export default function RoundsNow({ interval }: { interval: Interval }) {
  const going = interval.paused === undefined;
  const now = useNow(going, interval.from);
  const { kind, round, left, of } = phaseAt(interval, now);
  const down = useDown();
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    // A sheet that closes gives back what it took, so this waits for that.
    const timer = setTimeout(() => root.current?.querySelector<HTMLElement>(".forge-done")?.focus({ preventScroll: true }), 260);
    return () => clearTimeout(timer);
  }, []);
  const { work, rest, rounds } = interval;
  const over = kind === "over";
  const number = over ? "Done" : left < 60 ? String(left) : clock(left);
  const togo = Math.ceil(lengthOf(interval) - ((interval.paused ?? now) - interval.from) / 1000);
  const after = kind === "ready" ? `${many(rounds, "round")}, ${clock(lengthOf(interval) - READY)} in all` : kind === "rest" ? `then round ${round + 1} of ${rounds}` : round < rounds && rest > 0 ? `then ${clock(rest)} to breathe` : round < rounds ? "and straight on" : "and that’s all of it";
  return (
    <section ref={root} aria-label="Intervals" className="forge-lap" data-is={kind} data-held={!going || undefined}>
      <PagesLook />
      <div className="forge-lap-head">
        <p className="forge-lap-word">{!going && !over ? "Held" : { ready: "Get set", work: `Round ${round}`, rest: "Rest", over: "That’s it" }[kind]}</p>
        <p className="text-body text-ink-3 tabular-nums">{over ? `${many(rounds, "round")}, ${clock(rounds * work)} of work. Breathe.` : after}</p>
      </div>
      <div className="forge-lap-room">
        <p role="timer" className="forge-lap-number" style={{ "--long": number.replace(":", "").length + (number.includes(":") ? 0.4 : 0), "--warm": kind === "work" ? Math.floor((1 - left / of) * 10) / 10 : 0 } as CSSProperties}>{number}</p>
      </div>
      <div className="forge-lap-foot">
        <ol aria-hidden className="forge-lap-bars">
          {Array.from({ length: rounds }, (_, index) => {
            const at = index + 1;
            const is = at === round && kind === "work" ? "now" : at < round || (at === round && (kind === "rest" || over)) ? "done" : "next";
            return <li key={at} data-is={is} style={{ "--ago": Math.min(4, round - at + (kind === "work" ? 0 : 1)) } as CSSProperties}>{is === "now" ? <Heat interval={interval} round={round} /> : is === "done" ? <i /> : null}</li>;
          })}
        </ol>
        <p className="flex justify-between text-small text-ink-3 tabular-nums"><span>{over ? "All of it" : `${Math.max(0, round - (kind === "work" || kind === "ready" ? 1 : 0))} of ${rounds} done`}</span><span>{over ? null : `${clock(Math.max(0, togo))} to go`}</span></p>
        <div className="forge-go">
          {!over && <IconButton label="Stop" variant="secondary" size="lg" className="forge-undo" onClick={() => doing({ type: "quit" })}><X aria-hidden /></IconButton>}
          <Press down={down} iron={forged(over ? 6 : kind === "work" ? 8 : 5)} onPress={() => doing({ type: over ? "quit" : "hold" })}>{over ? "Back to the bar" : going ? "Hold" : "Go on"}</Press>
        </div>
      </div>
    </section>
  );
}
