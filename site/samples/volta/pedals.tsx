/* The pedals: aluminium with rubber across it. Held they go down, slid up under the finger they go down further, and light comes through from behind. */
import { cn } from "@bisel/react";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";

import { onFeet, press, type Foot } from "./feet.js";
import { useSwell } from "./strip.js";

const says: Record<Foot, { name: string; hint: string; bars: number }> = {
  go: { name: "Accelerator", hint: "Hold it. Slide up for more.", bars: 5 },
  brake: { name: "Brake", hint: "Hold it. Slide up to stop harder.", bars: 3 },
};
/** How far down it is when it's only just held, and how far a finger slides for all of it. */
const AT_ONCE = 0.62;
const REACH = 70;

export function Pedal({ foot, className }: { foot: Foot; className?: string }) {
  const root = useRef<HTMLButtonElement>(null);
  const from = useRef<number | null>(null);
  const lamp = useRef<HTMLElement>(null);
  useSwell(lamp, 0.8);
  useEffect(() => onFeet((which, much) => {
    if (which !== foot) return;
    root.current?.style.setProperty("--down", String(much));
    root.current?.toggleAttribute("data-down", much > 0);
  }), [foot]);
  const { name, hint, bars } = says[foot];
  const up = () => {
    from.current = null;
    press(foot, 0);
  };
  const isHold = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
  return (
    <button
      ref={root}
      type="button"
      title={hint}
      aria-label={name}
      aria-description={hint}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = event.clientY;
        press(foot, AT_ONCE);
      }}
      onPointerMove={(event) => from.current !== null && press(foot, Math.round(Math.min(1, Math.max(0.12, AT_ONCE + (from.current - event.clientY) / REACH)) * 50) / 50)}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!isHold(event)) return;
        event.preventDefault();
        press(foot, event.repeat ? 1 : 0.7);
      }}
      onKeyUp={(event) => isHold(event) && up()}
      onBlur={up}
      onClick={(event) => {
        // Pressed by something that can't hold: a tap of the foot.
        if (event.detail !== 0 || from.current !== null) return;
        press(foot, 0.7);
        setTimeout(up, 1400);
      }}
      data-foot={foot}
      className={cn("volta-pedal", className)}
    >
      <i ref={lamp} aria-hidden className="volta-pedal-lamp" />
      <span className="volta-pedal-face">{Array.from({ length: bars }, (_, index) => <i key={index} />)}</span>
    </button>
  );
}
