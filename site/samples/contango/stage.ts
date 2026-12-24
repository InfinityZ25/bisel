import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

import { createStage, type Draw, type Stage, type StageOptions } from "./canvas.js";
export type { Draw, Layer, Stage } from "./canvas.js";

/**
 * A canvas in an element, or several one over the other, drawn by functions
 * that see what the component knows now. They're drawn when they're told to.
 */
export function useStage(host: RefObject<HTMLElement | null>, draws: readonly Draw[], options: StageOptions = {}): RefObject<Stage | null> {
  const stage = useRef<Stage | null>(null);
  const latest = useRef({ draws, options });
  useLayoutEffect(() => {
    latest.current = { draws, options };
  });
  useEffect(() => {
    const made = createStage(host.current!, draws.map((_, at): Draw => (...given) => latest.current.draws[at](...given)), { ...options, onSize: (...size) => latest.current.options.onSize?.(...size) });
    stage.current = made;
    return () => {
      stage.current = null;
      made.stop();
    };
  }, []);
  return stage;
}
