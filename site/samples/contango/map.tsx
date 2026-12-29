import { Treemap, cn, type TreemapItem } from "@bisel/react";
import { useMemo } from "react";

import { useSeen } from "./beat.js";
import { Gain } from "./bits.js";
import { floor } from "./floor.js";
import { sayMoney, sayShare } from "./model/account.js";
import { families, instruments } from "./model/names.js";
import { focus, useStore } from "./store.js";

/** What changes hands of each in an ordinary day, in money. */
const worth = instruments.map(({ traded, price }) => traded * price);
const all = worth.reduce((sum, each) => sum + each, 0);
const sayWorth = (value: number) => (value >= 1e9 ? `¤${(value / 1e9).toFixed(1)}bn` : value >= 1e6 ? `¤${(value / 1e6).toFixed(1)}m` : sayMoney(Math.round(value / 1000) * 1000, false));
const kin = families.map((_, family) => instruments.reduce((sum, one) => sum + (one.family === family ? worth[one.index] : 0), 0));
const part = (value: number, of: number) => {
  const share = (value / of) * 100;
  return `${share < 1 ? "under 1" : Math.round(share)}%`;
};
/** One of them, a family or everything: what it comes to, and how much that is of what it's in. */
function say(value: number): string {
  const one = instruments[worth.indexOf(value)];
  if (one) return `${sayWorth(value)}, ${part(value, all)} of all, ${part(value, kin[one.family])} of ${families[one.family]}`;
  return value >= all * 0.999 ? sayWorth(value) : `${sayWorth(value)}, ${part(value, all)} of all`;
}

/** The whole market at once: as large as what changes hands of it in a day, and coloured by how its day has gone. */
export function MarketMap({ onPick }: { onPick?: () => void }) {
  const looking = useStore((state) => state.looking);
  const changes = useSeen(() => instruments.map(({ index }) => Math.round(floor.market.change(index) * 5000) / 5000), 1500, [looking]);
  const items = useMemo(() => families.map((name, family): TreemapItem => ({
    id: name, name,
    children: instruments.filter((one) => one.family === family).map((one) => ({ id: one.code, name: one.code, value: worth[one.index], shade: changes[one.index] })),
  })), [changes]);
  // Who has moved the most may be one of the smallest, with no room on it for a word.
  const moved = useMemo(() => [...instruments].sort((one, other) => Math.abs(changes[other.index]) - Math.abs(changes[one.index])).slice(0, 5), [changes]);
  const pick = (code: string) => {
    focus(code);
    onPick?.();
  };
  return (
    <div className="@container flex h-full flex-col overflow-hidden px-2 pt-1.5">
      <div className="min-h-0 flex-1">
        <Treemap
          label="The market, by how much is traded in a day and how this one has gone"
          name="Everything"
          items={items}
          figure="shade"
          shade={{ label: "Today", middle: 0, from: -0.03, to: 0.03, format: (value) => sayShare(value, 1) }}
          format={say}
          height="fill"
          onPick={pick}
        />
      </div>
      <div role="group" aria-label="Moved the most" className="flex h-9 shrink-0 items-center gap-0.5 border-t border-line text-small @max-md:justify-between @max-md:gap-0 @max-md:text-caption touch:h-12">
        <span className="shrink-0 pe-1 text-caption text-ink-3 @max-lg:hidden">Moved the most</span>
        {moved.map(({ code, name, index }, at) => <button key={code} type="button" title={name} onClick={() => pick(code)} className={cn("focus-ring-inset flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-item px-1.5 hover:bg-surface-3 @max-md:gap-1 @max-md:px-1 touch:h-11", at > 3 && "@max-[21rem]:hidden")}><span className="font-medium">{code}</span><Gain value={changes[index]}>{sayShare(changes[index], 1)}</Gain></button>)}
      </div>
    </div>
  );
}
