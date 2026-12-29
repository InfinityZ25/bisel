import { Button, Combo, Pops, Stat, Ticker, type PopsHandle } from "@bisel/react";
import { Hammer, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

const tones = ["accent", "highlight", "warn", "bad"] as const;
const words = ["Warm", "Steady hand", "On a roll", "Unstoppable"];

/** It swings with your hand. Every hit makes it jump and lean the other way. It gets hotter as it grows, and the ring is how long you have. Press quickly, then stop. */
export function Basic() {
  const pops = useRef<PopsHandle>(null);
  const combo = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(7);
  const [best, setBest] = useState(18);
  const [waiting, setWaiting] = useState(true);
  const hit = () => {
    setWaiting(false);
    setCount(count + 1);
    setBest(Math.max(best, count + 1));
  };
  return (
    <div className="grid justify-items-center gap-6 pt-6">
      <Pops ref={pops} most={4} />
      <Combo
        ref={combo}
        count={count}
        paused={waiting}
        size={144}
        label="nails in a row"
        onHeat={(heat) => pops.current?.pop(words[heat - 1], { at: combo.current, tone: tones[heat - 1], weight: 0.75 })}
        onLost={() => setCount(0)}
      />
      <Button size="lg" variant="primary" icon={<Hammer aria-hidden />} onClick={hit}>Hit it</Button>
      <p className="text-small text-ink-3">Best today <Ticker className="font-medium text-ink-2">{best}</Ticker></p>
    </div>
  );
}

/** Figures that leap off whatever they came from. Light ones fly and drift. Heavy ones land with a slam, hang for a moment and drop. */
export function Figures() {
  const pops = useRef<PopsHandle>(null);
  const total = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(1240);
  const add = (points: number, from: Element, critical = false) => {
    setScore((now) => now + points);
    if (critical) pops.current?.pop("Perfect", { at: from, tone: "warn", weight: 1 });
    pops.current?.pop(points > 0 ? `+${points}` : `−${-points}`, { at: critical ? total.current : from, tone: points > 0 ? (critical ? "warn" : "good") : "bad", weight: Math.min(0.6, Math.abs(points) / 150) });
  };
  return (
    <div className="grid justify-items-center gap-6">
      <Pops ref={pops} />
      <div ref={total}><Stat label="Points" value={<Ticker>{score.toLocaleString("en-US")}</Ticker>} /></div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={(event) => add(25, event.currentTarget)}>Clean cut</Button>
        <Button onClick={(event) => add(-8, event.currentTarget)}>Splinter</Button>
        <Button icon={<Sparkles aria-hidden />} onClick={(event) => add(150, event.currentTarget, true)}>Perfect joint</Button>
      </div>
    </div>
  );
}
