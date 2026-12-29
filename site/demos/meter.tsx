import { Meter, Segmented, Slider, Ticker } from "@bisel/react";
import { useState } from "react";

/** How much of something is used. Past its limit it turns red, and the mark on the rail says where that was. */
export function Bar() {
  const [hours, setHours] = useState(31);
  return (
    <div className="grid w-full max-w-sm gap-7">
      <Meter detailed label="Hours on the oak bookcase" value={hours} max={60} limit={48} format={(value) => `${value} h`} />
      <Slider aria-label="Hours" value={hours} min={0} max={60} onValueChange={setHours} />
    </div>
  );
}

const stock = {
  november: [{ label: "Oak", value: 11.5 }, { label: "Alder", value: 6 }, { label: "Ash", value: 3.5 }],
  december: [{ label: "Oak", value: 6.5 }, { label: "Alder", value: 9 }, { label: "Ash", value: 0.4 }],
  january: [{ label: "Oak", value: 14 }, { label: "Alder", value: 4 }, { label: "Ash", value: 6 }],
};

/** Several things in the same room, in the theme’s own colours. Each keeps its whole outline however little there is of it. */
export function Parts() {
  const [month, setMonth] = useState<keyof typeof stock>("november");
  return (
    <div className="grid w-full max-w-sm gap-6">
      <Meter detailed label="Timber store" parts={stock[month]} max={24} format={(value) => `${value} m³`} />
      <Segmented size="sm" className="justify-self-start" label="Month" value={month} onValueChange={setMonth} options={[{ value: "november", label: "Nov" }, { value: "december", label: "Dec" }, { value: "january", label: "Jan" }]} />
    </div>
  );
}

/** Bent into a ring, with room for something in the middle. Point at a part to read it there. */
export function Ring() {
  const [month, setMonth] = useState<keyof typeof stock>("november");
  const [share, setShare] = useState(72);
  const used = stock[month].reduce((sum, part) => sum + part.value, 0);
  return (
    <div className="grid w-full max-w-lg items-start justify-items-center gap-8 sm:grid-cols-2">
      <div className="grid justify-items-center gap-5">
        <Meter shape="ring" size={148} label="Timber store" parts={stock[month]} max={24} format={(value) => `${value} m³`}>
          {(part) => (
            <>
              <span className="block text-heading font-semibold text-ink tabular-nums">{part ? part.value : <Ticker>{Math.round(used * 10) / 10}</Ticker>} m³</span>
              <span className="block text-caption text-ink-3">{part ? part.label : "of 24"}</span>
            </>
          )}
        </Meter>
        <Segmented size="sm" label="Month" value={month} onValueChange={setMonth} options={[{ value: "november", label: "Nov" }, { value: "december", label: "Dec" }, { value: "january", label: "Jan" }]} />
      </div>
      <div className="grid w-full max-w-44 justify-items-center gap-5">
        <Meter shape="ring" size={148} label="Moisture in the shed" value={share} />
        <Slider aria-label="Moisture" value={share} onValueChange={setShare} />
      </div>
    </div>
  );
}
