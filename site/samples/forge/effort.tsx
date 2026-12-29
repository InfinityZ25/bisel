/* How hard it was: a slider, and a face that has been there. */
import { Slider, cn } from "@bisel/react";
import { useId } from "react";

import { heatColor } from "./fire.js";
import { feltLike, warmth } from "./strength.js";

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const n = (value: number) => value.toFixed(2);

/**
 * One face, from "was that it?" to nothing left, and every line in it is
 * somewhere on its way from the one to the other. It's cast from the same iron
 * as the plates. What it feels is cut into it, and the harder it was the hotter
 * it is in there, until it's a furnace with its door shut.
 */
export function EffortFace({ effort, className }: { effort: number; className?: string }) {
  const id = useId();
  const hard = Math.min(1, Math.max(0, (effort - 5) / 5));
  // It smiles for a while, and then it clenches what it has for teeth.
  const smile = Math.max(-0.25, 1 - hard * 1.9);
  const open = Math.max(0, (hard - 0.45) / 0.55) ** 0.8;
  const squint = hard ** 1.6;
  const brow = mix(0, 3.6, squint);
  const [wide, y, high] = [mix(7.6, 8.4, hard), mix(30.4, 31, hard), open * 3.9];
  const [left, right] = [24 - wide, 24 + wide];
  const mouth = open
    ? `M${n(left + 1.6)} ${n(y - high)}Q24 ${n(y - high - 1)} ${n(right - 1.6)} ${n(y - high)}Q${n(right + 1)} ${n(y - high * 0.5)} ${n(right)} ${n(y + high * 0.4)}Q${n(right - 0.6)} ${n(y + high + 0.2)} ${n(right - 2.4)} ${n(y + high)}Q24 ${n(y + high - 1.2)} ${n(left + 2.4)} ${n(y + high)}Q${n(left + 0.6)} ${n(y + high + 0.2)} ${n(left)} ${n(y + high * 0.4)}Q${n(left - 1)} ${n(y - high * 0.5)} ${n(left + 1.6)} ${n(y - high)}Z`
    : `M${n(left)} ${n(y - smile * 1.6)}Q24 ${n(y + smile * 7)} ${n(right)} ${n(y - smile * 1.6)}`;
  const eyes = [-1, 1].map((side) => (squint < 0.6
    ? `M${n(24 + side * 7.4)} ${n(20.6 - mix(1.5, 0.2, squint / 0.6))}V${n(20.6 + mix(1.5, 0.2, squint / 0.6))}`
    : `M${n(24 + side * 10.6)} ${n(18.8)}L${n(24 + side * 5.8)} ${n(21.2)}L${n(24 + side * 10.6)} ${n(23.2)}`)).join("");
  const brows = [-1, 1].map((side) => `M${n(24 + side * 11.4)} ${n(14.8 - brow * 0.12)}L${n(24 + side * 4.4)} ${n(14.4 + brow)}`).join("");
  const cuts = <><path d={eyes} strokeWidth={squint < 0.6 ? 3.4 : 2.3} /><path d={brows} strokeWidth="2.2" opacity={n(0.55 + 0.45 * hard)} /><path d={mouth} className={open ? "forge-face-mouth" : undefined} strokeWidth={open ? 1.6 : 2.4} /></>;
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={cn("forge-face", className)} style={{ "--hot": heatColor(0.34 + hard * 0.5), "--much": n(Math.min(1, hard * 1.5)) } as React.CSSProperties}>
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop className="forge-face-lit" /><stop offset="0.45" className="forge-face-side" /><stop offset="1" className="forge-face-dark" /></linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop className="forge-face-far" /><stop offset="1" className="forge-face-near" /></linearGradient>
      </defs>
      {/* Lit from wherever the theme's light stands: a rim, the step down from it, and the dish. */}
      <g className="forge-face-cast">
        <circle cx="24" cy="24" r="23" fill={`url(#${id}r)`} />
        <circle cx="24" cy="24" r="20" fill={`url(#${id}r)`} transform="rotate(180 24 24)" />
        <circle cx="24" cy="24" r="18.8" fill={`url(#${id}d)`} />
      </g>
      <g className="forge-face-lip">{cuts}</g>
      <g className="forge-face-cut">{cuts}</g>
      {hard > 0.05 && <g className="forge-face-glow">{cuts}</g>}
      {hard > 0.05 && <g className="forge-face-heat">{cuts}</g>}
      {open > 0.2 && <path d={[-4.6, 0, 4.6].map((x) => `M${n(24 + x)} ${n(y - high - 1.4)}V${n(y + high + 0.9)}`).join("")} className="forge-face-grate" />}
    </svg>
  );
}

const stops = [5, 6, 7, 8, 9, 10];
export const heatTrack = `linear-gradient(to right, ${stops.map((effort) => heatColor(warmth(effort))).join(", ")})`;

export function Effort({ value, onChange, className }: { value: number; onChange: (effort: number) => void; className?: string }) {
  return (
    <div className={cn("forge-effort", className)}>
      <EffortFace effort={value} className="size-12 shrink-0" />
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span id="forge-effort" className="forge-effort-name text-small text-ink-3">How hard</span>
          <span className="truncate text-body font-medium text-ink">{feltLike(value)}</span>
        </div>
        <Slider aria-labelledby="forge-effort" min={5} max={10} step={0.5} value={value} onValueChange={onChange} format={feltLike} track={heatTrack} />
      </div>
    </div>
  );
}
