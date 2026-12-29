import { sound } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import css from "./over.css?inline";
import { clockOf, everyMinute } from "./time.js";

/** Where the clock may stand, in hundredths of the screen. Every minute it's somewhere else, so it burns nothing in. */
const spots = [[50, 46], [34, 32], [64, 58], [42, 64], [60, 30], [30, 52], [68, 42], [48, 26], [38, 44], [58, 66]];

/** Asleep: the time, as dim as it can be and still be read from the sofa, and nothing else. Anything wakes it. */
export default function Night({ onWake }: { onWake: () => void }) {
  const [now, setNow] = useState<Date | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const wake = useRef(onWake);
  useEffect(() => {
    wake.current = onWake;
  });
  useEffect(() => everyMinute(setNow), []);
  useEffect(() => {
    sound("off", { volume: 0.5, pitch: -5 });
    const before = document.activeElement;
    root.current?.focus({ preventScroll: true });
    const listening = new AbortController();
    const began = performance.now();
    const up = (event: Event) => {
      // The mouse that put it to bed is still coming to rest.
      if (event instanceof PointerEvent && event.type === "pointermove" && (performance.now() - began < 1200 || Math.hypot(event.movementX, event.movementY) < 3)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      sound("on", { volume: 0.5, pitch: 2 });
      wake.current();
    };
    for (const type of ["keydown", "pointerdown", "pointermove"]) addEventListener(type, up, { capture: true, signal: listening.signal });
    return () => {
      listening.abort();
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  const [x, y] = spots[(now?.getMinutes() ?? 0) % spots.length];
  return (
    <div ref={root} role="dialog" aria-label="Asleep. Press anything to wake it" tabIndex={-1} className="con-night">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <time style={{ left: `${x}%`, top: `${y}%` }}>{now && clockOf(now)}</time>
      <p>Press anything</p>
    </div>
  );
}
