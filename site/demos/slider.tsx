import { Slider } from "bisel";
import { useState } from "react";

/** A number where the feel matters more than the figure. Show the figure all the same. */
export function Basic() {
  const [angle, setAngle] = useState(45);
  return (
    <div className="w-full max-w-sm">
      <div className="mb-1 flex justify-between text-small">
        <label htmlFor="angle" className="font-medium text-ink-2">Bevel angle</label>
        <output htmlFor="angle" className="text-ink tabular-nums">{angle}°</output>
      </div>
      <Slider id="angle" min={0} max={90} step={1} value={angle} onValueChange={setAngle} format={(value) => `${value} degrees`} />
    </div>
  );
}
