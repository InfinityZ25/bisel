import { Button, Fader, RangeSlider, Slider, Ticker } from "bisel";
import { useState } from "react";

/** Press anywhere on the track and the thumb comes to your finger. Drag past an end and it gives a little. Changed by something else, like these buttons, it glides. */
export function Basic() {
  const [angle, setAngle] = useState(45);
  return (
    <div className="w-full max-w-sm">
      <div className="mb-1 flex items-baseline justify-between text-small">
        <label htmlFor="angle" className="font-medium text-ink-2">Bevel angle</label>
        <Ticker className="text-title font-semibold text-ink">{`${angle}°`}</Ticker>
      </div>
      <Slider id="angle" max={90} value={angle} onValueChange={setAngle} format={(value) => `${value}°`} />
      <div className="mt-3 flex gap-2">
        {[15, 45, 80].map((value) => <Button key={value} size="sm" onClick={() => setAngle(value)}>{value}°</Button>)}
      </div>
    </div>
  );
}

/** With few steps the thumb is drawn to each one, so you feel them go by. The marks can have words. */
export function Steps() {
  const [grit, setGrit] = useState(2);
  const papers = ["80", "120", "180", "240", "400"];
  return (
    <div className="w-full max-w-sm">
      <Slider aria-label="Sandpaper" max={4} value={grit} onValueChange={setGrit} format={(value) => `Grit ${papers[value]}`} marks={papers.map((label, value) => ({ value, label }))} />
    </div>
  );
}

/** From one number to another. The thumbs meet but never cross. */
export function Range() {
  const [price, setPrice] = useState<[number, number]>([1200, 3400]);
  return (
    <div className="w-full max-w-sm">
      <div className="mb-1 flex items-baseline justify-between text-small">
        <span className="font-medium text-ink-2">Price</span>
        <span className="font-medium text-ink tabular-nums">${price[0].toLocaleString("en-US")} – ${price[1].toLocaleString("en-US")}</span>
      </div>
      <RangeSlider label="Price" max={5000} step={50} gap={200} value={price} onValueChange={setPrice} format={(value) => `$${value.toLocaleString("en-US")}`} bubble />
    </div>
  );
}

/** Filled from the middle, for more or less than usual. */
export function Balance() {
  const [warmth, setWarmth] = useState(12);
  return (
    <div className="w-full max-w-sm">
      <Slider aria-label="Warmth" min={-50} max={50} origin={0} value={warmth} onValueChange={setWarmth} format={(value) => (value > 0 ? `+${value}` : String(value))} bubble marks={[{ value: -50, label: "Cool" }, { value: 0, label: "Neutral" }, { value: 50, label: "Warm" }]} />
    </div>
  );
}

/** Standing up, as on a mixing desk. A Slider stands up too, with orientation="vertical". */
export function Desk() {
  const [levels, setLevels] = useState([72, 54, 88, 40]);
  const names = ["Saw", "Plane", "Lathe", "Radio"];
  return (
    <div className="flex gap-5">
      {names.map((name, index) => (
        <div key={name} className="flex flex-col items-center gap-2">
          <Fader aria-label={name} className="h-44" value={levels[index]} onValueChange={(level) => setLevels((now) => now.with(index, level))} />
          <Ticker className="text-caption text-ink-3">{levels[index]}</Ticker>
          <span className="text-small font-medium text-ink-2">{name}</span>
        </div>
      ))}
      <Button size="sm" variant="ghost" className="self-center" onClick={() => setLevels([72, 54, 88, 40])}>Reset</Button>
    </div>
  );
}
