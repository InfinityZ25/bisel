import { Button, Field, Slider, getFeel, glowScreen, lampColor, shine, sound, useFeel, type LightTone, type ScreenGlowOptions } from "@bisel/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

import { Stand, short } from "./said.js";

const tones: LightTone[] = ["accent", "highlight", "third", "good", "warn", "bad"];
type From = NonNullable<ScreenGlowOptions["from"]>;
const sides: [from: From, name: string, place: string, light: string][] = [
  ["top", "Top", "inset-x-[22%] top-0 h-[28%]", "radial-gradient(60% 75% at 50% 0"],
  ["bottom", "Bottom", "inset-x-[22%] bottom-0 h-[28%]", "radial-gradient(60% 75% at 50% 100%"],
  ["start", "Start", "inset-y-0 start-0 w-[22%]", "radial-gradient(48% 85% at 0 50%"],
  ["end", "End", "inset-y-0 end-0 w-[22%]", "radial-gradient(48% 85% at 100% 50%"],
];
const inside: [from: From, name: string, light: string][] = [["edges", "All round", "radial-gradient(75% 85% at 50% 50%, transparent 45%"], ["middle", "The middle", "radial-gradient(45% 60% at 50% 50%"]];
/** Pressed longer than this, it's being held. */
const HELD = 260;

/** A small screen that stands for yours: press where the light should come from, and hold it there. */
export function Lights() {
  const [tone, setTone] = useState<LightTone>("warn");
  const [strength, setStrength] = useState(0.8);
  const [last, setLast] = useState('glowScreen({ from: "start", tone: "warn", strength: 0.8 })');
  const [near, setNear] = useState<From | null>(null);
  /** Where it came from the last time. The small screen keeps that much of it. */
  const [lit, setLit] = useState<From>("start");
  const name = useId();
  const held = useRef<{ from: From; off?: () => void; timer: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const options = (from: string) => `{ from: "${from}", tone: "${tone}", strength: ${short(strength)}`;
  const press = (from: From) => {
    letGo();
    setLit(from);
    sound("press", { from: from === "start" ? -1 : from === "end" ? 1 : 0 });
    const timer = window.setTimeout(() => {
      held.current!.off = glowScreen({ from, tone, strength, hold: true });
      setLast(`const off = glowScreen(${options(from)}, hold: true })\noff()`);
    }, HELD);
    held.current = { from, timer };
  };
  const letGo = () => {
    const was = held.current;
    if (!was) return;
    held.current = null;
    clearTimeout(was.timer);
    if (was.off) return was.off();
    glowScreen({ from: was.from, tone, strength, duration: 1400 });
    setLast(`glowScreen(${options(was.from)} })`);
  };
  useEffect(() => letGo, []);
  const keys = (from: From, event: KeyboardEvent) => {
    if ((event.key !== "Enter" && event.key !== " ") || event.repeat) return;
    event.preventDefault();
    press(from);
  };
  const hands = (from: From) => ({
    onPointerEnter: () => setNear(from), onPointerDown: (event: PointerEvent) => { setNear(from); if (!event.button) press(from); }, onPointerUp: letGo, onPointerLeave: letGo, onPointerCancel: letGo,
    onKeyDown: (event: KeyboardEvent) => keys(from, event), onKeyUp: letGo, onFocus: () => setNear(from), onBlur: letGo, onContextMenu: (event: MouseEvent) => event.preventDefault(),
  });
  return (
    <Stand code={last}>
      <div data-sound="none" className="grid items-center gap-x-10 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <div className="lifted relative mx-auto aspect-6/5 max-w-md overflow-hidden rounded-card sm:aspect-16/10">
            <div className="absolute inset-2.5 overflow-hidden rounded-item bg-well shadow-[inset_0_1px_3px_rgb(0_0_0/0.3),inset_0_0_0_1px_rgb(0_0_0/0.08)]" role="group" aria-label="Where the light comes from" onPointerLeave={() => setNear(null)}>
              {[...sides.map(([from, , , light]) => [from, light] as const), ...inside.map(([from, , light]) => [from, light] as const)].map(([from, light]) => (
                <span key={from} aria-hidden className="absolute inset-0 forced-color-adjust-none transition-opacity duration-200 rtl:-scale-x-100" style={{ background: `${light}, ${lampColor(tone)}${from === "edges" ? "" : ", transparent"})`, opacity: (near ?? lit) === from ? (near ? 0.35 : 0.2) + strength * 0.6 : 0 }} />
              ))}
              {sides.map(([from, name, place]) => <button key={from} type="button" {...hands(from)} className={`focus-ring-inset absolute grid cursor-pointer touch-manipulation place-items-center rounded-item text-small font-medium text-ink select-none [-webkit-touch-callout:none] ${place}`}>{name}</button>)}
              <div className="absolute inset-x-[22%] inset-y-[28%] flex flex-col items-center justify-center gap-2 sm:gap-3">
                {inside.map(([from, name]) => <Button key={from} size="sm" {...hands(from)} className="[-webkit-touch-callout:none]">{name}</Button>)}
              </div>
            </div>
          </div>
          <div aria-hidden className="mx-auto h-5 w-24" style={{ background: "linear-gradient(var(--bisel-metal-low), var(--bisel-metal))", clipPath: "polygon(14% 0, 86% 0, 100% 100%, 0 100%)" }} />
          <p className="mt-4 text-center text-small text-ink-3">Press, or press and hold</p>
        </div>
        <div className="grid gap-6">
          <Field label="Tone">
            <div role="radiogroup" aria-label="Tone" className="grid w-fit grid-cols-3 gap-2 min-[22rem]:grid-cols-6">
              {tones.map((each) => (
                <label key={each} className="press raised relative grid size-10 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus pointer-coarse:size-11">
                  {/* The browser says click for an arrow too, and again for the one that's on already. */}
                  <input type="radio" name={name} value={each} checked={each === tone} aria-label={each} onChange={() => setTone(each)} onClick={(event) => { shine(event.currentTarget.parentElement, { tone: each, strength: 0.8 }); setLast(`shine(lamp, { tone: "${each}" })`); }} className="absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0" />
                  <span className="size-4.5 rounded-full forced-color-adjust-none transition-[scale] duration-200" style={{ background: `radial-gradient(circle at 40% 30%, color-mix(in oklab, ${lampColor(each)}, white 55%), ${lampColor(each)} 62%)`, scale: each === tone ? "1.35" : "1", boxShadow: each === tone ? `0 0 10px ${lampColor(each)}` : "none" }} />
                </label>
              ))}
            </div>
          </Field>
          <Field label="Strength"><Slider min={0.1} max={1} step={0.05} value={strength} onValueChange={setStrength} format={(value) => value.toFixed(2)} /></Field>
          <div ref={card} className="lifted flex items-center justify-between gap-4 rounded-card p-4 ps-5">
            <div className="min-w-0"><p className="font-medium text-ink">Walnut table</p><p className="text-small text-ink-3">Six seats, oiled</p></div>
            <Button onClick={() => { shine(card.current, { tone, strength }); sound("good", { from: card.current }); setLast(`shine(card, { tone: "${tone}", strength: ${short(strength)} })`); }}>Save</Button>
          </div>
        </div>
      </div>
    </Stand>
  );
}

const SPAN = 3000;
/** Ten in every second, white and then red. The last few are left out, to see it die down. */
const asks = Array.from({ length: 23 }, (_, index) => index * 100);
const along = (time: number) => `${(time / SPAN) * 100}%`;
/** What came of it once, for whoever hasn't tried it yet. */
const BEFORE = "M0 58H2L4 26L6 13L8 9L9 9L11 31H18L21 44L22 47L24 48L30 56H39L52 58H122L124 26L126 13L128 9L129 9L131 31H138L141 44L142 47L144 48L150 56H159L172 58H300";

/** What an app might ask for, and what a screen does with it. */
export function Limiter() {
  const [feel] = useFeel();
  const [state, setState] = useState<"still" | "running" | "done">("still");
  const [points, setPoints] = useState(BEFORE);
  const [asked, setAsked] = useState(asks.length);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const run = () => {
    if (state === "running" || !getFeel().glow) return;
    setState("running");
    const began = performance.now();
    let next = 0;
    let line = "M0 58";
    const step = (now: number) => {
      const time = Math.max(0, now - began);
      while (next < asks.length && time > asks[next]) glowScreen({ tone: next++ % 2 ? "bad" : "white", strength: 1, duration: 220 });
      // All the light there is over the screen right now, one through the other.
      const lit = 1 - [...document.querySelectorAll("[data-above] > div")].reduce((dark, each) => dark * (1 - Number(getComputedStyle(each).opacity)), 1);
      line += `L${((Math.min(time, SPAN) / SPAN) * 300).toFixed(1)} ${(58 - lit * 50).toFixed(1)}`;
      setPoints(line);
      setAsked(next);
      if (time < SPAN) frame.current = requestAnimationFrame(step);
      else setState("done");
    };
    frame.current = requestAnimationFrame(step);
  };
  const well = "relative block w-full overflow-hidden rounded-item bg-well shadow-[inset_0_1px_3px_rgb(0_0_0/0.2)]";
  const seconds = [1, 2].map((each) => <span key={each} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: along(each * 1000) }} />);
  return (
    <Stand>
      <div data-sound="none" className="grid items-center gap-x-10 gap-y-6 sm:grid-cols-[auto_1fr]">
        <div>
          <Button onClick={run} disabled={!feel.glow} aria-disabled={state === "running" || undefined}>Try to make it flash</Button>
          <p className="mt-3 max-w-52 text-small text-pretty text-ink-3">Red and white, ten times a second, as hard as it goes.</p>
        </div>
        <figure aria-label="What was asked, and what the screen did" dir="ltr" className="min-w-0">
          <p className="mb-1.5 text-small text-ink-2">What it was asked for</p>
          <div aria-hidden className={`h-8 ${well}`}>
            {seconds}
            {asks.map((at, index) => <span key={at} className="absolute inset-y-2 ms-1.5 w-1.5 rounded-full forced-color-adjust-none transition-[opacity,box-shadow] duration-150" style={{ left: along(at), background: index % 2 ? lampColor("bad") : "white", opacity: index < asked ? 1 : 0.25, boxShadow: `0 0 0 var(--bisel-edge-width) rgb(0 0 0 / 0.25)${state === "running" && index === asked - 1 ? `, 0 0 10px ${index % 2 ? lampColor("bad") : "white"}` : ""}` }} />)}
          </div>
          <p className="mt-4 mb-1.5 text-small text-ink-2">What the screen did</p>
          <div aria-hidden className={`h-24 ${well}`}>
            {seconds}
            <svg viewBox="0 0 300 64" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={`${points}V64H0z`} style={{ fill: `color-mix(in oklab, ${lampColor("warn")} 22%, transparent)` }} />
              <path d={points} fill="none" style={{ stroke: lampColor("warn") }} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          </div>
          <div aria-hidden className="relative mt-1.5 h-4 text-caption text-ink-3 tabular-nums">
            {[0, 1, 2, 3].map((each) => <span key={each} className={`absolute whitespace-nowrap ${each === 3 ? "-translate-x-full" : each ? "-translate-x-1/2" : ""}`} style={{ left: along(each * 1000) }}>{each ? `${each} s` : "0"}</span>)}
          </div>
        </figure>
      </div>
    </Stand>
  );
}
