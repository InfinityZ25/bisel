/*
 * The one big press. It's a slab of iron as hot as the set was hard: it goes down
 * all the way, stays down for a moment, cold, and comes up with what's next on
 * it. While it's down nobody can press it, so nobody writes down a set twice.
 */
import { Button } from "@bisel/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";

import type { Fire } from "./act.js";
import type { Forged } from "./fire.js";
import { Warm } from "./warm.js";

/** Milliseconds. Two taps of an impatient thumb are about 150 apart. */
const DOWN = 900;

/** Whether it's down, for all that stands in that place one after another: what's there when it comes up is something else to be pressed. */
export function useDown() {
  const [words, setWords] = useState<string | null>(null);
  const until = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    /** What it says until it's up again. Nothing said, it already says what's next. */
    words,
    /** Asked by a key or a finger, which don't wait for the page to be drawn. */
    isDown: () => performance.now() < until.current,
    push(what = "") {
      until.current = performance.now() + DOWN;
      setWords(what);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setWords(null), DOWN);
    },
    /** Taken back, there's nothing to wait for. */
    lift() {
      until.current = 0;
      clearTimeout(timer.current);
      setWords(null);
    },
  };
}
export type Down = ReturnType<typeof useDown>;

export function Press({ down, iron, fire = null, onPress, ref, children }: { down: Down; /** What it's forged from. */ iron: Forged; fire?: Fire | null; onPress: () => void; ref?: Ref<HTMLButtonElement>; children: ReactNode }) {
  const held = down.words !== null;
  return (
    <span className="forge-press" data-down={held || undefined} style={{ "--of-face": iron.face, "--of-over": iron.over, "--of-ink": iron.ink } as CSSProperties}>
      <Button
        ref={ref}
        variant="primary"
        size="lg"
        data-sound="none"
        aria-disabled={held || undefined}
        className="forge-done"
        // Enter held down is one press.
        onKeyDown={(event) => event.repeat && event.key === "Enter" && event.preventDefault()}
        onClick={() => !down.isDown() && onPress()}
      >
        <span>{down.words || children}</span>
      </Button>
      <Warm fire={fire} className="forge-warm-edge" />
    </span>
  );
}
