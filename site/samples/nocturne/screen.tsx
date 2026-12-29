import { cn } from "@bisel/react";
import { useLayoutEffect, useRef, type ComponentProps } from "react";

import { useProjector } from "./booth.js";

/** Somewhere for the picture to hang. It comes from wherever it was, and when this goes it goes on to the next. */
export function Screen({ on = true, className, ...props }: ComponentProps<"div"> & { /** Whether it hangs here now. */ on?: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const projector = useProjector();
  useLayoutEffect(() => {
    if (!on) return;
    const it = slot.current!;
    void projector.hang(it);
    return () => projector.unhang(it);
  }, [projector, on]);
  return <div ref={slot} className={cn("noct-screen", className)} {...props} />;
}
