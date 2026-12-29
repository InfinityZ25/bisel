import { Beam, Button, Delta, Lit, LitGroup, Meter, Slider } from "@bisel/react";
import { useRef, useState } from "react";

import { ChairPicture, LampPicture } from "../parts/pictures.js";
import { Studs } from "../parts/studs.js";

/** One light for all of them. Move over the cards: it goes from one to the next across what they lie on, over the pictures as well, and every shadow turns away from it. */
export function Group() {
  return (
    <LitGroup className="grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-3">
      <Lit height={2} className="col-span-2 flex flex-col justify-between gap-10 p-6">
        <p className="text-small text-ink-3">Finished this year</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p className="text-[3.5rem] leading-none font-semibold tracking-[-0.045em] text-ink tabular-nums">128</p>
          <Delta value={0.18}>on last year</Delta>
        </div>
      </Lit>
      <Lit height={2} frame={10} picture={<LampPicture className="aspect-square" />} />
      <Lit height={2} frame={10} picture={<ChairPicture className="aspect-square" />} />
      <Lit height={2} className="col-span-2 grid content-end p-6">
        <Meter label="Wood in the rack" detailed max={24} format={(value) => `${value} m²`} parts={[{ label: "Oak", value: 11.5 }, { label: "Alder", value: 6 }, { label: "Ash", value: 3.5 }]} />
      </Lit>
    </LitGroup>
  );
}

/** The light is on the edge itself, whatever its corners are, all of them or each its own. */
export function Corners() {
  const [radius, setRadius] = useState(14);
  return (
    <div className="grid w-full max-w-2xl gap-8">
      <LitGroup reach={400} className="grid grid-cols-3 gap-5">
        <Lit reach={400} height={2} className="aspect-4/3" style={{ borderRadius: radius }} />
        <Lit reach={400} height={2} className="aspect-4/3" style={{ borderRadius: `${radius}px ${radius * 3}px ${radius}px ${radius * 3}px` }} />
        <Lit reach={400} height={2} className="aspect-4/3" style={{ borderRadius: `0 ${radius * 2}px` }} />
      </LitGroup>
      <Slider aria-label="Corners" max={48} value={radius} onValueChange={setRadius} format={(value) => `${value} pixels`} bubble className="mx-auto max-w-64" />
    </div>
  );
}

/** `underLamp` tells anything where the light is. Here it tells three hundred studs, and each one only turns. All of them together take under a millisecond a frame. */
export function Rivets() {
  return <Studs count={300} reach={900} className="w-full max-w-3xl grid-cols-15 sm:grid-cols-25" />;
}

/** `Beam` runs once round what has just changed, from what changed it. While something works it can go round slowly. It’s an answer: never leave one running as decoration. */
export function Beams() {
  const [sent, setSent] = useState(0);
  const [working, setWorking] = useState(false);
  const send = useRef<HTMLButtonElement>(null);
  return (
    <div className="grid w-full max-w-3xl gap-5 sm:grid-cols-2">
      <Lit height={2} className="grid gap-8 p-6">
        <div><p className="text-title font-semibold text-ink">Quote for the bookcase</p><p className="mt-1 text-body text-ink-2" aria-live="polite">{sent ? `Sent ${sent === 1 ? "once" : `${sent} times`}` : "Not sent yet"}</p></div>
        <Button ref={send} variant="primary" className="justify-self-end" onClick={() => setSent(sent + 1)}>Send</Button>
        <Beam watch={sent} from={send} />
      </Lit>
      <Lit height={2} className="grid gap-8 p-6">
        <div><p className="text-title font-semibold text-ink">Drawing the shelves</p><p className="mt-1 text-body text-ink-2" aria-live="polite">{working ? "Working on it" : "Nothing to do"}</p></div>
        <Button className="justify-self-end" onClick={() => setWorking(!working)}>{working ? "Stop" : "Start"}</Button>
        <Beam working={working} tone="highlight" />
      </Lit>
    </div>
  );
}
