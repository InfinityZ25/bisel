import { followPress, swallowClick, touch, useRelease } from "@bisel/react";
import { useRef, type PointerEvent, type ReactNode } from "react";

import { handOn } from "./hand.js";

/** Held this long, it's not a press any more. Twice within this long, it's two. In milliseconds. */
const [HOLD, TWICE] = [420, 280];

type GlassProps = {
  onPress: () => void;
  /** A finger has only touched it: for what's hidden to come back, or go. */
  onTap: () => void;
  onSkip: (seconds: number) => void;
  /** Held down, it goes at twice the speed. */
  onRush: (on: boolean) => void;
  /** Dragged up or down on the right of it, by so much of the whole. */
  onLouder: (by: number) => void;
  children?: ReactNode;
};

/** What's between a hand and the picture: a click stops and starts it, a finger has the rest. */
export function Glass({ onPress, onTap, onSkip, onRush, onLouder, children }: GlassProps) {
  const release = useRelease();
  const last = useRef({ time: 0, timer: 0 });
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    const mouse = event.pointerType === "mouse";
    const { currentTarget } = event;
    const { x, y, width, height } = handOn(currentTarget, event);
    let [rushing, dragging, went] = [false, false, y];
    const hold = window.setTimeout(() => {
      rushing = true;
      touch("press");
      onRush(true);
    }, HOLD);
    release.current?.();
    const end = () => {
      clearTimeout(hold);
      release.current = null;
      if (rushing) onRush(false);
    };
    const stop = followPress(event, (move) => {
      if (rushing) return;
      const now = handOn(currentTarget, move);
      if (!dragging && Math.hypot(now.x - x, now.y - y) > 9) {
        clearTimeout(hold);
        dragging = Math.abs(now.y - y) > Math.abs(now.x - x) && (mouse || x > width / 2);
        went = now.y;
        if (!dragging) return release.current?.();
      }
      if (!dragging) return;
      onLouder((went - now.y) / (height * 0.8));
      went = now.y;
    }, (up) => {
      const was = rushing || dragging;
      release.current?.();
      if (was) return swallowClick();
      if (up.type !== "pointerup") return;
      if (mouse) return onPress();
      const now = performance.now();
      const { current: before } = last;
      const side = x / width;
      if (now - before.time < TWICE && (side < 0.4 || side > 0.6)) {
        clearTimeout(before.timer);
        before.time = 0;
        touch("tap");
        onSkip(side < 0.5 ? -10 : 10);
        return;
      }
      before.time = now;
      before.timer = window.setTimeout(onTap, TWICE);
    });
    release.current = () => {
      stop();
      end();
    };
  };
  return <div className="noct-glass" onPointerDown={press} onContextMenu={(event) => event.preventDefault()}>{children}</div>;
}
