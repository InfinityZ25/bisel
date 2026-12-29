import { Avatar, Button, FloatingBar, IconButton, Progress, Segmented, Ticker } from "@bisel/react";
import { Check, Pause, Phone, PhoneOff, Play, Square, Timer, Upload } from "lucide-react";
import { useEffect, useState } from "react";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Counts up while it's running. */
function useSeconds(running: boolean, from = 0) {
  const [seconds, setSeconds] = useState(from);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((now) => now + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return [seconds, setSeconds] as const;
}

/** One bar, whatever is going on. Go from one to another, and change your mind half-way. With nothing to show it leaves by the bottom edge. */
export function Shapes() {
  const [now, setNow] = useState("timer");
  const [seconds] = useSeconds(now === "timer" || now === "talking", 754);
  const shapes: Record<string, React.ReactNode> = {
    timer: (
      <div className="flex h-11 items-center gap-2.5 px-4">
        <Timer aria-hidden className="size-4 text-accent" />
        <Ticker className="font-medium">{clock(seconds)}</Ticker>
      </div>
    ),
    upload: (
      <div className="w-72 max-w-full px-5 py-3.5">
        <Progress detailed label="Six drawings for Harbour School" value={64} />
      </div>
    ),
    call: (
      <div className="flex w-80 max-w-full items-center gap-3 p-3.5">
        <Avatar name="Pilar Soto" size="lg" decorative className="@max-2xs:hidden" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">Pilar Soto</p>
          <p className="truncate text-small text-ink-3">About the alder table</p>
        </div>
        <IconButton label="Decline" variant="danger" onClick={() => setNow("none")}><PhoneOff aria-hidden /></IconButton>
        <IconButton label="Answer" variant="primary" onClick={() => setNow("talking")}><Phone aria-hidden /></IconButton>
      </div>
    ),
    talking: (
      <div className="flex h-11 items-center gap-2.5 ps-2 pe-1.5">
        <Avatar name="Pilar Soto" size="sm" decorative />
        <span className="font-medium">Pilar Soto</span>
        <Ticker className="text-ink-3">{clock(seconds - 754)}</Ticker>
        <IconButton size="sm" label="Hang up" onClick={() => setNow("none")}><PhoneOff aria-hidden className="text-bad" /></IconButton>
      </div>
    ),
  };
  return (
    <div className="relative flex h-64 w-full max-w-lg justify-center">
      <Segmented
        label="What’s going on"
        className="self-start"
        value={now === "talking" ? "call" : now}
        onValueChange={setNow}
        options={[{ value: "none", label: "Nothing" }, { value: "timer", label: "Timer" }, { value: "upload", label: "Upload" }, { value: "call", label: "Call" }]}
      />
      <FloatingBar contained id={now} label="Going on now">{shapes[now]}</FloatingBar>
    </div>
  );
}

/** Its own buttons change it. The shape is news and is read out once. The seconds aren't. */
export function Hours() {
  const [state, setState] = useState<"idle" | "running" | "kept">("idle");
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useSeconds(state === "running" && !paused);
  useEffect(() => {
    if (state !== "kept") return;
    const timer = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <div className="relative h-32 w-full max-w-lg">
      <FloatingBar contained id={state} label="Hours on the oak bookcase">
        {state === "idle" && (
          <div className="p-1.5">
            <Button variant="ghost" className="rounded-full" icon={<Play aria-hidden />} onClick={() => { setSeconds(0); setPaused(false); setState("running"); }}>Start on the oak bookcase</Button>
          </div>
        )}
        {state === "running" && (
          <div className="flex items-center gap-4 p-2.5 ps-5">
            <div className="w-28">
              <p className="text-small text-ink-3">{paused ? "Paused" : "Oak bookcase"}</p>
              <Ticker className="text-title font-semibold">{clock(seconds)}</Ticker>
            </div>
            <div className="flex gap-1.5">
              <IconButton label={paused ? "Carry on" : "Pause"} onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden /> : <Pause aria-hidden />}</IconButton>
              <IconButton label="Stop" variant="primary" onClick={() => setState("kept")}><Square aria-hidden /></IconButton>
            </div>
          </div>
        )}
        {state === "kept" && (
          <div className="flex h-11 items-center gap-2 px-4">
            <Check aria-hidden className="icon-strong size-4 text-good" />
            <span className="font-medium">{clock(seconds)} kept with the piece</span>
          </div>
        )}
      </FloatingBar>
    </div>
  );
}

/** Over the page. Unless it's told that it's contained, it stays at the bottom of the screen until the work is done. */
export function OnTheScreen() {
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => {
    if (sent === null) return;
    const timer = setTimeout(() => setSent(sent >= 100 ? null : Math.min(100, sent + 8 + ((sent * 7) % 15))), sent >= 100 ? 2200 : 380);
    return () => clearTimeout(timer);
  }, [sent]);
  return (
    <>
      <Button icon={<Upload aria-hidden />} disabled={sent !== null} onClick={() => setSent(0)}>Upload the drawings</Button>
      <FloatingBar id={sent === 100 ? "done" : "sending"} label="Upload">
        {sent === null ? null : sent < 100 ? (
          <div className="w-72 max-w-full px-5 py-3.5"><Progress detailed label="Six drawings" value={sent} /></div>
        ) : (
          <div className="flex h-11 items-center gap-2 px-4">
            <Check aria-hidden className="icon-strong size-4 text-good" />
            <span className="font-medium">Six drawings uploaded</span>
          </div>
        )}
      </FloatingBar>
    </>
  );
}
