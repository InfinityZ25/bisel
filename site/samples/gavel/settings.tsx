/* How he goes about it, and how much of it is heard and felt. */
import { FeelSettings, Segmented } from "@bisel/react";

import { change } from "./keep.js";
import type { Pace } from "./sale.js";

const paces: { value: Pace; label: string; says: string }[] = [
  { value: "brisk", label: "Brisk", says: "As he likes it. A lot takes half a minute." },
  { value: "unhurried", label: "Unhurried", says: "Nearly twice as long for everything, and nobody minds." },
  { value: "hand", label: "By hand", says: "No clock at all. The hammer waits until you let it come down." },
];
export default function Choices({ pace, waits }: { pace: Pace; waits?: boolean }) {
  return (
    <>
      {waits && <p className="mb-3 border-b border-line pb-3 text-small text-ink-2">Nothing’s sold while this is open. He’s polishing the hammer.</p>}
      <p className="mb-2 text-body font-medium">The auctioneer</p>
      <Segmented full size="sm" label="The auctioneer" value={pace} onValueChange={(to: Pace) => change({ pace: to })} options={paces.map(({ value, label }) => ({ value, label }))} />
      <p className="mt-2 mb-4 text-small text-ink-3">{paces.find((each) => each.value === pace)!.says}</p>
      <FeelSettings className="border-t border-line pt-4" />
    </>
  );
}
