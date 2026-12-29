import { SlideTo } from "@bisel/react";
import { useState } from "react";

/** Take it across, or throw it. Let go too soon and it runs back; held on the keyboard, it goes by itself. */
export function Basic() {
  return (
    <div className="grid w-full max-w-sm gap-5">
      <SlideTo tone="good" done="Answered" onSlide={() => {}}>Slide to answer</SlideTo>
      <SlideTo tone="bad" done="Switched off" onSlide={() => {}}>Slide to switch off</SlideTo>
    </div>
  );
}

const waited = (works: boolean) => new Promise<void>((resolve, reject) => setTimeout(works ? resolve : reject, 1400));

/** With something to wait for. Give back a promise and it stays there until that’s done. Turned down, it runs back. */
export function Waits() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="grid w-full max-w-sm gap-5">
      <SlideTo done="Paid" again={3000} onSlide={() => waited(true)}>Slide to pay 24.50</SlideTo>
      <SlideTo size="md" tone="bad" onSlide={() => { setFailed(false); return waited(false); }} onBack={() => setFailed(true)}>{failed ? "Not possible now. Try again" : "Slide, and be turned down"}</SlideTo>
    </div>
  );
}
