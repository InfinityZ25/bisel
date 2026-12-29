import { Button, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator, Segmented, SoundToggle, cn, toast } from "@bisel/react";
import { ChevronDown, Keyboard, LayoutGrid, Pencil, Plus, RotateCcw, Settings2, Trash2 } from "lucide-react";
import { Suspense, lazy, useState } from "react";

import { Gain, Rolls, useWorth } from "./bits.js";
import { change, resetDesk, reveal } from "./dock-bar.js";
import { sayGain, sayMoney } from "./model/account.js";
import { close, isOpen, panels, presets, titles } from "./model/desk.js";
import { Say } from "./say.js";
import { deskNow, dropDesk, goDesk, set, useStore } from "./store.js";

const NameDesk = lazy(() => import("./dialogs.js").then(({ NameDesk }) => ({ default: NameDesk })));

/** Its mark: the prices of what's delivered later, each a little dearer than the one before, which is what the word means. */
const Mark = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" className={cn("size-5 shrink-0", className)}>
    <path d="M3 18.5C8 18 9.5 14.5 12.5 11.5S18 6.5 21 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-accent-ink" />
    {[[3, 18.5], [12, 12], [21, 6]].map(([x, y]) => <path key={x} d={`M${x} ${y + 3.6}V21`} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-ink-3" opacity={y > 15 ? 0 : 1} />)}
    <circle cx="12.2" cy="11.8" r="2.6" fill="currentColor" className="text-ink" />
  </svg>
);

export function Top() {
  return (
    <header className="relative z-30 flex h-11 shrink-0 items-center gap-3 border-b border-line bg-surface-2 ps-3 pe-2">
      <span className="flex items-center gap-2 text-body font-semibold tracking-tight"><Mark /><span className="max-lg:hidden">Contango</span></span>
      <Desks />
      <Say />
      <Worth />
      <span className="flex items-center gap-0.5">
        <SoundToggle size="sm" variant="ghost" />
        <IconButton label="Keys" size="sm" className="max-lg:hidden" onClick={() => set({ open: "keys" })}><Keyboard aria-hidden /></IconButton>
        <IconButton label="Settings" size="sm" onClick={() => set({ open: "settings" })}><Settings2 aria-hidden /></IconButton>
      </span>
    </header>
  );
}

/** What it's all worth, and what today has made of it. */
export function Worth({ className }: { className?: string }) {
  const { worth, today, held } = useWorth();
  return (
    <button type="button" onClick={() => reveal("worth")} title={`${held}% of it in the market`} className="focus-ring-inset flex shrink-0 items-baseline gap-2 rounded-item px-1.5 py-1 tabular-nums hover:bg-surface-3">
      <span className={cn("text-body font-semibold", className)}><Rolls>{sayMoney(worth, false)}</Rolls></span>
      <span className="sr-only">, today </span>
      <Gain value={today} className="text-small">{sayGain(today, false)}</Gain>
    </button>
  );
}

/** Those that were here, and your own beside them. Once there are more than there's room for, they're a list. */
function Desks() {
  const desk = useStore((state) => state.desk);
  const desks = useStore((state) => state.desks);
  const names = Object.keys(desks);
  const [asks, setAsks] = useState<{ was: string | null } | null>(null);
  const many = names.length > 3;
  return (
    <span className="flex shrink-0 items-center gap-1">
      {names.length < 7 && <Segmented size="sm" label="Desk" value={desk} onValueChange={goDesk} options={names.map((name) => ({ value: name, label: name }))} className={many ? "max-xl:hidden" : undefined} />}
      {many && (
        <Menu label="Desk" align="start" trigger={<Button size="sm" variant="secondary" className={cn("max-w-40", names.length < 7 && "xl:hidden")}><span className="truncate">{desk}</span><ChevronDown aria-hidden /></Button>}>
          {names.map((name) => <MenuItem key={name} checked={name === desk} onSelect={() => goDesk(name)}>{name}</MenuItem>)}
        </Menu>
      )}
      <DeskMenu onName={(was) => setAsks({ was })} />
      {asks && <Suspense><NameDesk was={asks.was} taken={names} onClose={() => setAsks(null)} /></Suspense>}
    </span>
  );
}
function DeskMenu({ onName }: { onName: (was: string | null) => void }) {
  const stands = useStore(deskNow);
  const desk = useStore((state) => state.desk);
  const drop = () => {
    const back = dropDesk(desk);
    toast(`${desk} is gone`, { action: { label: "Undo", onSelect: back } });
  };
  return (
    <Menu label="What’s on the desk" align="start" trigger={<IconButton label="What’s on the desk" size="sm"><LayoutGrid aria-hidden /></IconButton>}>
      <MenuLabel>On this desk</MenuLabel>
      {panels.map((panel) => {
        const open = isOpen(stands, panel);
        return <MenuItem key={panel} checked={open} onSelect={() => (open ? change((now) => close(now, panel)) : reveal(panel))}>{titles[panel]}</MenuItem>;
      })}
      <MenuSeparator />
      <MenuItem icon={<Plus aria-hidden />} onSelect={() => onName(null)}>Keep it as your own…</MenuItem>
      {desk in presets
        ? <MenuItem icon={<RotateCcw aria-hidden />} onSelect={resetDesk}>As it was drawn</MenuItem>
        : <><MenuItem icon={<Pencil aria-hidden />} onSelect={() => onName(desk)}>Another name…</MenuItem><MenuItem icon={<Trash2 aria-hidden />} onSelect={drop}>Remove it</MenuItem></>}
    </Menu>
  );
}
