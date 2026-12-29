import { Avatar, Button, IconButton, Island, IslandActivity, IslandPiece, Slider, Ticker, ToggleButton } from "@bisel/react";
import { AudioLines, FastForward, Hourglass, Pause, Phone, PhoneOff, Play, Plus, Rewind, Square, Truck, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { GrainPicture, LampPicture, LogsPicture } from "../parts/pictures.js";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** A second at a time while it's running. */
function useSeconds(from: number, step: number, running = true) {
  const [seconds, setSeconds] = useState(from);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((now) => Math.max(0, now + step)), 1000);
    return () => clearInterval(timer);
  }, [running, step]);
  return [seconds, setSeconds] as const;
}

/** How much is left, as a ring. */
const Ring = ({ share, size, line, children }: { share: number; size: number; line: number; children?: ReactNode }) => (
  <span className="relative grid place-items-center" style={{ width: size, height: size }}>
    <svg aria-hidden viewBox={`0 0 ${size} ${size}`} fill="none" strokeWidth={line} className="absolute size-full! -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={(size - line) / 2} className="stroke-line-strong" />
      <circle cx={size / 2} cy={size / 2} r={(size - line) / 2} pathLength="1" strokeDasharray={`${share} 1`} strokeLinecap="round" className="stroke-accent-ink" />
    </svg>
    {children}
  </span>
);

function Glue({ onEnd }: { onEnd: () => void }) {
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useSeconds(1452, -1, !paused);
  return (
    <IslandActivity
      id="glue"
      label="Glue drying on the oak bookcase"
      icon={<IslandPiece name="ring"><Ring share={left / 1800} size={20} line={2.5} /></IslandPiece>}
      compact={<IslandPiece name="left" className="font-semibold"><Ticker>{clock(left)}</Ticker></IslandPiece>}
      expanded={(close) => (
        <div className="flex flex-wrap items-center gap-3">
          <IslandPiece name="ring"><Ring share={left / 1800} size={56} line={5.5} /></IslandPiece>
          <div className="min-w-21 flex-1">
            <IslandPiece name="left" className="w-max text-display font-semibold"><Ticker>{clock(left)}</Ticker></IslandPiece>
            <p className="truncate text-small text-ink-3">Glue drying</p>
          </div>
          <div className="ms-auto flex gap-2">
            <IconButton variant="secondary" label="Five minutes more" onClick={() => setLeft(Math.min(1800, left + 300))}><Plus aria-hidden /></IconButton>
            <IconButton variant="secondary" label={paused ? "Carry on" : "Pause"} onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden /> : <Pause aria-hidden />}</IconButton>
            <IconButton variant="secondary" label="Take the clamps off" onClick={() => { close(); onEnd(); }}><Square aria-hidden /></IconButton>
          </div>
        </div>
      )}
    />
  );
}

/** Bars that keep time, in the colour of the cover. */
function Wave({ playing }: { playing: boolean }) {
  const bars = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!playing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const moves = [...bars.current!.children].map((bar, index) => bar.animate([{ scale: "1 0.3" }, { scale: "1 1" }, { scale: "1 0.45" }, { scale: "1 0.8" }], { duration: 760 + index * 130, delay: index * -310, iterations: Infinity, direction: "alternate", easing: "ease-in-out" }));
    return () => moves.forEach((move) => move.cancel());
  }, [playing]);
  return (
    <span ref={bars} aria-hidden className="flex h-4.5 items-center gap-0.75 text-[oklch(0.8_0.09_68)]">
      {[0.5, 0.9, 0.6, 1, 0.4].map((tall, index) => <span key={index} className="h-full w-0.75 rounded-full bg-current" style={{ scale: `1 ${playing ? tall : 0.2}` }} />)}
    </span>
  );
}

function Radio() {
  const [playing, setPlaying] = useState(true);
  const [at, setAt] = useSeconds(74, 1, playing);
  return (
    <IslandActivity
      id="radio"
      label="Playing Slow Grain"
      icon={<IslandPiece name="cover" className="size-6 overflow-hidden rounded-mark"><GrainPicture /></IslandPiece>}
      compact={<Wave playing={playing} />}
      expanded={
        <div className="grid gap-3.5">
          <div className="flex items-center gap-3.5">
            <IslandPiece name="cover" className="size-15 overflow-hidden rounded-card"><GrainPicture /></IslandPiece>
            <div className="min-w-0 flex-1">
              <p className="truncate text-title font-semibold">Slow Grain</p>
              <p className="truncate text-small text-ink-3">The Quarter Sawn</p>
            </div>
            <Wave playing={playing} />
          </div>
          <div className="flex items-center gap-3 text-caption text-ink-3 tabular-nums">
            {clock(at)}
            <Slider aria-label="Where it is" value={at} max={213} onValueChange={setAt} className="flex-1" />
            {clock(213)}
          </div>
          <div className="flex items-center justify-center gap-4">
            <IconButton size="lg" label="Back" onClick={() => setAt(0)}><Rewind aria-hidden fill="currentColor" /></IconButton>
            <IconButton size="lg" variant="secondary" label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}>{playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}</IconButton>
            <IconButton size="lg" label="Next" onClick={() => setAt(0)}><FastForward aria-hidden fill="currentColor" /></IconButton>
          </div>
        </div>
      }
    />
  );
}

function Call({ onEnd }: { onEnd: () => void }) {
  const [talking, setTalking] = useState(false);
  const [seconds] = useSeconds(0, 1, talking);
  return (
    <IslandActivity
      id="call"
      priority={2}
      urgent
      tone="good"
      label={talking ? "Talking to Pilar Soto" : "Call from Pilar Soto"}
      icon={<IslandPiece name="face"><Avatar size="sm" name="Pilar Soto" decorative /></IslandPiece>}
      compact={talking ? <Ticker className="text-good">{clock(seconds)}</Ticker> : <span className="text-good">Pilar Soto</span>}
      expanded={(close) => (
        <div className="flex flex-wrap items-center gap-3">
          <IslandPiece name="face"><Avatar size="lg" name="Pilar Soto" decorative /></IslandPiece>
          <div className="min-w-24 flex-1">
            <p className="truncate text-title font-semibold">Pilar Soto</p>
            <p className="truncate text-small text-ink-3">{talking ? <Ticker>{clock(seconds)}</Ticker> : "About the alder table"}</p>
          </div>
          <div className="ms-auto flex gap-3">
            {talking && <IconButton size="lg" variant="secondary" label="Loudspeaker"><Volume2 aria-hidden /></IconButton>}
            <IconButton size="lg" variant="danger" label={talking ? "Hang up" : "Decline"} onClick={onEnd}><PhoneOff aria-hidden /></IconButton>
            {!talking && <IconButton size="lg" variant="primary" label="Answer" onClick={() => { setTalking(true); close(); }}><Phone aria-hidden /></IconButton>}
          </div>
        </div>
      )}
    />
  );
}

/** Start one thing, then another. The most important has the pill, and the next comes away from it. Press the pill, or pull it down as far as it goes. */
export function GoingOn() {
  const [on, setOn] = useState({ glue: true, radio: false, call: false });
  const set = (name: keyof typeof on, value: boolean) => setOn((now) => ({ ...now, [name]: value }));
  return (
    <div className="-m-5 w-[calc(100%+2.5rem)] sm:-m-8 sm:w-[calc(100%+4rem)]">
      <div className="relative isolate h-80 overflow-clip">
        <LampPicture className="absolute inset-0" />
        <Island contained label="Going on now" rest="Holt & Kane">
          {on.glue && <Glue onEnd={() => set("glue", false)} />}
          {on.radio && <Radio />}
          {on.call && <Call onEnd={() => set("call", false)} />}
        </Island>
      </div>
      <div className="flex flex-wrap justify-center gap-2 border-t border-line p-4">
        <ToggleButton pressed={on.glue} onPressedChange={(value) => set("glue", value)} icon={<Hourglass aria-hidden />}>Glue drying</ToggleButton>
        <ToggleButton pressed={on.radio} onPressedChange={(value) => set("radio", value)} icon={<AudioLines aria-hidden />}>Music</ToggleButton>
        <ToggleButton pressed={on.call} onPressedChange={(value) => set("call", value)} icon={<Phone aria-hidden />}>A call</ToggleButton>
      </div>
    </div>
  );
}

/** In glass and at the bottom, for what a hand has to reach. The card comes up to its own edge, for a map. */
export function InGlass() {
  const [far, setFar] = useState(0.36);
  const road = "M-10 128C50 128 62 84 112 84s46 48 104 40 54-66 100-70 54 22 90 12";
  return (
    <div className="relative isolate -m-5 h-96 w-[calc(100%+2.5rem)] overflow-clip sm:-m-8 sm:w-[calc(100%+4rem)]">
      <LogsPicture className="absolute inset-0" />
      <Island contained at="bottom" variant="glass" label="The van">
        <IslandActivity
          id="van"
          label="The van with the oak"
          flush
          icon={<Truck aria-hidden className="text-accent-ink" />}
          compact={<span>{Math.round((1 - far) * 25)} min away</span>}
          expanded={
            <div>
              <svg aria-hidden viewBox="0 0 360 160" className="block w-full bg-surface-3" fill="none" strokeLinecap="round">
                <g className="stroke-surface" strokeWidth="7"><path d="M40 -10 70 170M150 -10l-24 180M250 -10l30 180M-10 40l380-24M-10 100l380 44" /></g>
                <path d={road} className="stroke-line-strong" strokeWidth="7" />
                <path d={road} className="stroke-accent" strokeWidth="7" pathLength="1" strokeDasharray={`${far} 1`} />
              </svg>
              <div className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-title font-semibold">{Math.round((1 - far) * 25)} minutes away</p>
                  <p className="truncate text-small text-ink-3">Eleven boards of oak, to Harbour School</p>
                </div>
                <Button size="sm" onClick={() => setFar(far > 0.85 ? 0.1 : far + 0.16)}>Later</Button>
              </div>
            </div>
          }
        />
      </Island>
    </div>
  );
}
