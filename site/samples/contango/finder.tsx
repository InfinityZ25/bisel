import { Button, Menu, MenuItem, Scatter } from "@bisel/react";
import { ChevronDown } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { useSeen } from "./beat.js";
import { floor } from "./floor.js";
import { sayShare } from "./model/account.js";
import { families, instruments } from "./model/names.js";
import { useTall } from "./tall.js";
import { focus, useStore } from "./store.js";

/** What can be asked of all of them. */
const asks = {
  today: { name: "Up or down today", format: (value: number) => sayShare(value, 1), of: (at: number) => floor.market.change(at) },
  lately: { name: "In the last half hour", format: (value: number) => sayShare(value, 1), of: (at: number) => (1 + floor.market.change(at)) / (1 + floor.market.change(at, Math.max(60, floor.market.time - 1800))) - 1 },
  swing: {
    name: "From the lowest to the highest", format: (value: number) => `${(value * 100).toFixed(1)}%`,
    of: (at: number) => {
      const [, high, low] = floor.market.dayBar(at);
      return high / low - 1;
    },
  },
  place: {
    name: "Where it is between the two", format: (value: number) => `${Math.round(value * 100)}%`,
    of: (at: number) => {
      const [, high, low, close] = floor.market.dayBar(at);
      return high > low ? (close - low) / (high - low) : 0.5;
    },
  },
  busy: { name: "Traded, against an ordinary day", format: (value: number) => `${value.toFixed(1)}×`, of: (at: number) => floor.market.dayBar(at)[4] / instruments[at].traded / Math.max(0.02, floor.market.time / 30_600) },
} as const;
type Ask = keyof typeof asks;

/** All sixty of them by two things you ask about. Draw round the ones you like, and they're listed. */
export function Finder({ onPick }: { onPick?: () => void }) {
  const looking = useStore((state) => state.looking);
  const [across, setAcross] = useState<Ask>("today");
  const [up, setUp] = useState<Ask>("busy");
  const [picked, setPicked] = useState<Uint32Array | null>(null);
  const over = useRef(false);
  const last = useRef<{ x: number[]; y: number[] } | null>(null);
  const host = useRef<HTMLDivElement>(null);
  // In a narrow column its legend needs three lines, and what's left is for the picture.
  const narrow = useTall(host, 600, "clientWidth") < 420;
  const { x, y } = useSeen(() => {
    // It doesn't move under a hand.
    if (over.current && last.current) return last.current;
    const round = (value: number) => Math.round(value * 1e4) / 1e4;
    return (last.current = { x: instruments.map(({ index }) => round(asks[across].of(index))), y: instruments.map(({ index }) => round(asks[up].of(index))) });
  }, 2500, [across, up, looking]);
  const kinds = useMemo(() => instruments.map(({ family }) => family), []);
  const axis = (value: Ask, choose: (next: Ask) => void, label: string) => (
    <Menu label={label} align="start" trigger={<button type="button" className="focus-ring flex h-7 min-w-0 cursor-pointer items-center gap-1 rounded-item px-1.5 text-small text-ink-2 hover:bg-surface-3 touch:h-10"><span className="text-ink-3">{label}</span><span className="truncate font-medium text-ink">{asks[value].name}</span><ChevronDown aria-hidden className="size-3.5 shrink-0" /></button>}>
      {(Object.keys(asks) as Ask[]).map((each) => <MenuItem key={each} checked={each === value} onSelect={() => { over.current = false; choose(each); setPicked(null); }}>{asks[each].name}</MenuItem>)}
    </Menu>
  );
  return (
    <div className="flex h-full flex-col" onPointerEnter={() => void (over.current = true)} onPointerLeave={() => void (over.current = false)}>
      <div className="flex shrink-0 flex-wrap items-center border-b border-line px-1.5 py-1">{axis(up, setUp, "Up")}{axis(across, setAcross, "Across")}</div>
      <div ref={host} className="min-h-0 flex-1 overflow-hidden px-2 pt-1 pb-1">
        <Scatter
          key={`${across}|${up}`}
          label={`${asks[up].name} against ${asks[across].name.toLowerCase()}`}
          x={x} y={y} xAxis={{ format: asks[across].format }} yAxis={{ format: asks[up].format }}
          kind={kinds} kinds={[...families]} names={instruments.map(({ code }) => code)}
          labels={10} defaultTool="lasso" picked={picked ?? undefined} onPickedChange={setPicked}
          edges={!narrow}
          height="fill"
        />
      </div>
      {picked && picked.length > 0 && (
        <div className="flex max-h-20 shrink-0 flex-wrap gap-1 overflow-y-auto border-t border-line bg-surface-2 p-2">
          {[...picked].map((at) => instruments[at]).map(({ code, name }) => <Button key={code} size="sm" variant="secondary" title={name} onClick={() => { focus(code); onPick?.(); }}>{code}</Button>)}
        </div>
      )}
    </div>
  );
}
