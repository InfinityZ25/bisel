import { Compare, Dial, Fader, Ticker, WheelPicker, WheelPickerGroup, cn } from "@bisel/react";
import { useState, type ReactNode } from "react";

import { Pictures } from "../demos/carousel.js";
import { Thermostat } from "../demos/dial.js";
import { Balance } from "../demos/line-chart.js";
import { Jobs } from "../demos/sortable-list.js";
import { GrainPicture } from "./pictures.js";

const Cell = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-center justify-items-center rounded-card p-5 lifted", className)}>{children}</div>;

/** The controls a hand moves, together on one bench. */
export function Hands() {
  return (
    <div data-demo="hands" className="well mt-6 grid grid-cols-[minmax(0,1fr)] gap-2.5 p-[calc(0.625rem-1px)] lg:grid-cols-12">
      <Cell className="pt-10 pb-0 lg:col-span-4"><Thermostat /></Cell>
      <div className="flex min-w-0 lg:col-span-8"><Balance /></div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] lg:col-span-4 [&>*]:max-w-none"><Jobs /></div>
      <div className="edge min-w-0 overflow-clip rounded-card lifted lg:col-span-4">
        <Compare
          label="Oak before and after oiling"
          before={<GrainPicture aria-label="Dry oak, pale and grey" className="brightness-120 contrast-75 saturate-[0.35]" />}
          after={<GrainPicture aria-label="The same oak, warm and dark with oil" />}
          beforeLabel="Dry"
          afterLabel="Oiled"
          defaultValue={42}
          className="size-full min-h-72 rounded-none"
        />
      </div>
      <Cell className="gap-6 lg:col-span-4"><Opening /></Cell>
      <Cell className="lg:col-span-5"><Desk /></Cell>
      <Cell className="lg:col-span-7 [&>*]:max-w-none"><Pictures /></Cell>
    </div>
  );
}

function Opening() {
  const [[hour, minute], setTime] = useState(["07", "30"]);
  const pad = (count: number, by = 1) => Array.from({ length: count }, (_, index) => String(index * by).padStart(2, "0"));
  return (
    <>
      <div className="text-center">
        <p className="text-small text-ink-3">The workshop opens at</p>
        <Ticker className="text-[2.5rem] leading-tight font-semibold tracking-[-0.03em] text-ink">{`${hour}:${minute}`}</Ticker>
      </div>
      <WheelPickerGroup label="Opening time">
        <WheelPicker loop label="Hour" options={pad(24)} value={hour} onValueChange={(to) => setTime(([, minute]) => [to, minute])} />
        <WheelPicker loop label="Minute" options={pad(12, 5)} value={minute} onValueChange={(to) => setTime(([hour]) => [hour, to])} />
      </WheelPickerGroup>
    </>
  );
}

const channels = [
  { name: "Saw", level: 72, tone: 62, side: -18 },
  { name: "Plane", level: 54, tone: 40, side: 0 },
  { name: "Lathe", level: 88, tone: 78, side: 24 },
  { name: "Radio", level: 40, tone: 25, side: 0 },
];
function Desk() {
  const [levels, setLevels] = useState(channels.map((channel) => channel.level));
  return (
    <div className="flex justify-center gap-5 sm:gap-10">
      {channels.map(({ name, tone, side }, index) => (
        <div key={name} className="grid justify-items-center gap-4">
          <Dial aria-label={`${name}, tone`} bubble size={52} defaultValue={tone} />
          <Dial aria-label={`${name}, balance`} bubble size={34} min={-50} max={50} origin={0} defaultValue={side} format={(value) => (value ? `${Math.abs(value)} ${value < 0 ? "left" : "right"}` : "Middle")} />
          <Fader aria-label={`${name}, level`} value={levels[index]} onValueChange={(to) => setLevels((now) => now.with(index, to))} />
          <div className="grid justify-items-center">
            <Ticker className="text-caption text-ink-3">{levels[index]}</Ticker>
            <span className="text-small font-medium text-ink-2">{name}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
