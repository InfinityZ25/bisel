import { sound } from "@bisel/react";
import { useEffect, useRef } from "react";

import { abs, between, sin } from "../model/maths.js";
import { forceOf } from "../model/weather.js";
import { show, useShown } from "../show/clock.js";
import { onBeat } from "./pane.js";

/**
 * A glass bell in the open part of the window. What hangs from its clapper is a
 * strip of paper with the wind's number on it, and the wind takes it by that.
 * It rings when it's hit hard enough, by a gust or by a hand. It hangs on the
 * side of the second town while there are two, and that's whose wind it has.
 */
export function Chime() {
  const [bell, tail] = [useRef<HTMLSpanElement>(null), useRef<SVGSVGElement>(null)];
  const swing = useRef({ bell: 0, speed: 0, tail: 0, quick: 0, time: 0, rung: 0 });
  const force = useShown(({ here, there }) => forceOf((there ?? here).air.wind)[0]);
  useEffect(() => onBeat((seconds) => {
    const it = swing.current;
    const { air } = show.there ?? show.here;
    it.time += seconds;
    // What goes east goes to the left. In the lee of the frame it only gets some of it, in puffs.
    const push = between(-air.u / 34, -2.2, 2.2);
    const puff = 0.55 + 0.3 * sin(it.time * 1.1) + 0.35 * sin(it.time * 2.7 + 2) + 0.25 * sin(it.time * 5.3);
    const blow = push * puff * (0.6 + air.gust / 90);
    it.quick += (-26 * it.tail - 1.5 * it.quick + blow * 30) * seconds;
    it.tail += it.quick * seconds;
    it.speed += (-60 * it.bell - 2.4 * it.speed + (it.tail - it.bell) * 9) * seconds;
    it.bell += it.speed * seconds;
    // The clapper meets the glass when the two are far enough apart.
    if (abs(it.tail - it.bell) > 0.62 && it.time - it.rung > 0.35 + 0.5 * abs(sin(it.time))) {
      it.rung = it.time;
      it.quick *= -0.35;
      it.speed += Math.sign(it.tail) * 0.7;
      sound("tap", { kit: "glass", volume: between(abs(it.quick) / 9, 0.12, 0.7), pitch: 9 + Math.round(abs(sin(it.time * 7)) * 5), from: 0.6 });
    }
    // Whole elements turn, and not parts of a drawing: those would be laid out again for every picture.
    if (bell.current) bell.current.style.transform = `rotate(${(it.bell * 16).toFixed(2)}deg)`;
    if (tail.current) tail.current.style.transform = `rotate(${(between(it.tail, -1.9, 1.9) * 30).toFixed(2)}deg)`;
  }), []);
  const flick = (side: number) => {
    swing.current.quick += side * 9;
    sound("tap", { kit: "glass", volume: 0.7, pitch: 10, from: 0.6 });
  };
  return (
    <button type="button" className="cumulus-chime focus-ring" aria-label={`Wind chime. The strip says ${force}`} onClick={(event) => {
      const box = event.currentTarget.getBoundingClientRect();
      flick(event.detail && event.clientX < box.left + box.width / 2 ? 1 : -1);
    }}>
      <span ref={bell} aria-hidden>
        <svg viewBox="0 0 80 176">
          <path d="M40 0V20" className="string" />
          <path d="M17 56C15 32 25 20 40 20S65 32 63 56Q51 60.5 40 60.5T17 56Z" className="glass" />
          <path d="M22 50C21 35 27 27 34 24.5" className="shine" />
          <path d="M56 51q3 -11 -2 -19" className="fin" />
          <circle cx="29" cy="45" r="2.2" className="dot" /><circle cx="37" cy="37" r="2.8" className="dot" /><circle cx="47" cy="46" r="2.2" className="dot" />
        </svg>
        <svg ref={tail} viewBox="0 0 80 176">
          <path d="M40 52V92" className="string" />
          <circle cx="40" cy="60" r="3.4" className="clapper" />
          <path d="M30 92H50V160L40 154L30 160Z" className="paper" />
          <text x="40" y="118" textAnchor="middle">{force}</text>
        </svg>
      </span>
    </button>
  );
}
