import { cn } from "@bisel/react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useEffect, useRef, type PointerEvent } from "react";

import type { Game } from "./game.js";

const ways = [
  { name: "Up", way: [0, 1], Icon: ChevronUp, at: "col-start-2 row-start-1" },
  { name: "Left", way: [-1, 0], Icon: ChevronLeft, at: "col-start-1 row-start-2" },
  { name: "Right", way: [1, 0], Icon: ChevronRight, at: "col-start-3 row-start-2" },
  { name: "Down", way: [0, -1], Icon: ChevronDown, at: "col-start-2 row-start-3" },
] as const;
/** What a press that comes from no finger is worth, in milliseconds: a push. */
const NUDGE = 450;

/** Which way. A thumb slides about on it, and each arm of it is a button as well. */
export function Stick({ game, off }: { game: Game; /** There's nothing to steer. */ off: boolean }) {
  const pad = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const held = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lean = (x: number, y: number) => {
    knob.current!.style.transform = `translate(${(x * 26).toFixed(1)}px, ${(-y * 26).toFixed(1)}px)`;
    game.steer([x, y]);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Sent there by a key, a pad or the computer, it goes along, and whoever looks on sees how it's done.
  useEffect(() => {
    let [x, y] = [0, 0];
    return game.each(({ hand }) => {
      if (held.current !== null || (x === hand.x && y === hand.y)) return;
      const off = Math.max(1, Math.hypot(hand.x, hand.y));
      knob.current!.style.transform = `translate(${((hand.x / off) * 26).toFixed(1)}px, ${((-hand.y / off) * 26).toFixed(1)}px)`;
      [x, y] = [hand.x, hand.y];
    });
  }, [game]);
  const follow = (event: PointerEvent) => {
    const box = pad.current!.getBoundingClientRect();
    const [dx, dy] = [(event.clientX - box.left) / box.width - 0.5, 0.5 - (event.clientY - box.top) / box.height];
    const off = Math.hypot(dx, dy);
    // As far as it goes well before the edge: a thumb covers most of it.
    const much = off < 0.07 ? 0 : Math.min(1, (off - 0.04) / 0.24) / off;
    lean(dx * much, dy * much);
  };
  const letGo = (event: PointerEvent) => {
    // Taken over from the arm it came down on, it hasn't been let go.
    if (held.current !== event.pointerId || (event.type === "lostpointercapture" && event.target !== event.currentTarget)) return;
    held.current = null;
    lean(0, 0);
  };
  return (
    <div
      ref={pad}
      role="group"
      aria-label="Which way"
      data-off={off || undefined}
      className="aboard-stick"
      onPointerDown={(event) => {
        if (event.button || held.current !== null) return;
        clearTimeout(timer.current);
        held.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={(event) => held.current === event.pointerId && follow(event)}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      // Held for a while it's still a stick, and not something to ask about.
      onContextMenu={(event) => event.preventDefault()}
    >
      {ways.map(({ name, way, Icon, at }) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          className={cn("focus-ring", at)}
          onClick={(event) => {
            // From a finger it's been done already.
            if (event.detail) return;
            clearTimeout(timer.current);
            lean(way[0], way[1]);
            timer.current = setTimeout(() => lean(0, 0), NUDGE);
          }}
        >
          <Icon aria-hidden />
        </button>
      ))}
      <span ref={knob} aria-hidden className="aboard-knob" />
    </div>
  );
}
