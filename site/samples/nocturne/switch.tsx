import { cn, createPose, followPress, keyboardInitiated, type Pose, sound, swallowClick, touch, useRelease } from "@bisel/react";
import { useEffect, useRef, type PointerEvent } from "react";


/** How far a hand goes to throw it, in pixels, and how far it leans either way, in degrees. */
const [THROW, LEAN] = [26, 42];

/** The switch on the wall by the door. It clicks over, or it's pushed: past the middle it goes by itself. */
export function WallSwitch({ on, onChange, label, className }: { on: boolean; onChange: (on: boolean) => void; label: string; className?: string }) {
  const bat = useRef<HTMLSpanElement>(null);
  const pose = useRef<Pose<{ at: number }>>(null);
  const release = useRelease();
  useEffect(() => {
    pose.current = createPose({ at: on ? 1 : -1 }, { precision: { at: 0.004 }, draw: ({ at }) => bat.current?.style.setProperty("--at", at.toFixed(3)) });
    return () => pose.current?.stop();
    // Only where it starts.
  }, []);
  useEffect(() => {
    if (keyboardInitiated()) pose.current?.put({ at: on ? 1 : -1 });
    else pose.current?.go({ at: on ? 1 : -1 }, { response: 0.17, damping: 0.62 });
  }, [on]);
  const flick = (next: boolean) => {
    sound(next ? "on" : "off", { from: bat.current });
    touch("press");
    onChange(next);
  };
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    const from = event.clientY;
    let [now, moved] = [on, false];
    release.current?.();
    release.current = followPress(event, (move) => {
      const by = from - move.clientY;
      if (!moved && Math.abs(by) < 5) return;
      moved = true;
      const at = Math.max(-1, Math.min(1, (on ? 1 : -1) + (by / THROW) * 2));
      const over = at > 0.15 || (now && at > -0.15);
      if (over !== now) flick((now = over));
      // Until it goes, it only gives a little.
      pose.current?.go({ at: now ? 0.7 + Math.max(0, at) * 0.3 : -0.7 + Math.min(0, at) * 0.3 }, { response: 0.12, damping: 0.8 });
    }, () => {
      release.current?.();
      release.current = null;
      if (!moved) return;
      swallowClick();
      pose.current?.go({ at: now ? 1 : -1 }, { response: 0.17, damping: 0.62 });
    });
  };
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onPointerDown={press} onClick={() => flick(!on)} className={cn("noct-switch focus-ring", className)}>
      <span aria-hidden className="noct-switch-plate"><i /><span className="noct-switch-slot"><span ref={bat} className="noct-switch-bat" style={{ "--at": on ? 1 : -1, "--lean": `${LEAN}deg` } as React.CSSProperties} /></span><i /></span>
    </button>
  );
}
