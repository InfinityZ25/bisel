import { Button, HoldButton, Kbd, Readout, Segmented, cn } from "bisel";
import { CirclePause, CirclePlay } from "lucide-react";
import { useEffect, useRef } from "react";

import { clock, minutes } from "./clock.js";
import { WINDOW, type Day } from "./day.js";
import { RECYCLED, START } from "./ground.js";
import { keep, useKept } from "./kept.js";
import type { Next } from "./next.js";
import { canHurry, type Pace, type Run } from "./run.js";

const paces: { value: string; label: string; name: string }[] = [{ value: "1", label: "1×", name: "Real time" }, { value: "4", label: "4×", name: "Four times as fast" }, { value: "16", label: "16×", name: "Sixteen times as fast" }];

/** A press that comes so soon after another, or after what's written on it changed, was meant for what was there before. */
const SOON = 300;
function useSettled(written: unknown) {
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [written]);
  return (press: () => void) => () => {
    const now = performance.now();
    if (now - since.current < SOON) return;
    since.current = now;
    press();
  };
}

/** What's left of today, once some of it has been spent standing still. Before that there's more than anyone needs. */
export function leftToday({ window, time, phase }: Pick<Day, "window" | "time" | "phase">): { share: number; text: string; short: boolean } | null {
  if (phase !== "count" || WINDOW - window - (START + time) < 1) return null;
  return { share: Math.max(0, window / WINDOW), text: `${minutes(Math.ceil(window))} left today`, short: window < 180 };
}

/** The clock, what there is to do, and what stops it. Everything has its own place and keeps it: what comes and goes only comes and goes at the ends. */
export function Bar({ run, day, now, rate, big, onGo }: { run: Run; day: Day; now: Next; rate: number; /** Whether the whole room is listening. */ big: boolean; onGo: (to: NonNullable<Next["act"]>["to"]) => void }) {
  const { phase, time, held } = day;
  const { pace, aloft } = useKept();
  const { act, also } = now;
  const onHold = useSettled(null);
  const onAct = useSettled(act?.label);
  const onAlso = useSettled(also?.label);
  const [counting, final] = [phase === "count", phase === "final"];
  const onGround = counting || final || phase === "ready" || phase === "scrubbed";
  const paused = counting && Boolean(held) && !held!.own;
  const back = paused && time > -RECYCLED * 2;
  const left = leftToday(day);
  const hurries = canHurry(day) || phase === "ready";
  const chosen = onGround ? pace : phase === "burn" ? pace : aloft;
  const setPace = (to: Pace) => {
    if (onGround || phase === "burn") keep({ pace: to }), run.setPaces({ count: to });
    else keep({ aloft: to }), run.setPaces({ aloft: to });
  };
  return (
    <div className="apogee-bar" data-ground={onGround || undefined}>
      <div className="apogee-time">
        <div className="apogee-clock" role="timer" aria-label={clock(time)}>
          <span aria-hidden className="text-title font-semibold text-ink-3">{time < 0 ? "T−" : "T+"}</span>
          <Readout aria-hidden look="led" size={36} tone={now.tone === "bad" || phase === "lost" ? "bad" : "accent"}>{clock(time).slice(2)}</Readout>
        </div>
        <p className="apogee-left" data-on={Boolean(left) || undefined} data-short={left?.short || undefined}><i aria-hidden style={{ "--share": (left?.share ?? 1).toFixed(3) } as React.CSSProperties} />{left?.text}</p>
      </div>
      <div className="apogee-said" data-big={big || undefined}>
        <p className={cn("apogee-say", now.tone === "bad" ? "text-bad" : now.tone === "warn" ? "text-warn" : now.tone === "good" && big ? "text-good" : "text-ink")}>{now.say}</p>
        <p className="apogee-why">{now.why}</p>
      </div>
      {back && <Button size="sm" variant="ghost" className="apogee-back" onClick={() => run.order({ do: "recycle" })}>Back to 1:30</Button>}
      {onGround && (
        <div className="apogee-orders">
          <HoldButton tone="danger" duration={1000} done="Scrubbed" disabled={!counting} onHold={() => run.order({ do: "scrub" })}>Scrub</HoldButton>
          <Button data-hold="" aria-keyshortcuts="h" variant={final ? "danger" : "secondary"} icon={paused ? <CirclePlay aria-hidden /> : <CirclePause aria-hidden />} disabled={(!counting && !final) || (counting && Boolean(held?.own) && time > -11)} className="apogee-hold" onClick={onHold(() => run.order({ do: paused ? "resume" : "hold" }))}>{paused ? "Resume" : "Hold"}<Kbd aria-hidden className="max-xl:hidden touch:hidden">H</Kbd></Button>
        </div>
      )}
      <div className="apogee-pace" data-back={back || undefined}>
        {hurries || onGround ? (
          <>
            <Segmented label={onGround ? "How fast the count goes" : "How fast it goes"} value={String(chosen)} onValueChange={(to) => setPace(Number(to) as Pace)} options={paces.map((each) => ({ ...each, disabled: !hurries }))} />
            <Button size="sm" disabled={!hurries} aria-label={`${paces.find(({ value }) => value === String(chosen))!.name}. Change it.`} onClick={() => setPace(chosen === 1 ? 4 : chosen === 4 ? 16 : 1)}>{chosen}×</Button>
          </>
        ) : also ? <Button className="apogee-also" onClick={onAlso(() => onGo(also.to))}>{also.label}</Button> : rate > 1 && <span className="text-caption text-ink-3 tabular-nums">{rate}×<span className="apogee-wide"> as fast</span></span>}
      </div>
      <Button data-act="" variant="primary" aria-keyshortcuts="d" aria-disabled={!act || undefined} aria-label={act ? undefined : "Nothing to do for now"} data-empty={!act || undefined} className="apogee-act" onClick={onAct(() => act && (act.order ? run.order(act.order) : onGo(act.to)))}>
        {act?.label}{act && <Kbd aria-hidden className="max-xl:hidden touch:hidden">D</Kbd>}
      </Button>
    </div>
  );
}
