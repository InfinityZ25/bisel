import { cn, canTouch, touch, type TouchName } from "@bisel/react";
import { useState, useSyncExternalStore } from "react";

import { Stand } from "./said.js";

/** What each one is for, and its milliseconds on, off, on. A test holds them to the ones that are played. */
export const taps: [name: TouchName, what: string, pattern: number[]][] = [
  ["tick", "One notch further", [7]],
  ["tap", "Pressed", [12]],
  ["press", "Pressed, and it matters", [18]],
  ["thud", "Something landed", [42]],
  ["good", "It worked", [12, 70, 24]],
  ["warn", "Look at this first", [30, 90, 30]],
  ["bad", "It didn’t work", [26, 44, 26, 44, 40]],
];
const LONGEST = 200;
const never = () => () => {};

/** What the hand can feel, one at a time, each with its picture for whoever has nothing in the hand to feel it with. */
export function Taps() {
  const [last, setLast] = useState<TouchName>("good");
  const felt = useSyncExternalStore(never, canTouch, () => null);
  const oneTick = useSyncExternalStore(never, () => !("vibrate" in navigator), () => false);
  return (
    <Stand code={`touch("${last}")`} flush>
      <p className="border-b border-line bg-card px-5 py-3 text-small text-ink-2">{felt === null ? "\u00a0" : !felt ? "Nothing here to feel it with. Open this page on a phone" : oneTick ? "An iPhone gives one tick for each press, whatever the name" : "Hold it in your hand, and press"}</p>
      <div data-sound="none" className="grid gap-2 p-3 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        {taps.map(([name, what, pattern]) => {
          let at = 0;
          return (
            <button
              key={name}
              type="button"
              onClick={(event) => {
                touch(name);
                setLast(name);
                event.currentTarget.querySelectorAll("[data-buzz]").forEach((buzz, index) => buzz.animate({ opacity: [1, 0] }, { delay: pattern.slice(0, index * 2).reduce((all, time) => all + time, 0), duration: 420, easing: "ease-out" }));
              }}
              className={cn("press focus-ring raised flex cursor-pointer touch-manipulation flex-col rounded-card p-3.5 text-start select-none", name === "bad" && "sm:max-lg:col-span-2 lg:col-span-2")}
            >
              <code className="font-mono text-body font-medium text-ink">{name}</code>
              <span className="text-small text-ink-3">{what}</span>
              <svg aria-hidden viewBox={`0 0 ${LONGEST} 14`} preserveAspectRatio="none" className="mt-3 h-3.5 w-full">
                <path d={`M0 13.5h${LONGEST}`} stroke="var(--bisel-line-strong)" vectorEffect="non-scaling-stroke" />
                {pattern.map((time, index) => {
                  const x = at;
                  at += time;
                  return index % 2 ? null : <g key={index}><rect x={x} width={time} height="13" fill="var(--bisel-ink-3)" opacity="0.6" /><rect data-buzz x={x} width={time} height="13" fill="var(--bisel-lamp-accent)" opacity="0" /></g>;
                })}
              </svg>
            </button>
          );
        })}
      </div>
    </Stand>
  );
}
