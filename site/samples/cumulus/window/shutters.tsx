import { Button } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { sin } from "../model/maths.js";
import { show } from "../show/clock.js";
import { useMemory } from "../show/memory.js";
import { onBeat } from "./pane.js";
import { closeShutters } from "./warnings.js";

/** Two shutters with their slats a little open. In a gale they rattle. */
export function Shutters() {
  const { shutters } = useMemory();
  const [left, right] = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  // Out of the page once they're open, and back in it before they close.
  const [there, setThere] = useState(false);
  useEffect(() => {
    if (shutters) return setThere(true);
    const gone = setTimeout(() => setThere(false), 700);
    return () => clearTimeout(gone);
  }, [shutters]);
  useEffect(() => {
    if (!shutters) return;
    let time = 0;
    return onBeat((seconds) => {
      time += seconds;
      const rattle = Math.max(0, show.here.air.gust - 45) / 60;
      const shake = (salt: number) => (rattle * sin(time * 31 + salt) * Math.max(0, sin(time * 1.7 + salt * 2)) ** 3).toFixed(2);
      if (left.current) left.current.style.transform = `translateX(${shake(1)}px)`;
      if (right.current) right.current.style.transform = `translateX(${shake(4)}px)`;
    });
  }, [shutters, there]);
  return (
    <>
      {(there || shutters) && (
        <span className="cumulus-shutters" data-shut={(there && shutters) || undefined} aria-hidden>
          <span><span ref={left} /></span>
          <span><span ref={right} /></span>
        </span>
      )}
      {shutters && <Button size="sm" className="cumulus-open" onClick={() => closeShutters(false)}>Open the shutters</Button>}
    </>
  );
}
