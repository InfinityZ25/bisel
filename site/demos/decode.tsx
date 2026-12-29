import { Button, Decode, Segmented } from "@bisel/react";
import { KeyRound } from "lucide-react";
import { useState } from "react";

const drawers = ["Locked", "Checking the key", "Drawer 14 is open"];

/** Letters come clear one after another. Each word becomes the next the same way. It’s all read in under a second, the width goes along with it, and to a screen reader it’s only the word. */
export function Basic() {
  const [step, setStep] = useState(0);
  return (
    <div className="grid justify-items-center gap-7">
      <Decode className="text-[clamp(1.75rem,7vw,3rem)] leading-tight font-semibold tracking-[-0.03em] text-ink">{drawers[step % 3]}</Decode>
      <Button icon={<KeyRound aria-hidden />} onClick={() => setStep(step + 1)}>{["Try the key", "Turn it", "Lock it again"][step % 3]}</Button>
    </div>
  );
}

const finds = ["Walnut, quartersawn", "Oak, air dried", "Elm, spalted", "Ash, steam bent"];

/** From its start, its middle, or anywhere. For a short label that has just been found or worked out: a sentence done this way would only be a wait. */
export function From() {
  const [from, setFrom] = useState<"start" | "middle" | "random">("middle");
  const [find, setFind] = useState(0);
  return (
    <div className="grid w-full max-w-md gap-6">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-1.5">
        <dt className="text-small text-ink-3">Sample</dt>
        <dd className="text-body text-ink-2 tabular-nums">No. 0{41 + find}</dd>
        <dt className="text-small text-ink-3">It’s</dt>
        <dd><Decode from={from} className="text-heading font-semibold text-ink">{finds[find]}</Decode></dd>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Comes clear from" value={from} onValueChange={(value) => setFrom(value as typeof from)} options={[{ value: "start", label: "Start" }, { value: "middle", label: "Middle" }, { value: "random", label: "Anywhere" }]} />
        <Button onClick={() => setFind((find + 1) % finds.length)}>Read another</Button>
      </div>
    </div>
  );
}
