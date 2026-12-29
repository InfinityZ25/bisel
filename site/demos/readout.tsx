import { Button, Readout, Segmented, sound, type ReadoutHandle } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

/** Four kinds of display for the same clock. Each changes the way its kind does. */
export function Looks() {
  const [look, setLook] = useState<"led" | "flip" | "nixie" | "dot">("flip");
  const [now, setNow] = useState(() => 9 * 3600 + 41 * 60 + 56);
  useEffect(() => {
    const timer = setInterval(() => setNow((each) => each + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const time = [now / 3600, (now / 60) % 60, now % 60].map((part) => String(Math.floor(part)).padStart(2, "0")).join(":");
  return (
    <div className="grid justify-items-center gap-7">
      <div className="grid h-32 place-items-center"><Readout look={look} size="clamp(2.25rem, 12vw, 5rem)">{time}</Readout></div>
      <Segmented label="Display" value={look} onValueChange={setLook} options={[{ value: "led", label: "Segments" }, { value: "flip", label: "Cards" }, { value: "nixie", label: "Tubes" }, { value: "dot", label: "Points" }]} />
    </div>
  );
}

/** A stopwatch in hundredths, from a ref. The page isn’t drawn again, and a screen reader hears it when it’s asked, not a hundred times a second. */
export function Stopwatch() {
  const watch = useRef<ReadoutHandle>(null);
  const [since, setSince] = useState<number | null>(null);
  useEffect(() => {
    if (since === null) return;
    let frame = 0;
    const run = () => {
      const gone = performance.now() - since;
      watch.current?.set(`${String(Math.floor(gone / 60000)).padStart(2, "0")}:${String(Math.floor(gone / 1000) % 60).padStart(2, "0")}.${String(Math.floor(gone / 10) % 100).padStart(2, "0")}`);
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [since]);
  return (
    <div className="grid justify-items-center gap-6">
      <Readout ref={watch} size="clamp(2.5rem, 13vw, 4rem)" tone="bad">00:00.00</Readout>
      <div className="flex gap-2">
        <Button variant={since === null ? "primary" : "secondary"} onClick={() => setSince(since === null ? performance.now() : null)}>{since === null ? "Start" : "Stop"}</Button>
        <Button disabled={since !== null} onClick={() => watch.current?.set("00:00.00")}>Back to nothing</Button>
      </div>
    </div>
  );
}

/** A score, with room for more figures than it has. The ones to spare stay dark. */
export function Score() {
  const [home, setHome] = useState(8);
  const [away, setAway] = useState(12);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
      {([["Oak", home, setHome], ["Alder", away, setAway]] as const).map(([name, points, set]) => (
        <div key={name} className="grid justify-items-center gap-3">
          <Readout look="flip" places={2} size={92} onTurn={() => sound("tick", { kit: "wood" })}>{points}</Readout>
          <Button size="sm" onClick={() => set(points + 3)}>{`${name} +3`}</Button>
        </div>
      ))}
    </div>
  );
}

const departures = ["Platform 4", "Boarding", "Last call", "Gone 14:05"];

/** Points can write as well. A new line comes up row by row, as it does on a platform. */
export function Board() {
  const [at, setAt] = useState(0);
  return (
    <div className="grid justify-items-center gap-6">
      <Readout look="dot" tone="warn" size="clamp(1.5rem, 8vw, 2.75rem)">{departures[at].padEnd(10)}</Readout>
      <Button onClick={() => setAt((at + 1) % departures.length)}>What’s next</Button>
    </div>
  );
}
