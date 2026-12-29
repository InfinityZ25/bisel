import { Button, Segmented, Slider, Ticker, Vessel } from "@bisel/react";
import { Droplets, Upload } from "lucide-react";
import { useEffect, useState } from "react";

/** It tilts, pours and comes to rest. Move the level, or press the glass to knock it. The figure turns light where it’s under. */
export function Basic() {
  const [oil, setOil] = useState(72);
  return (
    <div className="grid w-full max-w-64 justify-items-center gap-7">
      <Vessel label="Linseed oil" value={oil} tone="warn" className="w-56">
        <Ticker className="text-display font-semibold">{`${oil}%`}</Ticker>
        <span className="text-small">Linseed oil</span>
      </Vessel>
      <Slider aria-label="Oil in the tank" value={oil} onValueChange={setOil} />
      <div className="flex flex-wrap justify-center gap-2">
        <Button icon={<Droplets aria-hidden />} onClick={() => setOil(Math.min(100, oil + 25))}>Top it up</Button>
        <Button onClick={() => setOil(Math.max(0, oil - 25))}>Use some</Button>
      </div>
    </div>
  );
}

/** A bar is the same thing lying down. Something that comes in bits and pieces looks as if it does. */
export function Bar() {
  const [sent, setSent] = useState(36);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (!sending) return;
    const next = setTimeout(() => {
      const now = Math.min(100, sent + 4 + Math.round(Math.random() * 16));
      setSent(now);
      setSending(now < 100);
    }, 420);
    return () => clearTimeout(next);
  }, [sending, sent]);
  return (
    <div className="grid w-full max-w-md gap-5">
      <Vessel shape="bar" label="Sending the drawings" value={sent} className="h-12"><Ticker className="text-body font-medium">{sent === 100 ? "All sent" : `${sent}%`}</Ticker></Vessel>
      <Button className="justify-self-center" icon={<Upload aria-hidden />} disabled={sending} onClick={() => { setSent(0); setSending(true); }}>Send the drawings</Button>
    </div>
  );
}

const shapes = {
  drop: 'path("M72 2C84 30 122 58 122 94A50 50 0 0 1 22 94C22 58 60 30 72 2Z")',
  heart: 'path("M72 136C40 112 6 84 6 48C6 24 22 10 40 10C54 10 66 18 72 32C78 18 90 10 104 10C122 10 138 24 138 48C138 84 104 112 72 136Z")',
};
const tins = [{ name: "Oxide red", tone: "bad", left: 0.72 }, { name: "Moss", tone: "good", left: 0.38 }, { name: "Plum", tone: "highlight", left: 0.55 }] as const;

/** Standing up, or in any outline. Give it a clip-path, and it’s set in the same metal. */
export function Shapes() {
  const [shape, setShape] = useState<keyof typeof shapes>("drop");
  const [used, setUsed] = useState(1);
  return (
    <div className="grid w-full max-w-lg items-center justify-items-center gap-10 sm:grid-cols-2">
      <div className="grid justify-items-center gap-5">
        <Vessel key={shape} shape={shapes[shape]} label="Water saved" value={64 * used} tone={shape === "heart" ? "bad" : "accent"} className="w-36" />
        <Segmented label="Outline" value={shape} onValueChange={(value) => setShape(value as keyof typeof shapes)} options={[{ value: "drop", label: "Drop" }, { value: "heart", label: "Heart" }]} />
      </div>
      <div className="grid justify-items-center gap-5">
        <div className="flex gap-5">
          {tins.map(({ name, tone, left }) => (
            <div key={name} className="grid justify-items-center gap-2 text-small text-ink-2">
              <Vessel shape="bar" label={name} value={left * used} max={1} tone={tone} className="h-36 w-12" />
              {name}
            </div>
          ))}
        </div>
        <Button onClick={() => setUsed(used < 0.4 ? 1 : used - 0.25)}>{used < 0.4 ? "Fill them" : "Paint a door"}</Button>
      </div>
    </div>
  );
}
