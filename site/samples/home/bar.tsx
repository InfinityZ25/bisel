import { Avatar, Button, FloatingBar, HoldButton, IconButton, Slider, Ticker, WheelPicker, WheelPickerGroup, cn, toast } from "@bisel/react";
import { BellRing, DoorOpen, Music2, Pause, PhoneOff, Play, Plus, SkipForward, Square, Timer, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { VISITOR, tracks, type Track } from "./data.js";

export type Shape = "music" | "timer" | "ringing" | "door" | "open";
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;
const upTo = (count: number, step = 1) => Array.from({ length: count / step }, (_, index) => String(index * step).padStart(2, "0"));
const minutes = upTo(60);
const seconds = upTo(60, 5);

function Cover({ track, className }: { track: Track; className?: string }) {
  const ink = (light: number, turn = 0) => `oklch(${light} 0.09 ${track.hue + turn})`;
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={cn("size-10 shrink-0 rounded-item", className)}>
      <path d="M0 0h40v40H0z" fill={ink(0.82)} />
      <circle cx="27" cy="14" r="8" fill={ink(0.95, 40)} />
      <path d="M0 27q10-7 20 0t20 0v13H0z" fill={ink(0.58)} /><path d="M0 33q10-6 20 0t20 0v7H0z" fill={ink(0.42)} />
    </svg>
  );
}

/** What the camera on the landing sees. */
function Landing({ someone }: { someone: boolean }) {
  return (
    <svg role="img" aria-label={someone ? `${VISITOR} on the landing, waving` : "The landing, with nobody on it"} viewBox="0 0 120 84" className="h-21 w-30 shrink-0 rounded-card">
      <path d="M0 0h120v84H0z" fill="#d9cfbf" /><path d="M0 62h120v22H0z" fill="#b59f82" /><path d="M0 60h120v3H0z" fill="#a48d6e" />
      <path d="M80 14h26v48H80z" fill="#8a6242" /><path d="M83 17h20v45H83z" fill="#a47850" /><circle cx="100" cy="41" r="1.6" fill="#f1d9a4" />
      <path d="M12 62V34h18v28zM12 34h18" fill="none" stroke="#8a6242" strokeWidth="2.5" /><path d="M8 24h26" stroke="#c9bba5" strokeWidth="5" />
      {someone && (
        <g>
          <path d="M34 84q1-31 22-31t22 31z" fill="#c96f4a" /><path d="M50 50h12v9q-6 5-12 0z" fill="#dca987" /><circle cx="56" cy="38" r="14" fill="#e8bb9a" />
          <path d="M41 40q-2-20 15-20t15 20q-3-9-9-11-10 4-18 1-3 4-3 10z" fill="#e9e6e1" /><circle cx="56" cy="19" r="6" fill="#e9e6e1" />
          <circle cx="51" cy="39" r="1.5" fill="#4a3428" /><circle cx="61" cy="39" r="1.5" fill="#4a3428" /><path d="M51 45q5 4 10 0" fill="none" stroke="#a4553d" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M46 39h10M56 39h10" stroke="#6b7a80" strokeWidth="1" /><circle cx="51" cy="39" r="4.2" fill="none" stroke="#6b7a80" strokeWidth="1.2" /><circle cx="61" cy="39" r="4.2" fill="none" stroke="#6b7a80" strokeWidth="1.2" />
          <path d="M76 72q8-8 7-22" fill="none" stroke="#c96f4a" strokeWidth="8" strokeLinecap="round" /><circle cx="83" cy="46" r="5" fill="#e8bb9a" />
        </g>
      )}
    </svg>
  );
}

export type BarProps = {
  shape: Shape;
  onShape: (shape: Shape) => void;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  /** Somebody is there: the bell has rung and nobody has been let in or sent away. */
  someone: boolean;
  onLetIn: () => void;
  onSendAway: () => void;
  className?: string;
};

/** One bar for whatever is going on: the music, the kitchen timer, the front door. */
export function GoingOn({ shape, onShape, playing, onPlaying, someone, onLetIn, onSendAway, className }: BarProps) {
  const [at, setAt] = useState(0);
  const [spent, setSpent] = useState(48);
  const track = tracks[at];
  const next = () => {
    setAt((now) => (now + 1) % tracks.length);
    setSpent(0);
  };
  const [choice, setChoice] = useState({ minutes: "08", seconds: "00" });
  /** Seconds left, and out of how many. Null when no timer is set. */
  const [timer, setTimer] = useState<{ left: number; of: number; running: boolean } | null>(null);
  const [talked, setTalked] = useState(0);
  const latest = useRef({ onShape, next });
  useEffect(() => {
    latest.current = { onShape, next };
  });

  useEffect(() => {
    if (!playing) return;
    const tick = setInterval(() => setSpent((now) => now + 1), 1000);
    return () => clearInterval(tick);
  }, [playing]);
  useEffect(() => {
    if (spent >= track.seconds) latest.current.next();
  }, [spent, track]);

  const running = Boolean(timer?.running && timer.left > 0);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setTimer((now) => now && { ...now, left: Math.max(0, now.left - 1) }), 1000);
    return () => clearInterval(tick);
  }, [running]);
  const finished = timer?.left === 0;
  useEffect(() => {
    // It asks for attention, after whoever is at the door.
    if (finished && shape === "music") latest.current.onShape("timer");
  }, [finished, shape]);

  const talking = shape === "door";
  useEffect(() => {
    if (!talking) return setTalked(0);
    const tick = setInterval(() => setTalked((now) => now + 1), 1000);
    return () => clearInterval(tick);
  }, [talking]);

  const line = "my-2 w-px self-stretch bg-line max-sm:hidden";
  const shapes: Record<string, ReactNode> = {
    music: (
      <div className="flex w-124 max-w-full flex-wrap items-center gap-x-3 gap-y-1 p-2 ps-2.5">
        <Cover track={track} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body leading-5 font-medium text-ink">{track.title}</p>
          <p className="truncate text-caption text-ink-3">{track.by}</p>
        </div>
        <div className="nido-scrub flex w-44 items-center gap-2.5 max-sm:order-last max-sm:w-full max-sm:px-1.5 max-sm:pb-1">
          <Ticker className="w-7 shrink-0 text-caption text-ink-3 max-sm:text-start">{time(spent)}</Ticker>
          <Slider aria-label="Place in the song" max={track.seconds} value={Math.min(spent, track.seconds)} format={time} bubble onValueChange={setSpent} />
        </div>
        <div className="flex items-center gap-0.5">
          <IconButton label={playing ? "Pause" : "Play"} onClick={() => onPlaying(!playing)}>
            <span className="bisel-swap [&_svg]:size-4.5"><Pause aria-hidden data-hidden={!playing || undefined} fill="currentColor" /><Play aria-hidden data-hidden={playing || undefined} fill="currentColor" /></span>
          </IconButton>
          <IconButton label="Next song" onClick={next}><SkipForward aria-hidden fill="currentColor" /></IconButton>
          <span aria-hidden className={line} />
          {timer ? <Button variant="ghost" aria-label={`Timer, ${time(timer.left)} left`} icon={<Timer aria-hidden />} className="px-3" onClick={() => onShape("timer")}><Ticker>{time(timer.left)}</Ticker></Button> : <IconButton label="Set a timer" onClick={() => onShape("timer")}><Timer aria-hidden /></IconButton>}
        </div>
      </div>
    ),
    setting: (
      <div className="flex max-w-full items-center gap-4 p-2.5 ps-3">
        <WheelPickerGroup label="Timer" className="w-48 max-sm:w-42">
          <WheelPicker label="Minutes" options={minutes} loop rows={3} unit="min" value={choice.minutes} onValueChange={(value) => setChoice((now) => ({ ...now, minutes: value }))} />
          <WheelPicker label="Seconds" options={seconds} loop rows={3} unit="s" value={choice.seconds} onValueChange={(value) => setChoice((now) => ({ ...now, seconds: value }))} />
        </WheelPickerGroup>
        <div className="grid gap-1.5">
          <Button
            variant="primary"
            icon={<Play aria-hidden />}
            disabled={Number(choice.minutes) + Number(choice.seconds) === 0}
            onClick={() => {
              const of = Number(choice.minutes) * 60 + Number(choice.seconds);
              setTimer({ left: of, of, running: true });
            }}
          >
            Start
          </Button>
          <Button variant="ghost" onClick={() => onShape("music")}>Not now</Button>
        </div>
      </div>
    ),
    counting: timer && (
      <div className="flex items-center gap-3.5 p-2 pe-2.5">
        <span className="relative grid size-13 shrink-0 place-items-center rounded-full">
          <svg aria-hidden viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4" strokeLinecap="round">
            <circle cx="26" cy="26" r="23" className="stroke-surface-3" />
            <circle cx="26" cy="26" r="23" pathLength="1" strokeDasharray="1 1" className="stroke-accent transition-[stroke-dashoffset] duration-1000 ease-linear" style={{ strokeDashoffset: 1 - timer.left / timer.of }} />
          </svg>
          <Timer aria-hidden className="size-4.5 text-ink-3" />
        </span>
        <div className="w-22">
          <p className="text-caption text-ink-3">{timer.running ? "In the kitchen" : "Paused"}</p>
          <Ticker className="text-heading leading-6 font-semibold text-ink">{time(timer.left)}</Ticker>
        </div>
        <div className="flex gap-0.5">
          <Button variant="ghost" className="px-3" aria-label="One more minute" onClick={() => setTimer({ ...timer, left: timer.left + 60, of: Math.max(timer.of, timer.left + 60) })}>+1</Button>
          <IconButton label={timer.running ? "Pause the timer" : "Carry on"} onClick={() => setTimer({ ...timer, running: !timer.running })}>{timer.running ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
          <IconButton label="Stop the timer" onClick={() => { const was = timer; setTimer(null); onShape("music"); toast("Timer stopped", { action: { label: "Undo", onSelect: () => setTimer(was) } }); }}><Square aria-hidden /></IconButton>
          <IconButton label="Back to the music" onClick={() => onShape("music")}><Music2 aria-hidden /></IconButton>
        </div>
      </div>
    ),
    finished: timer && (
      <div className="flex items-center gap-3 p-2 ps-4">
        <BellRing aria-hidden className="size-5 shrink-0 text-accent-ink" />
        <div className="min-w-0 pe-2">
          <p className="font-medium text-ink">Time’s up</p>
          <p className="text-caption text-ink-3">{time(timer.of)} in the kitchen</p>
        </div>
        <Button icon={<Plus aria-hidden />} onClick={() => setTimer({ left: 60, of: 60, running: true })}>1 min</Button>
        <Button variant="primary" onClick={() => { setTimer(null); onShape("music"); }}>Done</Button>
      </div>
    ),
    ringing: (
      <div className="flex w-100 max-w-full items-center gap-3 p-3">
        <Avatar name={VISITOR} size="lg" decorative />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{VISITOR} is at the door</p>
          <p className="text-small text-ink-3">Jonas’s mother, with cake</p>
        </div>
        <IconButton label="Not now" variant="secondary" onClick={onSendAway}><X aria-hidden /></IconButton>
        <Button variant="primary" onClick={() => onShape("door")}>Answer</Button>
      </div>
    ),
    door: (
      <div className="flex max-w-full items-center gap-4 p-3 pe-4">
        <Landing someone={someone} />
        <div className="grid min-w-0 gap-2.5">
          <div>
            <p className="truncate font-semibold text-ink">{someone ? VISITOR : "Nobody’s there"}</p>
            <p className="text-small text-ink-3">{someone ? <>On the landing, <Ticker>{time(talked)}</Ticker></> : "The front door is locked"}</p>
          </div>
          <div className="flex gap-2">
            <HoldButton tone="primary" size="sm" duration={900} done="It’s open" icon={<DoorOpen aria-hidden />} onHold={onLetIn}>{someone ? "Hold to let her in" : "Hold to open"}</HoldButton>
            <IconButton size="sm" label={someone ? "Hang up" : "Close"} onClick={() => (someone ? onSendAway() : onShape("music"))}>{someone ? <PhoneOff aria-hidden className="text-bad" /> : <X aria-hidden />}</IconButton>
          </div>
        </div>
      </div>
    ),
    open: (
      <div className="flex h-12 items-center gap-2.5 px-5">
        <DoorOpen aria-hidden className="size-4.5 text-accent-ink" />
        <span className="font-medium text-ink">The door’s open</span>
      </div>
    ),
  };
  const id = shape !== "timer" ? shape : !timer ? "setting" : finished ? "finished" : "counting";
  return <FloatingBar id={id} label="Going on now" className={className}>{shapes[id]}</FloatingBar>;
}
