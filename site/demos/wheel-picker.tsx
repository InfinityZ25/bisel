import { Button, Ticker, WheelPicker, WheelPickerGroup } from "@bisel/react";
import { useState } from "react";

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
const minutes = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0"));

/** Throw it, and catch it on its way if it goes too far. It always stops on a row. These two share a band and go round and round. */
export function Time() {
  const [[hour, minute], setTime] = useState(["07", "30"]);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
      <WheelPickerGroup label="The workshop opens at">
        <WheelPicker label="Hour" loop options={hours} unit="h" value={hour} onValueChange={(next) => setTime((now) => [next, now[1]])} />
        <WheelPicker label="Minute" loop options={minutes} unit="min" value={minute} onValueChange={(next) => setTime((now) => [now[0], next])} />
      </WheelPickerGroup>
      <div>
        <p className="text-small text-ink-3">The workshop opens at</p>
        <Ticker className="text-display font-semibold text-ink">{`${hour}:${minute}`}</Ticker>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => setTime(["06", "00"])}>Early</Button>
          <Button size="sm" onClick={() => setTime(["09", "15"])}>Late</Button>
        </div>
      </div>
    </div>
  );
}

/** Any list, with an end that gives a little. Press a row to bring it to the middle, or type its first letters. */
export function List() {
  return <WheelPicker label="Timber" defaultValue="Oak" options={["Alder", "Ash", "Beech", "Birch", "Cherry", "Elm", "Larch", "Oak", "Pine", "Sycamore", "Walnut"]} className="w-56" />;
}

/** Fewer rows where there's little room. */
export function Small() {
  return (
    <WheelPickerGroup label="Delivery">
      <WheelPicker rows={3} label="Day" options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]} defaultValue="Wednesday" />
      <WheelPicker rows={3} label="Part of the day" options={["morning", "afternoon", "evening"]} defaultValue="afternoon" />
    </WheelPickerGroup>
  );
}
