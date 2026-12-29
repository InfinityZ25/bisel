import { Button, Dial, Ticker, cn } from "@bisel/react";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import { lookAt, loudnessOf, steps } from "../loudness.js";
import { changeTheme, useTheme } from "../theme.js";

const TOP = steps.length - 1;
/** Where a figure stands round the dial, from the middle, in pixels: the arc it runs along is open at the bottom. */
const seat = (index: number): CSSProperties => {
  const angle = ((-135 + (270 * index) / TOP) * Math.PI) / 180;
  return { translate: `calc(-50% + ${(77 * Math.sin(angle)).toFixed(1)}px) calc(-50% - ${(77 * Math.cos(angle)).toFixed(1)}px)` };
};

let effects: typeof import("./bang.js") | undefined;
/** As soon as a hand goes for the dial, so it's here before the first notch. */
const fetchEffects = async () => (effects ??= await import("./bang.js"));

/** One button, one dial. The higher it's turned, the more a press does, and the whole site is dressed to match. */
export function Loud() {
  const level = loudnessOf(useTheme());
  const button = useRef<HTMLButtonElement>(null);
  const [presses, setPresses] = useState(0);
  const { name, says } = steps[level];

  useEffect(() => {
    if (level > 0) void fetchEffects();
  }, [level > 0]);
  // Sound is part of it from ten up, and only for as long as it's turned up there.
  const loud = level >= 10;
  useEffect(() => {
    if (!loud) return;
    let [quieten, over]: [(() => void) | undefined, boolean] = [undefined, false];
    void fetchEffects().then(({ speakUp }) => void (over || (quieten = speakUp())));
    return () => {
      over = true;
      quieten?.();
    };
  }, [loud]);

  const turn = (next: number) => {
    if (next === level) return;
    changeTheme(lookAt(next), { step: "loud", melt: true });
    effects?.notch(next);
  };
  const press = (event: MouseEvent) => {
    setPresses(presses + 1);
    if (level > 0) effects?.bang(button.current, level, event.clientX, event.clientY);
  };

  return (
    <div data-demo="loud" onPointerEnter={fetchEffects} className="well relative grid min-w-0 gap-6 px-4 pt-10 pb-5 sm:gap-10 sm:px-6 sm:pt-14">
      <div className="grid min-h-34 place-items-center sm:min-h-44">
        <div className="[zoom:2.3] min-[22rem]:[zoom:3] sm:[zoom:4.6]">
          <Button ref={button} variant={level >= 6 ? "primary" : "secondary"} onClick={press} className="text-body">Press me</Button>
        </div>
      </div>
      <div className="grid items-center justify-items-center gap-x-4 gap-y-2 min-[22rem]:grid-cols-[auto_minmax(0,1fr)] min-[22rem]:justify-items-start sm:gap-x-7">
        <div className="relative grid size-44 place-items-center">
          <Dial aria-label="Loudness" size={124} min={0} max={TOP} step={1} value={level} onValueChange={turn} format={(value) => `${value}, ${steps[value].name}`} />
          <span aria-hidden className="pointer-events-none absolute inset-0 text-micro font-medium">
            {steps.map((step, index) => <span key={step.name} style={seat(index)} className={cn("absolute top-1/2 left-1/2 tabular-nums transition-colors", index <= level && level > 0 ? "text-accent-ink" : "text-ink-3", index === level && "font-semibold")}>{index}</span>)}
          </span>
        </div>
        <div className="grid min-w-0 content-center gap-1">
          <p className="flex items-baseline gap-2.5 font-semibold tracking-[-0.03em] text-ink"><Ticker className="text-[2.75rem] leading-none sm:text-[3.25rem]">{String(level)}</Ticker><span className="text-heading tracking-[-0.02em]">{name}</span></p>
          <p aria-live="polite" className="min-h-[3lh] max-w-xs text-body text-pretty text-ink-2 min-[22rem]:min-h-[4lh] sm:min-h-[2lh]">{level === 0 && presses > 2 ? "Satisfying, isn’t it? Now turn it up." : says}</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {level < TOP ? <Button size="sm" onClick={() => turn(TOP)}>Straight to eleven</Button> : <Button size="sm" onClick={() => turn(0)}>Quiet again</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}
