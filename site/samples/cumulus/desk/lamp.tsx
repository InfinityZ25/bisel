import { PullCord, sound } from "@bisel/react";
import { useEffect, useRef } from "react";

import { onShow, useShown } from "../show/clock.js";
import { isLit, pullLamp } from "../show/lamp.js";
import { createNeedle } from "../show/needle.js";

/** The lamp over the desk, in front of the glass, on a cable that comes down from the ceiling. Everything after dark is lit from where it hangs. */
export function Lamp() {
  const [swings, glow, dusk] = [useRef<HTMLDivElement>(null), useRef<HTMLElement>(null), useRef<SVGGElement>(null)];
  const lights = useRef<SVGGElement>(null);
  const lit = useShown(isLit);
  useEffect(() => onShow(({ lamp, inside }) => {
    glow.current!.style.opacity = lights.current!.style.opacity = lamp.toFixed(3);
    dusk.current!.style.opacity = (inside.dark * (1 - 0.35 * lamp)).toFixed(3);
  }), []);
  // It hangs, so whoever pulls it sets it going.
  const sway = useRef<ReturnType<typeof createNeedle>>(null);
  useEffect(() => {
    sway.current = createNeedle((turn) => swings.current && (swings.current.style.transform = `rotate(${turn.toFixed(2)}deg)`), { quick: 0.62, rest: 0.1, fine: 0.02 });
    sway.current.to(0);
  }, []);
  return (
    <div ref={swings} className="cumulus-lamp">
      <i ref={glow} aria-hidden className="glow" />
      <span className="cord">
        <PullCord
          aria-label="Lamp" length={46} tone="warn" rose={false} checked={lit} onCheckedChange={pullLamp}
          onPull={() => {
            sound("detent", { kit: "metal", pitch: 4 });
            sway.current?.knock(5);
          }}
        />
      </span>
      <svg viewBox="0 0 96 60" aria-hidden>
        <defs>
          {/* Turned from metal, so the light runs down it in a line. */}
          <linearGradient id="cumulus-spun"><stop offset="0" stopColor="var(--bisel-metal-low)" /><stop offset="0.3" stopColor="var(--bisel-metal-high)" /><stop offset="0.62" stopColor="var(--bisel-metal)" /><stop offset="1" stopColor="var(--bisel-metal-low)" /></linearGradient>
          <radialGradient id="cumulus-lit" cx="0.5" cy="0.6" r="0.6"><stop offset="0" stopColor="#fffaf0" /><stop offset="0.45" stopColor="#ffe6b8" /><stop offset="1" stopColor="#f0b566" /></radialGradient>
        </defs>
        <circle cx="48" cy="46.5" r="7.5" className="bulb" />
        <path d="M43 1.5h10v7H43z" className="cap" />
        <path d="M6 44C7.5 24 22 12.5 40 11.5L43 7.5H53L56 11.5C74 12.5 88.5 24 90 44Z" fill="url(#cumulus-spun)" className="dome" />
        <path d="M13 34C18 23 28 17.5 40 16" className="shine" />
        <g ref={dusk} className="dusk"><path d="M6 44C7.5 24 22 12.5 40 11.5L43 7.5H53L56 11.5C74 12.5 88.5 24 90 44Z" /></g>
        <ellipse cx="48" cy="44" rx="42" ry="4.6" className="under" />
        <g ref={lights} className="lights"><ellipse cx="48" cy="44" rx="41.5" ry="4.3" fill="url(#cumulus-lit)" /><circle cx="48" cy="46.5" r="7.5" fill="#fffdf6" /></g>
        <path d="M6 44A42 4.6 0 0 0 90 44" className="lip" />
      </svg>
    </div>
  );
}
