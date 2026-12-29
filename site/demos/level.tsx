import { Button, Level, Slider, type LevelHandle } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

const names = ["Kick", "Snare", "Hat", "Toms", "Bass", "Keys", "Pad", "Strings", "Voice", "Echo", "Left", "Right"];

/** Twelve of them on every frame. Each rises at once, falls slowly, and leaves the highest lamp lit for a moment. */
export function Desk() {
  const levels = useRef<(LevelHandle | null)[]>([]);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const play = (now: number) => {
      levels.current.forEach((level, index) => {
        const beat = (now / (index < 4 ? 480 + index * 240 : 960)) % 1;
        level?.set(index < 4 ? 96 * Math.exp(-beat * 6) : 46 + 24 * Math.sin(now / (300 + index * 47)) * Math.sin(now / 1700 + index) + 14 * Math.random());
      });
      frame = requestAnimationFrame(play);
    };
    frame = requestAnimationFrame(play);
    return () => {
      cancelAnimationFrame(frame);
      levels.current.forEach((level) => level?.set(0));
    };
  }, [playing]);
  return (
    <div className="grid justify-items-center gap-6">
      <div className="grid grid-cols-4 gap-x-5 gap-y-6 sm:grid-cols-6 lg:grid-cols-12">
        {names.map((name, index) => (
          <div key={name} className="grid w-10 justify-items-center gap-2">
            <Level ref={(level) => { levels.current[index] = level; }} peak label={name} value={0} zones={[{ from: 0, tone: "good" }, { from: 68, tone: "warn" }, { from: 87, tone: "bad" }]} />
            <span className="text-caption text-ink-2">{name}</span>
          </div>
        ))}
      </div>
      <Button onClick={() => setPlaying(!playing)}>{playing ? "Stop" : "Play something"}</Button>
    </div>
  );
}

/** Lamps, a smooth bar, or steps for a signal. Lying down it’s as wide as its place. */
export function Looks() {
  const [charge, setCharge] = useState(72);
  const zones = [{ from: 0, tone: "bad" }, { from: 20, tone: "warn" }, { from: 40, tone: "accent" }] as const;
  return (
    <div className="grid w-full max-w-sm gap-6">
      <Level orientation="horizontal" label="Drill battery" lamps={20} value={charge} zones={zones} format={(value) => `${value} %`} />
      <Level orientation="horizontal" look="bar" label="Drill battery, smooth" value={charge} zones={zones} format={(value) => `${value} %`} />
      <div className="flex items-end justify-between gap-6">
        <Level look="steps" label="Signal" value={charge} />
        <Level look="steps" label="Signal in the yard" lamps={4} tone="good" value={charge * 0.7} />
        <Slider aria-label="Charge" className="max-w-48" value={charge} onValueChange={setCharge} />
      </div>
    </div>
  );
}
