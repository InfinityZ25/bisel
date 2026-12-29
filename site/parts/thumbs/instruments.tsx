import { Gauge, GuardedSwitch, Level, Lever, Readout, SlideTo } from "@bisel/react";
import type { ReactNode } from "react";

const zones = [{ from: 0, tone: "good" }, { from: 65, tone: "warn" }, { from: 85, tone: "bad" }] as const;

export const thumbs: Record<string, ReactNode> = {
  gauge: <Gauge label="Lathe" size={148} max={8} value={5.2} figure={false} zones={[{ from: 6.5, tone: "bad" }]} />,
  level: <span className="flex gap-3">{[62, 88, 74, 40, 55].map((value) => <Level key={value} label="Channel" value={value} lamps={12} zones={zones} className="h-28" />)}</span>,
  readout: <Readout look="flip" size={60}>12:45</Readout>,
  guard: <GuardedSwitch label="Launch" size={66} />,
  lever: <Lever look="arc" aria-label="Order" size={150} min={-2} max={2} defaultValue={1} tone="warn" ends={["Astern", "Ahead"]} detents={[{ value: -2, label: "Full" }, { value: -1, label: "Half" }, { value: 0, label: "Stop" }, { value: 1, label: "Half" }, { value: 2, label: "Full" }]} />,
  "slide-to": <SlideTo size="md" tone="good" onSlide={() => {}} className="w-56">Slide to answer</SlideTo>,
};
