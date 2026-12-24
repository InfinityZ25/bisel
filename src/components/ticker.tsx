"use client";

import { useEffect, useState, type ComponentProps } from "react";

import { cn } from "../lib/cn.js";
import { digitAt, restTicker, turnTicker } from "../lib/digits.js";
import { still } from "../lib/flip.js";

export type TickerProps = Omit<ComponentProps<"span">, "children"> & {
  /** Already formatted: "$1,240.50", "12:45", "3 of 8". */
  children: string | number;
};

/**
 * A figure whose digits roll to their new value, the way the number went. Give
 * it the text as you'd print it, in any format; it reads aloud as that text.
 * Following a hand, as beside a slider, it keeps up instead.
 */
export function Ticker({ children, className, ...props }: TickerProps) {
  const text = String(children);
  const [state, setState] = useState(() => restTicker(text));
  if (state.text !== text) setState(turnTicker(state, text, performance.now(), still()));
  useEffect(() => {
    if (!state.parts) return;
    const timer = setTimeout(() => setState((now) => restTicker(now.text, now.at)), 600);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <span className={cn("bisel-ticker", className)} {...props}>
      {/* The same element either way, so that a change is read aloud once. */}
      <span className={state.parts ? "sr-only" : "bisel-ticker-face"}>{text}</span>
      {state.parts && <span aria-hidden className="bisel-ticker-face">
        {state.parts.map((part) => {
          const shown = { "data-enter": part.entering || undefined, "data-leave": part.leaving || undefined };
          if (part.roll === null) return <span key={part.key} className="bisel-ticker-text" {...shown}><span>{part.char}</span></span>;
          const [low, base] = [part.low!, part.base!];
          return (
            <span key={part.key} className="bisel-digit" {...shown}>
              <span>
                <span className="bisel-digit-room">0</span>
                <span className="bisel-digit-strip" style={{ "--roll": part.roll - base, "--was": (part.was ?? part.roll) - base } as React.CSSProperties}>
                  {Array.from({ length: part.high! - low + 1 }, (_, index) => <span key={low + index} style={{ "--at": low + index - base } as React.CSSProperties}>{digitAt(low + index)}</span>)}
                </span>
              </span>
            </span>
          );
        })}
      </span>}
    </span>
  );
}
