import { AutoSize, Button, Input, Reveal, Swap, Switch } from "@bisel/react";
import { useState } from "react";

/** The page makes room for it, and closes up after it. */
export function Basic() {
  const [gift, setGift] = useState(false);
  return (
    <div className="w-full max-w-sm rounded-card p-4 lifted">
      <Switch end label="It’s a present" checked={gift} onCheckedChange={setGift} />
      <Reveal open={gift}>
        <div className="pt-3"><Input aria-label="A note for the box" placeholder="A note for the box" /></div>
      </Reveal>
      <p className="mt-3 border-t border-line pt-3 text-small text-ink-3">Ships on Thursday.</p>
    </div>
  );
}

const steps = [
  { title: "Measure the wall", text: "Width first, at the skirting and again at eye level." },
  { title: "Choose the timber", text: "Oak moves less than ash. If the room is damp, ask for quarter-sawn boards, which stay flat, and let them sit in the room for a week before they’re cut." },
  { title: "Book the van", text: "It takes two people." },
];

/** One step takes the place of another, forwards or back, while the card grows to fit. Swap does the first and AutoSize the second. */
export function Steps() {
  const [{ at, way }, setStep] = useState<{ at: number; way: 1 | -1 }>({ at: 0, way: 1 });
  return (
    <div className="w-full max-w-sm rounded-card lifted">
      <AutoSize>
        <Swap id={at} direction={way}>
          <div className="p-5 pb-1">
            <p className="text-caption text-ink-3">Step {at + 1} of {steps.length}</p>
            <h3 className="mt-0.5 text-title font-semibold text-ink">{steps[at].title}</h3>
            <p className="mt-1 text-body text-ink-2">{steps[at].text}</p>
          </div>
        </Swap>
      </AutoSize>
      <div className="flex justify-between p-5 pt-4">
        <Button variant="ghost" disabled={at === 0} onClick={() => setStep({ at: at - 1, way: -1 })}>Back</Button>
        <Button disabled={at === steps.length - 1} onClick={() => setStep({ at: at + 1, way: 1 })}>Next</Button>
      </div>
    </div>
  );
}
