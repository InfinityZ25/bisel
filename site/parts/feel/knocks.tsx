import { Button, Field, Slider, getFeel, jolt, refuse, shake, shakeScreen, sound, thump, touch } from "@bisel/react";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";

import { Stand, short } from "./said.js";

/* Four things worth knocking. Their colours are their own, whatever the theme. */
const steel = <linearGradient id="knock-steel" x1="0.1" x2="0.7" y2="1"><stop stopColor="oklch(0.96 0.004 240)" /><stop offset="0.5" stopColor="oklch(0.77 0.01 240)" /><stop offset="1" stopColor="oklch(0.54 0.012 245)" /></linearGradient>;
const dark = "oklch(0.34 0.012 250)";

const clock = (
  <>
    <defs>{steel}<radialGradient id="knock-clock" cx="0.35" cy="0.25" r="0.9"><stop stopColor="oklch(0.8 0.12 200)" /><stop offset="1" stopColor="oklch(0.52 0.11 215)" /></radialGradient></defs>
    <path d="M29 82l-7 9M67 82l7 9" stroke={dark} strokeWidth="5" strokeLinecap="round" />
    <path d="M44 14h8M48 14v10" stroke={dark} strokeWidth="3.5" strokeLinecap="round" />
    <path d="M14 30a14 14 0 0 1 24-12zM82 30a14 14 0 0 0-24-12z" fill="url(#knock-steel)" stroke={dark} strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="48" cy="56" r="33" fill="url(#knock-clock)" />
    <circle cx="48" cy="56" r="25.5" fill="oklch(0.97 0.012 90)" stroke="oklch(0.36 0.06 215 / 0.55)" strokeWidth="1.4" />
    <path d="M48 34v4M48 74v4M26 56h4M66 56h4" stroke="oklch(0.45 0.01 240)" strokeWidth="2" strokeLinecap="round" />
    <path d="M48 56V42M48 56l10 6" stroke={dark} strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="48" cy="56" r="2.6" fill="oklch(0.62 0.2 27)" />
  </>
);
const robot = (
  <>
    <defs>{steel}</defs>
    <path d="M48 24V12" stroke={dark} strokeWidth="3" />
    <circle cx="48" cy="10" r="5" fill="oklch(0.66 0.2 27)" />
    <path d="M12 46v16M84 46v16" stroke={dark} strokeWidth="7" strokeLinecap="round" />
    <rect x="16" y="23" width="64" height="58" rx="15" fill="url(#knock-steel)" stroke={dark} strokeWidth="1.2" />
    <rect x="23" y="34" width="50" height="22" rx="11" fill="oklch(0.24 0.012 250)" />
    <circle cx="36" cy="45" r="5" fill="oklch(0.85 0.15 190)" /><circle cx="60" cy="45" r="5" fill="oklch(0.85 0.15 190)" />
    <path d="M37 70c6-5 16-5 22 0" fill="none" stroke={dark} strokeWidth="3.2" strokeLinecap="round" />
    <path d="M38 81h20l3 11H35z" fill={dark} />
  </>
);
const bell = (
  <>
    <defs><linearGradient id="knock-brass" x1="0.1" x2="0.8" y2="1"><stop stopColor="oklch(0.95 0.07 95)" /><stop offset="0.42" stopColor="oklch(0.8 0.13 85)" /><stop offset="1" stopColor="oklch(0.52 0.1 70)" /></linearGradient></defs>
    <path d="M42 28h12v9H42z" fill="oklch(0.62 0.11 75)" />
    <rect x="39" y="22" width="18" height="8" rx="4" fill="url(#knock-brass)" />
    <path d="M14 72c0-22 14-37 34-37s34 15 34 37z" fill="url(#knock-brass)" />
    <path d="M25 63c2-11 8-17 16-19" fill="none" stroke="white" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" />
    <path d="M10 72h76a3 3 0 0 1 3 3v1H7v-1a3 3 0 0 1 3-3z" fill="oklch(0.7 0.12 80)" />
    <path d="M10 76h76v11a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill={dark} />
  </>
);
const skittle = (
  <>
    <defs><linearGradient id="knock-pin" x2="1"><stop stopColor="oklch(0.86 0.02 80)" /><stop offset="0.35" stopColor="oklch(0.99 0.008 90)" /><stop offset="1" stopColor="oklch(0.74 0.03 75)" /></linearGradient><clipPath id="knock-body"><path d="M39 91c-6-10-11-21-9-33 2-10 9-15 9-24 0-5-3-9-3-15a12 12 0 0 1 24 0c0 6-3 10-3 15 0 9 7 14 9 24 2 12-3 23-9 33z" /></clipPath></defs>
    <g clipPath="url(#knock-body)"><path d="M20 0h60v96H20z" fill="url(#knock-pin)" /><path d="M20 28c18 4 38 4 56 0v5c-18 4-38 4-56 0zM20 37c18 4 38 4 56 0v5c-18 4-38 4-56 0z" fill="oklch(0.6 0.2 27)" /><path d="M58 0h30v96H55c10-20 12-40 3-52z" fill="black" fillOpacity="0.08" /></g>
  </>
);

type Name = "shake" | "refuse" | "thump" | "jolt";
const four: [name: Name, what: string, says: string, picture: ReactNode][] = [
  ["shake", "An alarm clock", "It’s going off", clock],
  ["refuse", "A robot", "It won’t have it", robot],
  ["thump", "A desk bell", "Hit straight on", bell],
  ["jolt", "A skittle", "Knocked from one side", skittle],
];

export function Knocks() {
  const [strength, setStrength] = useState(0.6);
  const [last, setLast] = useState("shake(clock, { strength: 0.6 })");
  const knock = (name: Name, event: MouseEvent<HTMLButtonElement>) => {
    const thing = event.currentTarget.querySelector("[data-thing]");
    const box = event.currentTarget.getBoundingClientRect();
    if (name === "shake") {
      shake(thing, { strength });
      sound("alarm", { from: thing, kit: "metal", volume: 0.3 + strength * 0.7 });
      setLast(`shake(clock, { strength: ${short(strength)} })`);
    } else if (name === "refuse") {
      refuse(thing);
      sound("bad", { from: thing });
      setLast("refuse(robot)");
    } else if (name === "thump") {
      thump(thing, { strength });
      sound("coin", { from: thing, kit: "metal", pitch: -4, volume: 0.3 + strength * 0.7 });
      setLast(`thump(bell, { strength: ${short(strength)} })`);
    } else {
      // From the side it's pressed on, to the other.
      const angle = event.detail && event.clientX > box.x + box.width / 2 ? 180 : 0;
      jolt(thing, angle, { strength });
      sound("drop", { from: thing, kit: "wood", volume: 0.3 + strength * 0.7 });
      setLast(`jolt(skittle, ${angle}, { strength: ${short(strength)} })`);
    }
    touch(name === "refuse" ? "bad" : "tap");
  };
  return (
    <Stand code={last} flush>
      <div data-sound="none">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {four.map(([name, what, says, picture], index) => (
            <button key={name} type="button" onClick={(event) => knock(name, event)} className={"focus-ring-inset group relative flex cursor-pointer touch-manipulation flex-col items-center border-line px-3 pt-7 pb-5 transition-colors select-none hover:bg-surface-2 " + ["border-e border-b lg:border-b-0", "border-b lg:border-e lg:border-b-0", "border-e", ""][index]}>
              <svg data-thing viewBox="0 0 96 96" role="img" aria-label={what} className="size-24 overflow-visible sm:size-28" style={{ transformOrigin: name === "jolt" ? "50% 92%" : name === "thump" ? "50% 94%" : undefined }}>{picture}</svg>
              <span aria-hidden className="-mt-1 h-2 w-16 rounded-[50%] bg-black/25 blur-[4px] dark:bg-black/60" />
              <code className="mt-4 font-mono text-body font-medium text-ink">{name}</code>
              <span className="mt-0.5 text-center text-small text-ink-3">{says}</span>
            </button>
          ))}
        </div>
        <Screen strength={strength} onStrength={setStrength} onHit={() => setLast(`shakeScreen({ strength: ${short(strength)} })`)} />
      </div>
    </Stand>
  );
}

/** What's left in the screen, and how far that throws it. Hit again before it's gone, and they add up. */
function Screen({ strength, onStrength, onHit }: { strength: number; onStrength: (value: number) => void; onHit: () => void }) {
  const bars = useRef<HTMLDivElement>(null);
  const state = useRef({ peak: 0, hit: 0, lasts: 1 });
  const hit = () => {
    const now = performance.now();
    const { peak, hit: before, lasts } = state.current;
    const left = Math.max(0, peak * (1 - (now - before) / lasts));
    const next = Math.min(1, left + strength * getFeel().shake);
    state.current = { peak: next, hit: now, lasts: Math.max(240 + 620 * next, lasts - (now - before)) };
    shakeScreen({ strength });
    sound(strength > 0.7 ? "boom" : "thud", { volume: 0.3 + strength * 0.7 });
    touch("thud");
    onHit();
    const steps = Array.from({ length: 21 }, (_, index) => next * (1 - index / 20));
    [1, 2].forEach((power, index) => bars.current!.children[index].querySelector("[data-bar]")!.animate({ transform: [`scaleX(${left ** power})`, ...steps.map((step) => `scaleX(${step ** power})`)] }, { duration: state.current.lasts }));
  };
  return (
    <div className="grid items-center gap-x-10 gap-y-6 border-t border-line p-5 sm:grid-cols-2 sm:p-7">
      <div>
        <Field label="Strength"><Slider min={0.1} max={1} step={0.05} value={strength} onValueChange={onStrength} format={(value) => value.toFixed(2)} /></Field>
        <Button className="mt-5" onClick={hit}>Hit the whole screen</Button>
      </div>
      <div ref={bars} aria-hidden className="grid gap-4">
        {["What’s left in it", "How far it moves"].map((name, index) => (
          <div key={name}>
            <p className="mb-1.5 text-small text-ink-2">{name}</p>
            <div className="h-2.5 overflow-hidden rounded-full bg-well shadow-[inset_0_1px_2px_rgb(0_0_0/0.25)]">
              <div data-bar className="h-full origin-left rounded-full rtl:origin-right" style={{ transform: "scaleX(0)", background: index ? "var(--bisel-lamp-warn)" : "var(--bisel-lamp-accent)" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
