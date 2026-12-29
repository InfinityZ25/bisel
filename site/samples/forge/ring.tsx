/* Everything that isn't the next set: in a ring round the thumb on a phone, behind the anvil, and in a row where there's room for one. */
import { IconButton, RadialMenu, cn, sound, touch, type RadialMenuItem } from "@bisel/react";
import { Calculator, Flag, NotebookPen, Repeat, Settings2, Timer } from "lucide-react";
import type { ReactElement } from "react";

import { openSheet } from "./place.js";
import { doing } from "./store.js";

export function Anvil({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("size-6", className)}>
      <path d="M1.500 6.750h5V5.250h16v2.500c-3.600.200-5.600 1.900-6.400 4.250-.5 1.500.100 2.800 1.900 3.500l1.500.600v2.650H6.250V16.100l1.500-.600c1.500-.700 2.100-1.900 1.700-3.250-3.700-.100-6.700-1.900-7.950-5.500Z" fill="currentColor" />
    </svg>
  );
}

export const actions = (over: boolean, any: boolean): RadialMenuItem[] => [
  { label: "Note", icon: <NotebookPen aria-hidden />, onSelect: () => openSheet("note") },
  { label: "Plates", icon: <Calculator aria-hidden />, onSelect: () => openSheet("plates") },
  { label: "Lifts", icon: <Repeat aria-hidden />, onSelect: () => openSheet("sets") },
  { label: "Intervals", icon: <Timer aria-hidden />, onSelect: () => openSheet("intervals") },
  { label: "Finish", icon: <Flag aria-hidden />, disabled: over || !any, onSelect: () => doing({ type: "finish" }) },
  { label: "Settings", icon: <Settings2 aria-hidden />, onSelect: () => openSheet("settings") },
];

const aimed = () => {
  sound("detent", { kit: "metal", volume: 0.6 });
  touch("tick");
};
/** Held and thrown at, once the hand knows where each one is. */
export function Ring({ over, any, children }: { over: boolean; any: boolean; children: ReactElement }) {
  return <RadialMenu label="More to do" opens="press" items={actions(over, any)} onAim={(item) => item && aimed()} className="flex">{children}</RadialMenu>;
}

/** Where there's no bar at the bottom, the same things lie in a row at the top. */
export function Tools(props: { over: boolean; any: boolean }) {
  return (
    <section aria-label="More to do" className="forge-tools">
      {actions(props.over, props.any).filter(({ label }) => !["Lifts", "Settings"].includes(label)).map(({ label, icon, disabled, onSelect }) => <IconButton key={label} label={label} disabled={disabled} onClick={onSelect}>{icon}</IconButton>)}
    </section>
  );
}
