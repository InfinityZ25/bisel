import { Lever, PullCord, Readout, sound, useAppearance } from "@bisel/react";
import { useEffect, useState } from "react";

const power = [{ value: 100, label: "Full" }, { value: 75, label: "Climb" }, { value: 40, label: "Cruise" }, { value: 0, label: "Idle" }, { value: -30, label: "Reverse" }];

/** Notches it falls into, and a gate before what’s behind it. To go into reverse, take it round to the side. With the sound on, under Feel, you hear both. */
export function Throttle() {
  const [now, setNow] = useState(40);
  return (
    <div className="flex flex-wrap items-center justify-center gap-10">
      <Lever aria-label="Power" min={-30} max={100} gate={0} detents={power} value={now} onValueChange={setNow} onDetent={() => sound("detent", { kit: "metal" })} onGate={() => sound("thud", { volume: 0.4 })} format={(value) => `${value} %`} />
      <Readout look="led" size={64} places={3} tone={now < 0 ? "bad" : "accent"}>{now}</Readout>
    </div>
  );
}

const orders = [{ value: -3, label: "Full" }, { value: -2, label: "Half" }, { value: -1, label: "Slow" }, { value: 0, label: "Stop" }, { value: 1, label: "Slow" }, { value: 2, label: "Half" }, { value: 3, label: "Full" }];

/** Round a dial, as on the bridge of a ship. Swing it, or press where it should go. */
export function Telegraph() {
  return <Lever look="arc" aria-label="Order to the engine room" min={-3} max={3} defaultValue={1} detents={orders} ends={["Astern", "Ahead"]} tone="warn" size={300} format={(value) => (value === 0 ? "Stop" : `${["Slow", "Half", "Full"][Math.abs(value) - 1]} ${value < 0 ? "astern" : "ahead"}`)} />;
}

/** A cord to pull, for the light of this page. It clicks as you pull it, not as you let go, and swings when it’s brushed against. */
export function Cord() {
  const [appearance, setAppearance] = useAppearance();
  const [dusk, setDusk] = useState(false);
  useEffect(() => setDusk(matchMedia("(prefers-color-scheme: dark)").matches), []);
  return (
    <div className="-mt-8 grid w-full justify-items-center">
      <PullCord aria-label="Light of the page" checked={appearance === "system" ? !dusk : appearance === "light"} onCheckedChange={(light) => setAppearance(light ? "light" : "dark")} onPull={() => sound("detent", { kit: "metal", pitch: 4 })} length={150} tone="warn" />
    </div>
  );
}
