import { PowerButton } from "@bisel/react";
import { Flame } from "lucide-react";
import { useEffect, useState } from "react";

type State = "off" | "working" | "on";

/** On takes a moment and off doesn’t, as with anything that has a motor. */
function usePower(takes: number, first: State = "off") {
  const [state, setState] = useState<State>(first);
  useEffect(() => {
    if (state !== "working") return;
    const timer = setTimeout(() => setState("on"), takes);
    return () => clearTimeout(timer);
  }, [state, takes]);
  return { state, onClick: () => setState(state === "off" ? "working" : "off") };
}

const says = { off: "The compressor is off", working: "Building up pressure", on: "8 bar, and holding" };

/** Come near and the ring wakes on your side. Press it, and the light sets off from where your hand was, runs round while there’s something to wait for, and holds. */
export function Basic() {
  const compressor = usePower(2600);
  return (
    <div className="grid justify-items-center gap-8 py-8">
      <PowerButton label="Compressor" size={208} {...compressor} />
      <p className="text-ink-2">{says[compressor.state]}</p>
    </div>
  );
}

/** From 56 to 240 pixels. In any of the theme’s lights, with an icon or a short word of your own in its face. */
export function Sizes() {
  const [stove, race, lamp] = [usePower(1800, "on"), usePower(1500), usePower(900, "on")];
  return (
    <div className="flex flex-wrap items-center justify-center gap-10 py-4">
      <PowerButton label="Stove" size={112} tone="warn" {...stove}><Flame /></PowerButton>
      <PowerButton label="Start the race" size={152} tone="good" {...race}>Start</PowerButton>
      <PowerButton label="Work light" size={56} tone="highlight" {...lamp} />
      <PowerButton label="Boiler, being repaired" size={88} disabled />
    </div>
  );
}
