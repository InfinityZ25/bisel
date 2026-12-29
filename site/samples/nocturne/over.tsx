import { Button, Countdown } from "@bisel/react";
import { Hand, Play, RotateCcw, SkipForward, ThumbsUp } from "lucide-react";
import { useState } from "react";

import { filmOf, tonight, type FilmId } from "./films.js";
import { useWatcher } from "./house.js";
import { progress } from "./model.js";

/** How long there is between two films, in seconds, and how long before the next one the lights go down. */
const [INTERVAL, WARNING] = [20, 3];

type OverProps = { film: FilmId; /** What's still to come this evening. */ later: FilmId[]; onAgain: () => void; onNext: (film: FilmId) => void; /** It's about to begin. */ onSoon: () => void };

/** The end. On an ordinary night something is suggested, once, and nothing starts by itself. In the middle of an evening there's an interval. */
export function Over({ film, later: [coming], onAgain, onNext, onSoon }: OverProps) {
  const who = useWatcher();
  const [waiting, setWaiting] = useState(true);
  if (coming) {
    const { title } = filmOf(coming);
    return (
      <div className="noct-over" data-interval>
        <Countdown from={INTERVAL} running={waiting} urgent={WARNING} go={null} tone="accent" onSecond={(left) => left === WARNING && onSoon()} onDone={() => onNext(coming)} className="noct-interval" />
        <p className="noct-over-end">Interval</p>
        <p className="noct-over-next">Then {title}</p>
        <div className="noct-over-do">
          <Button aria-pressed={!waiting} icon={waiting ? <Hand aria-hidden /> : <ThumbsUp aria-hidden />} onClick={() => setWaiting(!waiting)}>{waiting ? "Hold on" : "Ready"}</Button>
          <Button variant="primary" icon={<Play aria-hidden fill="currentColor" />} onClick={() => onNext(coming)}>Now</Button>
        </div>
      </div>
    );
  }
  const next = tonight.find(({ id }) => id !== film && progress(who, id) < 1) ?? tonight.find(({ id }) => id !== film)!;
  return (
    <div className="noct-over">
      <p className="noct-over-end">The end</p>
      <div className="noct-over-do">
        <Button icon={<RotateCcw aria-hidden />} onClick={onAgain}>Again</Button>
        <Button variant="primary" icon={<SkipForward aria-hidden fill="currentColor" />} onClick={() => onNext(next.id)}>{next.title}</Button>
      </div>
    </div>
  );
}
