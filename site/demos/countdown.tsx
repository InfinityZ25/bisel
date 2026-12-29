import { Button, Countdown } from "@bisel/react";
import { useState } from "react";

/** Each figure lands on its second. It falls, and drives the one before into the page. It’s as large as the place you give it. */
export function Basic() {
  const [round, setRound] = useState(0);
  const [counting, setCounting] = useState(false);
  return (
    <div className="grid w-full justify-items-center gap-6">
      <div className="h-72 w-full max-w-lg"><Countdown key={round} running={round > 0} onDone={() => setCounting(false)} /></div>
      <Button size="lg" variant="primary" disabled={counting} onClick={() => { setRound(round + 1); setCounting(true); }}>{round ? "Again" : "On your marks"}</Button>
    </div>
  );
}

/** A longer wait is a quiet figure. Its last seconds land one by one, each larger and closer to red. */
export function Long() {
  const [round, setRound] = useState(1);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="grid w-full justify-items-center gap-6">
      <div className="h-56 w-full max-w-lg"><Countdown key={round} from={70} running={running} go="Glued" onDone={() => setDone(true)} /></div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" disabled={done} onClick={() => setRunning(!running)}>{running && !done ? "Hold on" : "Clamp it"}</Button>
        <Button onClick={() => { setRound(round + 1); setDone(false); setRunning(false); }}>Start over</Button>
      </div>
    </div>
  );
}

/** Until a moment. Give it a date, and it lands on the seconds of that clock. */
export function Until() {
  const [end, setEnd] = useState<number>();
  return (
    <div className="grid w-full justify-items-center gap-6">
      <div className="h-40 w-full max-w-md"><Countdown from={9} until={end} running={end !== undefined} urgent={3} go="Doors open" /></div>
      <Button onClick={() => setEnd(Date.now() + 9000)}>Open the doors in nine seconds</Button>
    </div>
  );
}
