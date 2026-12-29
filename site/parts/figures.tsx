import { Button, Input, cn } from "@bisel/react";
import { useState } from "react";

/** The five depths, side by side, each on the real utility. */
export function Depths() {
  const box = "grid h-20 min-w-0 place-items-center px-1 text-center text-small font-medium text-ink-2";
  return (
    <div className="grid w-full max-w-lg grid-cols-3 gap-4 sm:grid-cols-5">
      <div className={cn(box, "well rounded-card")}>Well</div>
      <div className={cn(box, "rounded-card border border-line-field bg-surface")}>Field</div>
      <div className={cn(box, "lifted rounded-card")}>Card</div>
      <div className={cn(box, "raised rounded-card")}>Raised</div>
      <div className={cn(box, "floating-surface rounded-card")}>Floating</div>
    </div>
  );
}

/** Item 8 + 4 of padding = 12. Card 14 + 10 = 24. */
export function Corners() {
  return (
    <svg viewBox="0 0 340 190" className="h-full max-h-52 w-full max-w-md" role="img" aria-label="A well of radius 24 around a card of radius 14, ten apart. Their corners are drawn from the same centre.">
      <defs><clipPath id="corner"><path d="M0 0h340v190H0z" /></clipPath></defs>
      <g clipPath="url(#corner)">
        <path d="M340 20H134a96 96 0 0 0-96 96v90h302" fill="var(--bisel-well)" stroke="var(--bisel-line-strong)" />
        <path d="M340 60H134a56 56 0 0 0-56 56v90h262" fill="var(--bisel-surface)" stroke="var(--bisel-line-strong)" />
        <g stroke="var(--bisel-accent-ink)" fill="none">
          <circle cx="134" cy="116" r="96" strokeDasharray="3 5" opacity=".45" />
          <circle cx="134" cy="116" r="56" strokeDasharray="3 5" opacity=".45" />
          <path d="M134 116 66.1 48.1" strokeWidth="1.5" />
          <path d="M238 20v40" strokeWidth="1.5" />
          <path d="M233 20h10M233 60h10" strokeWidth="1.5" />
        </g>
        <circle cx="134" cy="116" r="3.5" fill="var(--bisel-accent-ink)" />
        <g fill="var(--bisel-ink)" fontSize="13" fontWeight="500" style={{ fontVariantNumeric: "tabular-nums" }}>
          <text x="250" y="45">10</text>
          <text x="146" y="121">14 inside, 24 outside</text>
        </g>
      </g>
    </svg>
  );
}

export const type = [
  ["display", "text-display font-semibold", "Alder dining table"],
  ["heading", "text-heading font-semibold", "$2,480.00"],
  ["title", "text-title font-semibold", "What the piece is made of"],
  ["body", "text-body", "Oiled, with the knot at the left end kept."],
  ["small", "text-small text-ink-2", "Promised for 19 February"],
  ["caption", "text-caption font-medium text-ink-3", "Three drawings"],
  ["micro", "text-micro font-medium text-ink-3", "Home"],
] as const;

export function Types() {
  return (
    <ul className="grid w-full max-w-md gap-1.5">
      {type.map(([name, className, words]) => (
        <li key={name} className="flex items-baseline gap-5"><span className="w-14 shrink-0 font-mono text-micro text-ink-3">{name}</span><span className={cn("min-w-0 truncate", className)}>{words}</span></li>
      ))}
    </ul>
  );
}

/** A press, drawn: 150ms to .96 and back. */
export function Presses() {
  const [count, setCount] = useState(0);
  return (
    <div className="grid w-full max-w-md justify-items-center gap-6">
      <Button size="lg" variant="primary" onClick={() => setCount(count + 1)}>Press and hold</Button>
      <dl className="grid w-full gap-2 text-small">
        {[["Press", 150], ["Arrive", 300], ["Leave", 120]].map(([name, time]) => (
          <div key={name} className="flex items-center gap-3">
            <dt className="w-12 text-ink-2">{name}</dt>
            <dd className="flex flex-1 items-center gap-3 text-ink-3 tabular-nums"><span className="h-1.5 rounded-full bg-accent" style={{ width: `${Number(time) / 4}%` }} />{time} ms</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export const FieldSample = () => <Input aria-label="Client" placeholder="Pilar Soto" />;
