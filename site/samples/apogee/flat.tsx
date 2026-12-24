import { written } from "./camera.js";
import { RocketDrawing } from "./drawing.js";
import css from "./flat.css?inline";
import { useShown } from "./parts.js";
import type { Run } from "./run.js";

/** What's outside where there's nothing to draw it properly with: the ground, the figures on it, and the rocket. Four pictures a second, and the instruments say the rest. */
export default function Flat({ run }: { run: Run }) {
  const { day } = useShown(run);
  const { rocket, body, phase, throttle } = day;
  const flying = day.time > 0 && phase !== "count";
  // How far the ground has gone from under it, and how much of the sky is left.
  const [up, out] = flying ? [Math.min(1, body.height / 600), Math.min(1, body.height / 60e3)] : [0, 0];
  return (
    <div aria-hidden className="apogee-flat" style={{ "--up": up.toFixed(3), "--out": out.toFixed(3) } as React.CSSProperties}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <span className="apogee-ground"><span className="apogee-figures">{written(day)}</span></span>
      {phase !== "lost" && (
        <span className="apogee-drawn" style={{ rotate: `${flying ? body.tilt.toFixed(1) : 0}deg` }}>
          <RocketDrawing rocket={rocket} metre={6.4} />
          <i style={{ scale: `1 ${(phase === "final" && day.since.ignition === null ? 0 : throttle.now).toFixed(2)}` }} />
        </span>
      )}
    </div>
  );
}
