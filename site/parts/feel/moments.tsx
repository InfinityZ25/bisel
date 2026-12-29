import { Button, Field, Segmented, Select, Slider, Ticker, arm, celebrate, cn, collect, deny, launch, moment, prefersReducedMotion, sound, type Armed, type BurstKind, type LightTone, type MomentOptions, type SoundName, type TouchName } from "@bisel/react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Said, Stand, short } from "./said.js";

/** One of them: what happens, and the call. */
const Scene = ({ code, over, children }: { code: string; /** What's on it is on its way out, over whatever is there. */ over?: boolean; children: ReactNode }) => (
  <div className={cn("flex min-w-0 flex-col rounded-well border border-line", over && "relative z-1")}>
    <div data-demo data-sound="none" className="flex min-h-72 flex-1 flex-col items-center justify-end gap-6 p-6">{children}</div>
    <Said className="rounded-b-[calc(var(--bisel-radius-well)-1px)]">{code}</Said>
  </div>
);

/** An invoice on its way to being paid. */
function Paid() {
  const [paid, setPaid] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const stamp = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const pay = () => {
    // It stays a button that can have the focus: turned off, it would drop it.
    if (paid) return;
    setPaid(true);
    // It comes down, and what follows starts when it gets there.
    const down = prefersReducedMotion() ? 0 : 130;
    if (down) stamp.current!.animate({ scale: ["2.2", "1"], opacity: [0, 1] }, { duration: down, easing: "cubic-bezier(0.6, 0, 1, 0.6)" });
    timer.current = window.setTimeout(() => {
      celebrate(paper.current);
      timer.current = window.setTimeout(() => setPaid(false), 4200);
    }, down);
  };
  return (
    <Scene code="celebrate(invoice)">
      <div ref={paper} className="lifted relative w-full max-w-60 rounded-card p-5">
        <div className="flex justify-between gap-3 text-body"><span className="text-ink-2">Six chairs</span><span className="text-ink tabular-nums">$ 780</span></div>
        <div className="mt-1.5 flex justify-between gap-3 text-body"><span className="text-ink-2">Delivery</span><span className="text-ink tabular-nums">$ 40</span></div>
        <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3"><span className="text-body font-medium text-ink">Total</span><span className="text-heading font-semibold text-ink tabular-nums">$ 820</span></div>
        <span ref={stamp} aria-hidden={!paid} className="absolute start-6 top-7 -rotate-12 rounded-tag border-[3px] border-good px-3 py-1 text-heading font-bold text-good" style={{ opacity: paid ? 1 : 0, background: "color-mix(in oklab, var(--bisel-surface) 82%, transparent)" }}>Paid</span>
      </div>
      <Button variant="primary" onClick={pay} aria-disabled={paid || undefined} className="aria-disabled:opacity-50">Mark as paid</Button>
      <p role="status" className="sr-only">{paid && "The invoice is paid"}</p>
    </Scene>
  );
}

/** A padlock that won't. */
function Locked() {
  const lock = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState(false);
  return (
    <Scene code="deny(lock)">
      <div ref={box} className="rounded-card px-4 py-2">
        <svg ref={lock} viewBox="0 0 96 110" aria-hidden className="h-36 overflow-visible">
          <defs>
            <linearGradient id="lock-body" x1="0.1" x2="0.8" y2="1"><stop stopColor="oklch(0.94 0.07 92)" /><stop offset="0.45" stopColor="oklch(0.79 0.12 84)" /><stop offset="1" stopColor="oklch(0.55 0.1 70)" /></linearGradient>
            <linearGradient id="lock-bow" x2="1"><stop stopColor="oklch(0.6 0.01 245)" /><stop offset="0.35" stopColor="oklch(0.95 0.004 240)" /><stop offset="1" stopColor="oklch(0.55 0.012 245)" /></linearGradient>
          </defs>
          <path d="M26 54V34a22 22 0 0 1 44 0v20" fill="none" stroke="url(#lock-bow)" strokeWidth="10" />
          <rect x="10" y="48" width="76" height="56" rx="10" fill="url(#lock-body)" stroke="oklch(0.42 0.08 70)" strokeWidth="1" />
          <path d="M14 58c0-4 3-6 6-6h56c3 0 6 2 6 6" fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="1.6" />
          <circle cx="48" cy="72" r="7.5" fill="oklch(0.27 0.03 70)" /><path d="M45 75h6l2.5 16h-11z" fill="oklch(0.27 0.03 70)" />
        </svg>
      </div>
      <p role="status" className="-my-2 min-h-5 text-small text-bad">{said && "It’s locked. Ask for the key at the desk."}</p>
      <Button onClick={() => { deny(box.current); setSaid(true); }}>Open it</Button>
    </Scene>
  );
}

const HOLD = 1500;
/** How long it takes to get off the top of the screen. */
const FLIGHT = 1150;
/** Held long enough, it goes. */
function Rocket() {
  const ship = useRef<HTMLDivElement>(null);
  const flame = useRef<SVGGElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const held = useRef<{ armed: Armed; began: number; frame: number } | null>(null);
  const [gone, setGone] = useState(false);
  const timer = useRef(0);
  /** How big the fire is under it, from 0 to 1. It's never the same twice. */
  const burn = (much: number) => (flame.current!.style.transform = `scale(${0.7 + much * 0.3}, ${much && much * (0.8 + Math.random() * 0.4)})`);
  const letGo = () => {
    if (!held.current) return;
    cancelAnimationFrame(held.current.frame);
    held.current.armed.stop();
    held.current = null;
    bar.current!.style.transform = "scaleX(0)";
    burn(0);
  };
  useEffect(() => () => {
    letGo();
    clearTimeout(timer.current);
  }, []);
  const press = () => {
    if (held.current || gone) return;
    const state = { armed: arm(ship.current), began: performance.now(), frame: 0 };
    held.current = state;
    const step = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - state.began) / HOLD));
      state.armed.set(share);
      bar.current!.style.transform = `scaleX(${share})`;
      burn(Math.max(0, share - 0.3) * 0.5);
      if (share < 1) state.frame = requestAnimationFrame(step);
      else {
        letGo();
        go();
      }
    };
    state.frame = requestAnimationFrame(step);
  };
  const go = () => {
    setGone(true);
    launch(ship.current);
    const calm = prefersReducedMotion();
    const up = -(ship.current!.getBoundingClientRect().bottom + 60);
    if (!calm) flame.current!.animate(Array.from({ length: 24 }, (_, index) => ({ transform: `scale(${0.9 + Math.random() * 0.25}, ${index ? 0.85 + Math.random() * 0.45 : 0.4})` })), { duration: FLIGHT });
    // Thrust: as fast again with every moment, from the first one.
    ship.current!.animate(calm ? { opacity: [1, 0] } : { translate: ["0 0", `0 ${up}px`] }, { duration: calm ? 300 : FLIGHT, easing: calm ? "ease" : "cubic-bezier(0.33, 0, 0.67, 0.33)", fill: "forwards" }).finished.then((flight) => {
      timer.current = window.setTimeout(() => {
        flight.cancel();
        ship.current?.animate(calm ? { opacity: [0, 1] } : { translate: ["0 24px", "0 0"], opacity: [0, 1] }, { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
        setGone(false);
      }, 1300);
    }, () => {});
  };
  const key = (event: KeyboardEvent, down: boolean) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!down) letGo();
    else if (!event.repeat) press();
  };
  return (
    <Scene over={gone} code={"const held = arm(rocket)\nheld.set(0.5)\nheld.stop()\nlaunch(rocket)"}>
      <div className="relative flex flex-col items-center">
        <div ref={ship}>
          <svg viewBox="0 0 64 120" aria-hidden className="h-36 overflow-visible">
            <defs>
              <linearGradient id="ship-body" x2="1"><stop stopColor="oklch(0.86 0.01 240)" /><stop offset="0.3" stopColor="oklch(0.99 0.002 240)" /><stop offset="1" stopColor="oklch(0.66 0.015 245)" /></linearGradient>
              <linearGradient id="ship-fin" x2="1"><stop stopColor="oklch(0.68 0.19 30)" /><stop offset="1" stopColor="oklch(0.5 0.17 27)" /></linearGradient>
              <linearGradient id="ship-fire" x2="0" y2="1"><stop stopColor="oklch(0.86 0.17 82)" /><stop offset="0.5" stopColor="oklch(0.72 0.2 50 / 0.85)" /><stop offset="1" stopColor="oklch(0.62 0.22 32 / 0)" /></linearGradient>
              <linearGradient id="ship-core" x2="0" y2="1"><stop stopColor="oklch(1 0 0)" /><stop offset="0.6" stopColor="oklch(0.95 0.12 95 / 0.9)" /><stop offset="1" stopColor="oklch(0.88 0.17 85 / 0)" /></linearGradient>
            </defs>
            <g ref={flame} style={{ transformOrigin: "32px 109px", transform: "scale(0.7, 0)" }}>
              <path d="M21 109c-7 16-3 34 11 62 14-28 18-46 11-62z" fill="url(#ship-fire)" />
              <path d="M26 109c-4 11-1 22 6 40 7-18 10-29 6-40z" fill="url(#ship-core)" />
            </g>
            <path d="M18 72L4 96v14l16-10zM46 72l14 24v14l-16-10z" fill="url(#ship-fin)" />
            <path d="M32 2c12 14 16 32 16 50 0 20-4 38-7 50H23c-3-12-7-30-7-50C16 34 20 16 32 2z" fill="url(#ship-body)" />
            <path d="M32 2c5 6 9 13 11.5 21h-23C23 15 27 8 32 2z" fill="url(#ship-fin)" />
            <circle cx="32" cy="46" r="8" fill="oklch(0.42 0.07 235)" stroke="oklch(0.62 0.012 245)" strokeWidth="3" /><path d="M27.5 43a6 6 0 0 1 5-3" stroke="white" strokeOpacity="0.8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M24 102h16l3 9H21z" fill="oklch(0.36 0.012 250)" />
            <path d="M32 72v36" stroke="oklch(0.5 0.17 27)" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
        <span aria-hidden className="mt-0.5 h-2 w-24 rounded-tag" style={{ background: "linear-gradient(var(--bisel-metal-high), var(--bisel-metal-low))", boxShadow: "0 0 0 var(--bisel-edge-width) var(--bisel-metal-ring)" }} />
      </div>
      <Button
        aria-disabled={gone || undefined}
        onPointerDown={(event) => !event.button && press()} onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo} onKeyDown={(event) => key(event, true)} onKeyUp={(event) => key(event, false)} onBlur={letGo} onContextMenu={(event) => event.preventDefault()}
        className="touch-none overflow-hidden aria-disabled:opacity-50 [-webkit-touch-callout:none]"
      >
        <span ref={bar} aria-hidden className="absolute inset-0 origin-left bg-warn-soft rtl:origin-right" style={{ transform: "scaleX(0)" }} />
        <span className="relative">Hold to launch</span>
      </Button>
    </Scene>
  );
}

/** A till, and what's in it. */
function Till() {
  const [count, setCount] = useState(120);
  const [empty, setEmpty] = useState(false);
  /** What there'll be when the last one has got there: said once, and not eight times. */
  const [goal, setGoal] = useState(count);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const jar = useRef<HTMLDivElement>(null);
  const purse = useRef<HTMLDivElement>(null);
  const take = () => {
    if (empty) return;
    collect(jar.current, 8, { to: purse.current, onArrive: () => setCount((now) => now + 5) });
    setGoal(count + 40);
    setEmpty(true);
    timer.current = window.setTimeout(() => setEmpty(false), 2600);
  };
  return (
    <Scene code={"collect(jar, 8, {\n  to: purse,\n  onArrive: () => setCount((now) => now + 5),\n})"}>
      <div ref={purse} className="well flex items-center gap-3 self-end rounded-full py-2 ps-2.5 pe-5">
        <span aria-hidden className="grid size-7 place-items-center rounded-full" style={{ background: "radial-gradient(circle at 38% 30%, oklch(0.95 0.1 95), oklch(0.8 0.14 82) 55%, oklch(0.6 0.12 70))", boxShadow: "inset 0 0 0 2px oklch(0.68 0.13 75), 0 1px 2px rgb(0 0 0 / 0.3)" }}><span className="h-3 w-1 rounded-full bg-[oklch(0.6_0.12_70)]" /></span>
        <Ticker className="text-heading font-semibold text-ink tabular-nums">{count}</Ticker>
      </div>
      <div ref={jar} className="flex-1 content-end">
        <svg viewBox="0 0 96 96" aria-hidden className="h-32 overflow-visible">
          <defs><linearGradient id="till-coin" x1="0.2" x2="0.8" y2="1"><stop stopColor="oklch(0.95 0.1 95)" /><stop offset="1" stopColor="oklch(0.7 0.14 76)" /></linearGradient><linearGradient id="till-glass" x2="1"><stop stopColor="oklch(0.92 0.02 220 / 0.6)" /><stop offset="0.2" stopColor="oklch(0.95 0.02 220 / 0.1)" /><stop offset="0.82" stopColor="oklch(0.92 0.02 220 / 0.1)" /><stop offset="1" stopColor="oklch(0.88 0.03 220 / 0.5)" /></linearGradient></defs>
          <g className="transition-opacity duration-300" style={{ opacity: empty ? 0 : 1, transitionDuration: empty ? "60ms" : undefined }}>{[[30, 84, 0], [48, 86, 0], [66, 84, 0], [38, 77, -12], [58, 78, 10], [28, 73, 16], [70, 74, -18], [48, 71, 4], [36, 65, 20], [61, 66, -8]].map(([x, y, turn], index) => <g key={index} transform={`rotate(${turn} ${x} ${y})`}><ellipse cx={x} cy={y + 2} rx="11" ry="4.5" fill="oklch(0.55 0.11 70)" /><ellipse cx={x} cy={y} rx="11" ry="4.5" fill="url(#till-coin)" stroke="oklch(0.62 0.12 74)" strokeWidth="0.8" /></g>)}</g>
          <path d="M26 22h44v6c10 3 14 9 14 18v36a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10V46c0-9 4-15 14-18z" fill="url(#till-glass)" stroke="light-dark(oklch(0.62 0.04 230 / 0.7), oklch(0.88 0.02 220 / 0.55))" strokeWidth="1.3" />
          <ellipse cx="48" cy="22" rx="22" ry="3.5" fill="oklch(0.95 0.01 220 / 0.2)" stroke="light-dark(oklch(0.62 0.04 230 / 0.7), oklch(0.92 0.02 220 / 0.7))" strokeWidth="1.3" />
          <path d="M20 48c0-6 2-9 6-11M20 56v20" stroke="white" strokeOpacity="0.75" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      </div>
      <Button onClick={take} aria-disabled={empty || undefined} className="aria-disabled:opacity-50">Empty the jar</Button>
      <p role="status" className="sr-only">{empty && `${goal} coins`}</p>
    </Scene>
  );
}

export const Moments = () => (
  <div className="grid gap-5 sm:grid-cols-2">
    <Paid />
    <Locked />
    <Rocket />
    <Till />
  </div>
);

const none = "none";
const sounds: SoundName[] = ["pop", "good", "coin", "sparkle", "level", "drop", "thud", "whoosh", "warn"];
const bursts: BurstKind[] = ["sparks", "confetti", "coins", "stars", "embers", "dust"];
const tones: LightTone[] = ["accent", "highlight", "third", "good", "warn", "bad"];
const touches: TouchName[] = ["tick", "tap", "press", "thud", "good", "bad", "warn"];
const choices = (names: string[]) => [{ value: none, label: "Nothing" }, ...names.map((value) => ({ value, label: value }))];

/** Your own, from the same parts. */
export function Composer() {
  const [name, setName] = useState<string>("sparkle");
  const [much, setMuch] = useState(0.4);
  const [tone, setTone] = useState<string>("highlight");
  const [thrown, setThrown] = useState<string>("stars");
  const [felt, setFelt] = useState<string>("good");
  const [ring, setRing] = useState<"yes" | "no">("yes");
  const gem = useRef<HTMLDivElement>(null);
  const options: MomentOptions = {
    ...(name !== none && { sound: name as SoundName }),
    ...(much > 0 && { shake: much }),
    ...(tone !== none && { glow: tone }),
    ...(thrown !== none && { burst: thrown as BurstKind }),
    ...(ring === "yes" && { ripple: tone === none ? "accent" : tone }),
    ...(felt !== none && { touch: felt as TouchName }),
  };
  const lines = Object.entries(options).map(([key, value]) => `  ${key}: ${typeof value === "number" ? short(value) : `"${String(value)}"`},`);
  const play = () => moment(options)(gem.current);
  const pick = (label: string, value: string, set: (value: string) => void, names: string[], heard?: boolean) => (
    <Field label={label}><Select value={value} onChange={(event) => { set(event.target.value); if (heard && event.target.value !== none) sound(event.target.value as SoundName, { from: gem.current }); }}>{choices(names).map((each) => <option key={each.value} value={each.value}>{each.label}</option>)}</Select></Field>
  );
  return (
    <Stand code={`const found = moment({\n${lines.join("\n")}\n})\nfound(gem)`}>
      <div data-sound="none" className="grid items-center gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col items-center gap-7">
          <div ref={gem} className="rounded-card p-2">
            <svg viewBox="0 0 96 84" aria-hidden className="h-32 overflow-visible">
              <path d="M24 6h48l20 24-44 50L4 30z" fill="var(--bisel-lamp-highlight)" />
              <path d="M24 6L4 30h24z" fill="white" fillOpacity="0.5" /><path d="M24 6l4 24 20-24z" fill="white" fillOpacity="0.28" /><path d="M48 6L28 30h40z" fill="white" fillOpacity="0.6" /><path d="M48 6l20 24 4-24z" fill="white" fillOpacity="0.16" /><path d="M72 6l-4 24h24z" fill="black" fillOpacity="0.08" />
              <path d="M4 30l44 50-20-50z" fill="white" fillOpacity="0.14" /><path d="M28 30l20 50 20-50z" fill="black" fillOpacity="0.1" /><path d="M68 30L48 80l44-50z" fill="black" fillOpacity="0.28" />
              <path d="M24 6h48l20 24-44 50L4 30z" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="1" strokeLinejoin="round" />
            </svg>
          </div>
          <Button variant="primary" size="lg" onClick={play}>Find it</Button>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-5">
          {pick("Sound", name, setName, sounds, true)}
          {pick("Light", tone, setTone, tones)}
          {pick("Throws", thrown, setThrown, bursts)}
          {pick("Touch", felt, setFelt, touches)}
          <Field label="Shake"><Slider min={0} max={1} step={0.05} value={much} onValueChange={setMuch} format={(value) => (value ? value.toFixed(2) : "None")} /></Field>
          <Field label="Ring"><Segmented value={ring} onValueChange={setRing} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} /></Field>
        </div>
      </div>
    </Stand>
  );
}
