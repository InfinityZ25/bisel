import { PowerButton, cn } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import type { Day } from "./day.js";
import { clack, creak, denied } from "./effects.js";
import { LAST_STOP } from "./ground.js";
import { Lamp } from "./parts.js";
import type { Run } from "./run.js";
import { stations } from "./stations.js";

/** Why the big one is still locked, as short as it can be said. */
export function locked(day: Day, cleared: boolean): string | null {
  if (day.phase === "final") return null;
  if (!day.poll) return "Ask the room first.";
  if (!cleared) {
    const left = stations.filter(({ id }) => day.poll!.said[id] !== "go" && !day.overruled.includes(id)).length;
    return `${left === 1 ? "One station" : `${left} stations`} to go.`;
  }
  return day.time < -LAST_STOP - 0.01 || day.phase !== "count" ? "Not before ten seconds." : null;
}

/** What it was all for. Its lamp comes up by itself under the glass when it's theirs, and once it's pressed it stays down. */
export function LaunchKey({ run, why, gone, size }: { run: Run; why: string | null; /** Pressed: there's nothing more to do with it. */ gone: boolean; size: number }) {
  const [up, setUp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lifted = useRef(0);
  const free = why === null;
  // Whatever made it safe to lift is gone: it falls shut.
  if (up && !free) setUp(false);
  useEffect(() => {
    if (up) box.current?.querySelector<HTMLElement>(".bisel-power")?.focus({ preventScroll: true });
  }, [up]);
  return (
    <div className="apogee-launch-place" style={{ "--button": `${size}px`, "--edge": `${Math.round(size * 0.12)}px` } as React.CSSProperties}>
      <div ref={box} data-launch="" data-up={up || undefined} data-free={free || undefined} data-gone={gone || undefined} className="apogee-launch">
        <PowerButton label="Launch" tone="warn" size={size} state={up || gone ? "on" : "off"} aria-pressed={gone} disabled={!up && !gone} aria-disabled={gone || undefined} tabIndex={up ? 0 : -1} onClick={() => !gone && performance.now() - lifted.current > 280 && run.order({ do: "commit" })}>Launch</PowerButton>
        <button
          type="button"
          className="apogee-lid focus-ring"
          aria-label={up ? "Put the glass back" : "Lift the glass over the launch button"}
          aria-expanded={up}
          aria-disabled={!free || gone || undefined}
          aria-describedby="apogee-lock"
          onClick={() => {
            if (gone) return;
            if (!free) return denied(box.current);
            (up ? clack : creak)();
            // Twice in a hurry is still one press: the glass, and nothing else.
            lifted.current = performance.now();
            setUp(!up);
          }}
        >
          <span /><span /><i />
        </button>
      </div>
      <p id="apogee-lock" className={cn("apogee-lock", free ? "text-good" : "text-ink-3")}><Lamp tone={free ? "good" : undefined} className="me-1.5 inline-block align-middle" />{why ?? (gone ? "It’s going." : up ? "Press, and it’s going." : "Lift the glass.")}</p>
    </div>
  );
}
