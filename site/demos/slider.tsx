import { Button, Fader, RangeSlider, Slider, Ticker } from "@bisel/react";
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

/** How many boards there are at each price, from nothing to $120. */
const boards = [1, 2, 4, 9, 14, 22, 31, 38, 41, 36, 34, 27, 29, 24, 18, 15, 11, 12, 7, 5, 6, 3, 2, 2, 1, 0, 1, 1];
const bars = boards.map((count) => count / Math.max(...boards));

/** What there is along the way can stand on the track. Here it's how many boards there are at each price, so nobody asks for a price with nothing at it. */
export function Bars() {
  const [[low, high], setPrice] = useState<[number, number]>([20, 60]);
  const found = boards.reduce((sum, count, index) => {
    const price = ((index + 0.5) * 120) / boards.length;
    return price >= low && price <= high ? sum + count : sum;
  }, 0);
  return (
    <div className="w-full max-w-sm">
      <RangeSlider label="Price of a board" max={120} step={5} gap={10} value={[low, high]} onValueChange={setPrice} format={(value) => `$${value}`} bars={bars} bubble />
      <p className="mt-2 flex justify-between text-small text-ink-2">
        <span className="tabular-nums">${low} to ${high} each</span>
        <Ticker className="font-medium text-ink">{`${found} boards`}</Ticker>
      </p>
    </div>
  );
}

const wave = [0.2, 0.34, 0.28, 0.46, 0.38, 0.52, 0.3, 0.44, 0.58, 0.4, 0.5, 0.36, 0.62, 0.48, 0.55, 0.42, 0.66, 0.5, 0.6, 0.46, 0.3, 0.24, 0.4, 0.72, 0.88, 0.78, 0.96, 0.7, 0.9, 1, 0.82, 0.94, 0.74, 0.86, 0.98, 0.8, 0.68, 0.36, 0.28, 0.5, 0.42, 0.58, 0.46, 0.64, 0.52, 0.6, 0.44, 0.7, 0.84, 0.76, 0.92, 0.72, 0.88, 0.66, 0.54, 0.6, 0.4, 0.48, 0.32, 0.38, 0.24, 0.18, 0.12, 0.06];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** With a wave it's a song, to find your place in. Drag it, or press where you want to be. */
export function Wave() {
  const [at, setAt] = useState(74);
  const length = 214;
  return (
    <div className="w-full max-w-sm">
      <Slider aria-label="Place in the song" max={length} value={at} onValueChange={setAt} format={(value) => `${clock(value)} of ${clock(length)}`} wave={wave} />
      <p className="mt-1 flex justify-between text-caption text-ink-3 tabular-nums"><span>{clock(at)}</span><span>-{clock(length - at)}</span></p>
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
