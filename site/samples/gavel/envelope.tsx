/* An absentee bid: the most you'd give, on paper, under wax. The auctioneer bids for you, and never more than he has to. */
import { Dialog, HoldButton, NumberStepper, land, sound } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { chairOf, coming, promiseOf, type House } from "./house.js";
import { change } from "./keep.js";
import { lotOf } from "./lots.js";
import { affords, costs, pounds, stepAt, under } from "./money.js";
import { opensAt } from "./sale.js";
import { Wax } from "./stamp.js";

export function Envelope({ lot: id, house, onClose }: { lot: string | null; house: House; onClose: () => void }) {
  // What was being written stays on it while it's put away.
  const [lot, setLot] = useState(id);
  if (id && id !== lot) setLot(id);
  return (
    <Dialog open={id !== null} onClose={onClose} title="A letter to the auctioneer" description="He bids for you, no more than he has to and never past what it says." size="sm" sheet className="gavel-letter">
      {lot && <Letter key={lot} lot={lot} house={house} onClose={onClose} />}
    </Dialog>
  );
}

function Letter({ lot: id, house, onClose }: { lot: string; house: House; onClose: () => void }) {
  const lot = lotOf(id);
  const { entries } = coming(house);
  const least = opensAt({ lot: id });
  const most = Math.max(least, affords(house.purse));
  const [amount, setAmount] = useState(() => Math.min(most, Math.max(least, under(lot.estimate[1]))));
  const [sealed, setSealed] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const others = Object.entries(house.letters).reduce((sum, [each, up]) => sum + (each === id ? 0 : costs(up)), 0);
  const all = others + costs(amount);
  useEffect(() => {
    if (!sealed) return;
    const timer = setTimeout(() => {
      change((now) => ({ ...now, letters: { ...now.letters, [id]: amount } }));
      onClose();
    }, 900);
    return () => clearTimeout(timer);
  }, [sealed, amount, id, onClose]);
  const poor = affords(house.purse) < least;
  return (
    <div className="gavel-letter-in">
      <div ref={paper} className="gavel-envelope" data-sealed={sealed || undefined}>
        <p className="gavel-envelope-to">Lot {entries.findIndex((entry) => entry.lot === id) + 1}, {lot.title}</p>
        <p className="gavel-envelope-sum">up to {pounds(amount)}</p>
        <p className="gavel-envelope-from">From number {chairOf(house.standing).paddle}</p>
        <span className="gavel-envelope-wax"><Wax className="size-full" /></span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span id="gavel-upto" className="text-body font-medium">Up to</span>
        <NumberStepper aria-labelledby="gavel-upto" value={amount} min={least} max={most} step={stepAt(amount)} format={pounds} onValueChange={(to) => setAmount(Math.min(most, Math.max(least, to)))} disabled={sealed || poor} />
      </div>
      <p className="text-small text-pretty text-ink-3">
        {poor ? "There isn’t enough in the purse even to begin."
          : all > house.purse ? `If every letter wins you’d owe ${pounds(all)}, and you have ${pounds(house.purse)}. The last ones will be sent back.`
          : all > promiseOf(house) ? `If ${others ? "every letter" : "it"} wins you’d owe ${pounds(all)}. You promised yourself ${pounds(promiseOf(house))}.`
          : `With the house’s fifth that’s ${pounds(costs(amount))} at most. The house says ${pounds(lot.estimate[0])}–${lot.estimate[1].toLocaleString("en-GB")}.`}
      </p>
      <HoldButton tone="primary" size="lg" duration={900} disabled={poor} done="Sealed" onHold={() => {
        setSealed(true);
        land(paper.current, 0.4);
        sound("thud", { pitch: -3, volume: 0.5, delay: 20 });
      }}>Hold to press the seal</HoldButton>
    </div>
  );
}
