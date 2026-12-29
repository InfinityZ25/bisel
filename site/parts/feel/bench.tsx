import { Button, SoundToggle, cn, getFeel, jolt, land, prefersReducedMotion, sound, touch, useFeel, type SoundKit } from "@bisel/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Said, chooseKit, kits, short, turnSoundOn, useKit } from "./said.js";

const metal = "linear-gradient(calc(180deg + var(--bisel-sun) * 45deg), var(--bisel-metal-high), var(--bisel-metal) 45%, var(--bisel-metal-low))";

/** How each comes back off the bench: how high for a blow, and how much is left the next time it lands. */
const springs: Record<SoundKit, [high: number, again: number, turn: number]> = { felt: [62, 0.5, 40], glass: [26, 0.34, -5], wood: [38, 0.3, 11], metal: [46, 0.46, 24], arcade: [18, 0.2, -3] };

/* One of each, standing on the same line. */
const things: Record<SoundKit, ReactNode> = {
  felt: (
    <>
      <defs><radialGradient id="felt-ball" cx="0.4" cy="0.28" r="0.8"><stop stopColor="oklch(0.9 0.15 118)" /><stop offset="0.6" stopColor="oklch(0.78 0.17 120)" /><stop offset="1" stopColor="oklch(0.52 0.12 125)" /></radialGradient></defs>
      <circle cx="32" cy="38" r="25" fill="url(#felt-ball)" />
      <circle cx="32" cy="38" r="25" fill="none" stroke="oklch(0.8 0.15 118)" strokeWidth="1.6" strokeDasharray="0.8 1.7" strokeLinecap="round" />
      <path d="M12 23c13 5 20 21 13 39M53 24c-12 3-19 16-13 37" fill="none" stroke="oklch(0.97 0.03 110)" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  glass: (
    <>
      <defs>
        <linearGradient id="glass-side" x2="1" y2="0"><stop stopColor="oklch(0.9 0.03 220 / 0.75)" /><stop offset="0.18" stopColor="oklch(0.95 0.02 220 / 0.16)" /><stop offset="0.8" stopColor="oklch(0.9 0.03 220 / 0.14)" /><stop offset="1" stopColor="oklch(0.86 0.04 220 / 0.6)" /></linearGradient>
        <linearGradient id="glass-water" x2="0" y2="1"><stop stopColor="oklch(0.78 0.09 225 / 0.75)" /><stop offset="1" stopColor="oklch(0.62 0.12 235 / 0.85)" /></linearGradient>
      </defs>
      <path d="M15.5 34h33l-2.2 25a4 4 0 0 1-4 3.5H21.7a4 4 0 0 1-4-3.5z" fill="url(#glass-water)" />
      <ellipse cx="32" cy="34" rx="16.5" ry="2.6" fill="oklch(0.88 0.06 220 / 0.9)" />
      <path d="M12.5 8h39l-4.4 51a5 5 0 0 1-5 4.5H21.9a5 5 0 0 1-5-4.5z" fill="url(#glass-side)" stroke="light-dark(oklch(0.62 0.04 230 / 0.7), oklch(0.85 0.03 220 / 0.55))" strokeWidth="1.2" />
      <ellipse cx="32" cy="8" rx="19.5" ry="3" fill="oklch(0.95 0.01 220 / 0.25)" stroke="light-dark(oklch(0.62 0.04 230 / 0.7), oklch(0.92 0.02 220 / 0.7))" strokeWidth="1.2" />
      <path d="M18.5 15l2.6 36" stroke="white" strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  wood: (
    <>
      <defs><linearGradient id="wood-face" x2="0.2" y2="1"><stop stopColor="oklch(0.79 0.08 70)" /><stop offset="1" stopColor="oklch(0.62 0.09 58)" /></linearGradient></defs>
      <path d="M8 21l7-8h42l-6 8z" fill="oklch(0.87 0.07 76)" />
      <path d="M51 21l6-8v41l-6 9z" fill="oklch(0.47 0.07 52)" />
      <rect x="8" y="21" width="43" height="42" rx="1.5" fill="url(#wood-face)" />
      <path d="M8 30c12-3 28 3 43-1M8 38c10-2 14 1 19 1s14-4 24-2M8 55c12 2 28-3 43 0M8 47c9-1 11-3 16-3s10 5 27 2M22 44c4-2 9-1 9 1s-6 2-9-1z" fill="none" stroke="oklch(0.5 0.08 52 / 0.6)" strokeWidth="1.1" />
    </>
  ),
  metal: (
    <>
      <defs><linearGradient id="nut-face" x1="0.1" x2="0.8" y2="1"><stop stopColor="oklch(0.95 0.005 240)" /><stop offset="0.45" stopColor="oklch(0.74 0.01 240)" /><stop offset="1" stopColor="oklch(0.5 0.012 245)" /></linearGradient></defs>
      <path d="M18 14h28l14 24.5-14 24.5H18L4 38.5z" fill="url(#nut-face)" stroke="oklch(0.42 0.01 245)" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="32" cy="38.5" r="19" fill="none" stroke="white" strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx="32" cy="38.5" r="12.5" fill="light-dark(oklch(0.36 0.01 245), oklch(0.16 0.005 245))" />
      <path d="M20.5 35a12 12 0 0 1 23 0M20 39a12.5 12.5 0 0 1 24 0M21 43.5a12.5 12.5 0 0 1 22 0" fill="none" stroke="oklch(0.7 0.01 240 / 0.55)" strokeWidth="1" />
    </>
  ),
  arcade: (
    <>
      <defs>
        <radialGradient id="arcade-dome" cx="0.38" cy="0.22" r="0.9"><stop stopColor="oklch(0.78 0.16 30)" /><stop offset="0.45" stopColor="oklch(0.62 0.21 27)" /><stop offset="1" stopColor="oklch(0.4 0.15 25)" /></radialGradient>
        <linearGradient id="arcade-body" x2="0" y2="1"><stop stopColor="oklch(0.42 0.01 250)" /><stop offset="1" stopColor="oklch(0.2 0.01 250)" /></linearGradient>
      </defs>
      <path d="M12 40c0-17 9-27 20-27s20 10 20 27z" fill="url(#arcade-dome)" />
      <path d="M19 30c2-7 6-11 11-12" fill="none" stroke="white" strokeOpacity="0.7" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M8 40h48a2 2 0 0 1 2 2v3H6v-3a2 2 0 0 1 2-2z" fill="oklch(0.56 0.01 250)" />
      <path d="M4 45h56l-2.5 16a2.5 2.5 0 0 1-2.5 2H9a2.5 2.5 0 0 1-2.5-2z" fill="url(#arcade-body)" />
    </>
  ),
};

/** How fast it falls, in pixels a second each second. */
const PULL = 4200;
const NOTCHES = 10;

/**
 * A drop hammer, and five things that stand beside it. How high it's lifted is
 * how hard it lands, and everything else follows from that one figure.
 */
export function Bench() {
  const kit = useKit();
  const [feel] = useFeel();
  const [said, setSaid] = useState("land(hammer, 0.62)");
  const speaker = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hammer = useRef<HTMLDivElement>(null);
  const anvil = useRef<HTMLDivElement>(null);
  const rope = useRef<HTMLSpanElement>(null);
  const objects = useRef<Partial<Record<SoundKit, HTMLButtonElement>>>({});
  /** How high it is, from 0 to 1, for whoever asks. What moves it is in `now`. */
  const [height, setHeight] = useState(0);
  const now = useRef({ at: 0, speed: 0, frame: 0, held: false, notch: 0 });
  const room = () => (stage.current ? Math.max(60, anvil.current!.offsetTop - hammer.current!.offsetHeight - 30) : 1);

  const draw = (at: number) => {
    now.current.at = at;
    hammer.current!.style.transform = `translateY(${-at * room()}px)`;
    rope.current!.style.transform = `scaleY(${1 - (at * room()) / (anvil.current!.offsetTop - hammer.current!.offsetHeight + 20)})`;
    // It climbs on a ratchet, a tooth at a time.
    const notch = Math.floor(at * NOTCHES + 0.001);
    if (notch > now.current.notch && !now.current.speed) {
      sound("detent", { kit: "metal", pitch: notch - 5, volume: 0.6, from: hammer.current });
      touch("tick");
    }
    now.current.notch = notch;
  };
  const impact = (hard: number) => {
    land(anvil.current, hard);
    setSaid(`land(hammer, ${short(hard)})`);
    const middle = anvil.current!.getBoundingClientRect();
    for (const name of kits) {
      const object = objects.current[name];
      if (!object || prefersReducedMotion() || !getFeel().shake) continue;
      const box = object.getBoundingClientRect();
      const away = Math.abs(box.x + box.width / 2 - middle.x - middle.width / 2);
      hop(object, name, hard * (1 - Math.min(0.45, away / 1400)), away * 0.28);
    }
  };
  const fall = () => {
    const state = now.current;
    cancelAnimationFrame(state.frame);
    if (state.at <= 0.01) return;
    if (prefersReducedMotion()) {
      const hard = state.at;
      draw(0);
      setHeight(0);
      return impact(Math.max(0.08, hard));
    }
    let last = performance.now();
    const step = (time: number) => {
      const seconds = Math.min(0.034, (time - last) / 1000);
      last = time;
      const space = room();
      state.speed += (PULL * seconds) / space;
      let at = state.at - state.speed * seconds;
      if (at <= 0) {
        const hard = Math.min(1, (state.speed ** 2 * space) / (2 * PULL));
        at = 0;
        if (hard > 0.06 || state.speed > 1) impact(Math.max(0.08, hard));
        // Iron on iron: it comes back a hand's width, and then it stays.
        state.speed = hard > 0.03 ? -state.speed * 0.2 : 0;
      }
      draw(at);
      if (at > 0 || state.speed < 0) state.frame = requestAnimationFrame(step);
      else {
        state.speed = 0;
        setHeight(0);
      }
    };
    state.frame = requestAnimationFrame(step);
  };
  const lift = (to: number) => {
    const state = now.current;
    cancelAnimationFrame(state.frame);
    state.speed = 0;
    draw(Math.min(1, Math.max(0, to)));
    setHeight(state.at);
  };
  useEffect(() => {
    const { current } = now;
    return () => cancelAnimationFrame(current.frame);
  }, []);
  const grab = useRef({ y: 0, at: 0, moved: false });

  return (
    <div data-sound="none" className="overflow-hidden rounded-well border border-line">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line bg-card px-5 py-3 sm:pe-4">
        <p className="min-w-60 flex-1 text-body text-pretty text-ink-2">Lift the hammer and let go. Then knock one of the five, and the whole page sounds as if it were made of it.</p>
        {/* A row of its own on a phone, and it stays when the large button has gone. */}
        <span className="flex shrink-0 items-center gap-2 max-sm:w-full">
          {!feel.sound && <Button variant="primary" onClick={() => { turnSoundOn(); speaker.current?.focus({ preventScroll: true }); }}>Turn the sound on</Button>}
          <SoundToggle ref={speaker} />
          {feel.sound > 0 && <span className="ms-1 text-small text-ink-3 sm:hidden">The sound is on</span>}
        </span>
      </div>
      <div ref={stage} className="relative isolate flex h-88 flex-col justify-end overflow-hidden sm:h-108" style={{ background: "radial-gradient(70% 95% at calc(50% + var(--bisel-sun) * 30%) -8%, light-dark(rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.075)), transparent), var(--bisel-well)", containerType: "inline-size" }}>
        <div className="relative z-1 grid grid-cols-[1fr_1fr_auto_1fr_1fr_1fr] items-end justify-items-center px-2 sm:px-6">
          {kits.map((name, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={kit === name}
              aria-label={`Made of ${name === "arcade" ? "a games arcade" : name}`}
              ref={(node) => { objects.current[name] = node ?? undefined; }}
              onClick={(event) => {
                chooseKit(name);
                setSaid(`setSoundKit("${name}")`);
                sound("drop", { from: event.currentTarget });
                jolt(event.currentTarget.firstElementChild, event.detail ? (event.clientX > event.currentTarget.getBoundingClientRect().x + event.currentTarget.offsetWidth / 2 ? 180 : 0) : -90, { strength: 0.8 });
              }}
              className="focus-ring relative w-[min(4.75rem,12.5cqi)] cursor-pointer touch-manipulation rounded-control"
              style={{ gridRow: 1, gridColumn: index < 2 ? index + 1 : index + 2 }}
            >
              <svg data-thing viewBox="0 0 64 64" aria-hidden className="relative z-1 block w-full overflow-visible [transform-origin:50%_100%]">{things[name]}</svg>
              <span data-shade aria-hidden className="absolute inset-x-[8%] -bottom-1 h-2 rounded-[50%] bg-black/45 blur-[3px] dark:bg-black/70" />
            </button>
          ))}
          <div className="relative" style={{ gridRow: 1, gridColumn: 3, width: "clamp(4.25rem, 22cqi, 10rem)" }}>
            {/* The frame it slides in, up to the ceiling, with a scale on one side. */}
            <div aria-hidden className="absolute inset-x-2 bottom-1 h-65 sm:h-85">
              {["start-0", "end-0"].map((side) => <span key={side} className={cn("absolute inset-y-0 w-2.5", side)} style={{ background: "linear-gradient(90deg, var(--bisel-metal-low), var(--bisel-metal-high) 38%, var(--bisel-metal) 60%, var(--bisel-metal-low))", boxShadow: "0 0 0 var(--bisel-edge-width) var(--bisel-metal-ring)" }} />)}
              <span ref={rope} className="absolute inset-y-0 start-1/2 -ms-px w-0.5 origin-top bg-line-strong" />
              <Scale height={height} />
            </div>
            <div
              ref={hammer}
              role="slider"
              tabIndex={0}
              aria-label="The hammer. Lift it, and press Enter to let go"
              aria-orientation="vertical"
              aria-valuenow={Math.round(height * 100)}
              aria-valuetext={`${Math.round(height * 100)}%`}
              onPointerDown={(event) => {
                if (event.button) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                cancelAnimationFrame(now.current.frame);
                now.current.speed = 0;
                now.current.held = true;
                grab.current = { y: event.clientY, at: now.current.at, moved: false };
              }}
              onPointerMove={(event) => {
                if (!now.current.held) return;
                const by = grab.current.y - event.clientY;
                if (Math.abs(by) > 4) grab.current.moved = true;
                lift(grab.current.at + by / room());
              }}
              onPointerUp={() => {
                now.current.held = false;
                // Only pressed: it's lifted for them, so it always does something.
                if (!grab.current.moved) lift(0.6);
                fall();
              }}
              onPointerCancel={() => {
                now.current.held = false;
                fall();
              }}
              onKeyDown={(event) => {
                const by = { ArrowUp: 0.1, ArrowDown: -0.1, PageUp: 0.3, PageDown: -0.3 }[event.key];
                if (by) lift(Math.round((now.current.at + by) * 10) / 10);
                else if (event.key === "End") lift(1);
                else if (event.key === "Home") lift(0);
                else if (event.key === "Enter" || event.key === " ") {
                  if (now.current.at < 0.05) lift(0.6);
                  fall();
                } else return;
                event.preventDefault();
              }}
              className="focus-ring relative z-2 flex h-20 cursor-grab touch-none flex-col items-center justify-center rounded-card select-none active:cursor-grabbing sm:h-27"
              style={{ background: metal, boxShadow: "inset 0 1px 0 var(--bisel-bevel-light), inset 0 -10px 14px -10px rgb(0 0 0 / 0.25), 0 0 0 var(--bisel-edge-width) var(--bisel-metal-ring), var(--bisel-metal-drop)" }}
            >
              <span aria-hidden className="h-6 w-3/5 rounded-full" style={{ background: "color-mix(in oklab, var(--bisel-metal-low), black 18%)", boxShadow: "inset 0 2px 4px rgb(0 0 0 / 0.4), 0 1px 0 light-dark(rgb(255 255 255 / 0.9), rgb(255 255 255 / 0.14))" }} />
              <span aria-hidden className="mt-2 text-small font-semibold text-ink-3 [text-shadow:0_1px_0_light-dark(rgb(255_255_255/0.9),rgb(0_0_0/0.6))]">20 kg</span>
            </div>
            <div ref={anvil} aria-hidden className="relative z-1 -mx-1.5 h-3.5 sm:-mx-3 rounded-t-tag" style={{ background: metal, boxShadow: "inset 0 1px 0 var(--bisel-bevel-light), 0 0 0 var(--bisel-edge-width) var(--bisel-metal-ring)" }} />
          </div>
        </div>
        {/* The bench. What it's made of is written on its edge, and lit. */}
        <div className="relative h-22 shrink-0" style={{ background: "linear-gradient(var(--bisel-metal-face), var(--bisel-metal) 88%, var(--bisel-metal-low))", boxShadow: "inset 0 1px 0 var(--bisel-bevel-light), inset 0 11px 0 light-dark(rgb(255 255 255 / 0.55), rgb(255 255 255 / 0.05)), inset 0 12px 0 var(--bisel-metal-ring), 0 -1px 0 var(--bisel-metal-ring)" }}>
          <div aria-hidden className="grid grid-cols-[1fr_1fr_auto_1fr_1fr_1fr] justify-items-center px-2 pt-6 sm:px-6">
            {kits.map((name, index) => (
              <span key={name} className="flex flex-col items-center gap-2 text-caption font-medium text-ink-2 sm:text-small" style={{ gridRow: 1, gridColumn: index < 2 ? index + 1 : index + 2 }}>
                <span className="size-2 rounded-full forced-color-adjust-none transition-[background-color,box-shadow] duration-200" style={kit === name ? { background: "var(--bisel-lamp-accent)", boxShadow: "0 0 0 1px var(--bisel-metal-ring), 0 0 8px 1px var(--bisel-lamp-accent)" } : { background: "var(--bisel-metal-low)", boxShadow: "0 0 0 1px var(--bisel-metal-ring), inset 0 1px 1px rgb(0 0 0 / 0.3)" }} />
                {name[0].toUpperCase() + name.slice(1)}
              </span>
            ))}
            <span style={{ gridRow: 1, gridColumn: 3, width: "clamp(4.25rem, 22cqi, 10rem)" }} />
          </div>
        </div>
      </div>
      <Said>{said}</Said>
    </div>
  );
}

/** The height, on the wall beside the frame. */
const Scale = ({ height }: { height: number }) => (
  <div aria-hidden className="absolute start-full top-7.5 bottom-30.5 ms-3 flex flex-col justify-between max-sm:hidden">
    {[1, 0.8, 0.6, 0.4, 0.2, 0].map((mark) => (
      <span key={mark} className="flex h-0 items-center gap-2 text-caption tabular-nums transition-colors duration-150" style={{ color: Math.abs(height - mark) <= 0.1 && height > 0.05 ? "var(--bisel-ink)" : "var(--bisel-ink-3)" }}>
        <span className="h-px w-3 bg-current opacity-60" />
        {mark}
      </span>
    ))}
  </div>
);

/** Thrown up by a blow, and down again, a little lower every time. It's heard where it lands, and as what it's made of. */
function hop(object: HTMLElement, name: SoundKit, hard: number, delay: number) {
  const [most, again, turns] = springs[name];
  const thing = object.querySelector<SVGElement>("[data-thing]")!;
  const shade = object.querySelector<HTMLElement>("[data-shade]")!;
  let high = most * hard ** 0.8;
  let at = delay;
  let side = Math.random() < 0.5 ? -1 : 1;
  thing.getAnimations().forEach((animation) => animation.cancel());
  const frames: Keyframe[] = [{ offset: 0, transform: "none", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" }];
  const times = [0];
  const shades: Keyframe[] = [{ offset: 0, scale: 1, opacity: 1, easing: "ease-out" }];
  const landings: [number, number][] = [];
  let time = 0;
  while (high > 1.5) {
    const half = Math.sqrt((2 * high) / 2600) * 1000;
    frames.push({ transform: `translateY(${-high}px) rotate(${side * turns * (high / most)}deg)`, easing: "cubic-bezier(0.6, 0, 0.8, 0.3)" }, { transform: "none", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" });
    shades.push({ scale: 1 - high / 90, opacity: 1 - high / 80, easing: "ease-in" }, { scale: 1, opacity: 1, easing: "ease-out" });
    times.push(time + half, time + half * 2);
    time += half * 2;
    landings.push([time, high / most]);
    high *= again;
    side = -side;
  }
  if (!time) return;
  const placed = (list: Keyframe[]) => list.map((frame, index) => ({ ...frame, offset: times[index] / time }));
  thing.animate(placed(frames), { duration: time, delay: at });
  shade.animate(placed(shades), { duration: time, delay: at });
  for (const [when, much] of landings) sound("tap", { kit: name, volume: 0.35 + much * 0.65, delay: (at = delay + when), from: object });
}
