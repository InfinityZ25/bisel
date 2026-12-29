import { Fader, Field, Segmented, Slider, drawSound, hum, sound, touch, type Hum, type SoundKit, type SoundName } from "@bisel/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Said, Silent, Stand, chooseKit, kits, letItBeHeard, short, useKit } from "./said.js";

/** In the order of their weight, from what's touched all day to what happens once. */
const names: SoundName[] = ["tick", "detent", "tap", "press", "release", "on", "off", "open", "close", "slide", "pop", "drop", "count", "go", "whoosh", "notice", "good", "warn", "bad", "alarm", "coin", "sparkle", "level", "thud", "boom"];
const ACROSS = 5;
const RATE = 22050;
/** How long the widest picture is, in seconds. What's longer goes on past the edge. */
const LONGEST = 0.9;
const BARS = 44;

type Wave = { path: string; lasts: number };
const drawn = new Map<string, Wave>();
/** What it looks like: how far it swings, a bar at a time. As loud as an ear has it, or what dies away wouldn't show. */
function waveOf(name: SoundName, kit: SoundKit): Wave {
  const key = `${kit} ${name}`;
  let wave = drawn.get(key);
  if (!wave) {
    const samples = drawSound(name, kit, RATE);
    const lasts = samples.length / RATE;
    const each = Math.ceil((RATE * LONGEST) / BARS);
    let path = "";
    for (let bar = 0; bar < BARS && bar * each < samples.length; bar++) {
      let most = 0;
      for (let at = bar * each; at < Math.min(samples.length, (bar + 1) * each); at++) most = Math.max(most, Math.abs(samples[at]));
      const high = (most / 0.5) ** 0.55 * 11;
      if (high > 0.35) path += `M${bar * 2 + 1} ${(12 - high).toFixed(1)}v${(high * 2).toFixed(1)}`;
    }
    wave = { path, lasts };
    drawn.set(key, wave);
  }
  return wave;
}

function Pad({ name, wave, at, onPlay }: { name: SoundName; wave?: Wave; at: boolean; onPlay: (name: SoundName, pad: HTMLElement) => void }) {
  return (
    <button
      type="button"
      data-pad={name}
      tabIndex={at ? 0 : -1}
      onClick={(event) => {
        // A pointer has played it already, on the way down.
        if (!event.detail) onPlay(name, event.currentTarget);
      }}
      className="press focus-ring raised relative flex aspect-square min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-item p-1 text-start min-[22rem]:p-1.5 select-none sm:aspect-5/3 sm:rounded-card sm:p-3"
    >
      <span data-lamp aria-hidden className="absolute inset-0 opacity-0" style={{ background: "radial-gradient(90% 90% at 50% 100%, color-mix(in oklab, var(--bisel-lamp-accent) 42%, transparent), transparent)" }} />
      <span className="relative truncate text-micro font-medium tracking-tight text-ink-2 sm:text-small sm:tracking-normal">{name}</span>
      <svg aria-hidden viewBox={`0 0 ${BARS * 2} 24`} preserveAspectRatio="none" className="relative h-1/2 w-full overflow-hidden" fill="none" strokeWidth="1.1">
        <path d={wave?.path} stroke="var(--bisel-ink-3)" strokeOpacity="0.75" />
        <path data-played d={wave?.path} stroke="var(--bisel-lamp-accent)" strokeWidth="1.5" style={{ clipPath: "inset(0 100% 0 0)" }} />
      </svg>
    </button>
  );
}

/** Every sound there is, on a board to be played with the fingers. Slide over it and it runs. */
export function Pads() {
  const kit = useKit();
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(1);
  const [at, setAt] = useState<SoundName>("coin");
  const [waves, setWaves] = useState<Partial<Record<SoundName, Wave>>>({});
  const board = useRef<HTMLDivElement>(null);
  const over = useRef<string | null>(null);

  // Drawn a few at a time when there's nothing else to do: working out all twenty-five takes a tenth of a second.
  useEffect(() => {
    let [next, timer] = [0, 0];
    const some = () => {
      const until = performance.now() + 6;
      const found: Partial<Record<SoundName, Wave>> = {};
      while (next < names.length && performance.now() < until) found[names[next]] = waveOf(names[next++], kit);
      setWaves((before) => ({ ...before, ...found }));
      if (next < names.length) timer = window.setTimeout(some, 24);
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      some();
    }, { rootMargin: "300px" });
    seen.observe(board.current!);
    return () => {
      seen.disconnect();
      clearTimeout(timer);
    };
  }, [kit]);

  const play = (name: SoundName, pad: HTMLElement) => {
    setAt(name);
    letItBeHeard();
    sound(name, { from: pad, pitch, volume });
    touch("tap");
    const lasts = Math.max(160, waveOf(name, kit).lasts * 1000);
    pad.querySelector("[data-lamp]")!.animate({ opacity: [1, 0] }, { duration: Math.min(700, 220 + lasts * 0.6), easing: "ease-out" });
    pad.querySelector("[data-played]")!.animate({ clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"], opacity: [1, 1, 0.4] }, { duration: LONGEST * 1000, easing: "linear" });
  };
  const playAt = (event: { clientX: number; clientY: number }) => {
    const pad = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-pad]");
    const name = (board.current!.contains(pad ?? null) && pad?.dataset.pad) || null;
    if (name && name !== over.current) play(name as SoundName, pad!);
    over.current = name;
  };
  const move = (event: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ACROSS, ArrowUp: -ACROSS }[event.key];
    const next = by && names[names.indexOf(at) + by];
    if (!by) return;
    event.preventDefault();
    if (next) {
      setAt(next);
      board.current!.querySelector<HTMLElement>(`[data-pad=${next}]`)!.focus();
    }
  };
  const said = Object.entries({ pitch: pitch && short(pitch), volume: volume < 1 && short(volume) }).filter(([, value]) => value);
  return (
    <div data-sound="none" className="overflow-hidden rounded-well border border-line">
      <Silent />
      <div data-demo className="p-3 sm:p-5">
        <div
          ref={board}
          role="group"
          aria-label="Every sound"
          onKeyDown={move}
          onPointerDown={(event) => {
            if (event.button) return;
            over.current = null;
            playAt(event);
            // Else a finger's moves would all go to the pad it came down on, which is what elementFromPoint is for, and scrolling would never let go.
          }}
          onPointerMove={(event) => event.buttons & 1 && playAt(event)}
          onPointerUp={() => (over.current = null)}
          className="grid touch-pan-y grid-cols-5 gap-1.5 sm:gap-2.5"
        >
          {names.map((name) => <Pad key={name} name={name} wave={waves[name]} at={name === at} onPlay={play} />)}
        </div>
        <div className="mt-5 grid items-end gap-x-8 gap-y-5 px-2 pb-2 sm:grid-cols-[auto_1fr_1fr] sm:px-0 sm:pb-0">
          <Segmented label="Made of" size="sm" value={kit} onValueChange={(next) => { chooseKit(next); letItBeHeard(); sound(at, { pitch, volume, from: board.current }); }} options={kits.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
          <Field label="Pitch"><Slider min={-12} max={12} origin={0} value={pitch} onValueChange={setPitch} onValueCommit={(value) => sound(at, { pitch: value, volume })} format={(value) => `${value > 0 ? "+" : ""}${value}`} /></Field>
          <Field label="Volume"><Slider min={0} max={1} step={0.05} value={volume} onValueChange={setVolume} onValueCommit={(value) => sound(at, { pitch, volume: value })} format={(value) => `${Math.round(value * 100)}%`} /></Field>
        </div>
      </div>
      <Said>{`sound("${at}"${said.length ? `, { ${said.map(([name, value]) => `${name}: ${value}`).join(", ")} }` : ""})`}</Said>
    </div>
  );
}

const hums = [["engine", "Engine"], ["charge", "Charge"], ["wind", "Wind"], ["drone", "Drone"]] as const;

/** Four that go on for as long as they're held up. Let go and they come down by themselves. A key can't be held up, so from there one stays where it's put, until it's put back, left, or Escape. */
export function Hums() {
  const byHand = useRef(false);
  const [levels, setLevels] = useState([0, 0, 0, 0]);
  const [last, setLast] = useState<[string, number]>(["engine", 0.6]);
  const going = useRef<(Hum | undefined)[]>([]);
  const set = (index: number, value: number) => {
    if (!value) return stop(index);
    setLevels((before) => before.map((old, which) => (which === index ? value : old)));
    setLast([hums[index][0], value]);
    letItBeHeard();
    (going.current[index] ??= hum(hums[index][0])).set(value);
  };
  const stop = (index: number) => {
    going.current[index]?.stop();
    going.current[index] = undefined;
    setLevels((before) => before.map((old, which) => (which === index ? 0 : old)));
  };
  useEffect(() => {
    const { current } = going;
    return () => current.forEach((each) => each?.stop());
  }, []);
  return (
    <Stand heard code={`const held = hum("${last[0]}")\nheld.set(${short(last[1])})\nheld.stop()`}>
      <div data-sound="none" className="mx-auto grid max-w-xl grid-cols-4 gap-2">
        {hums.map(([kind, name], index) => (
          <div key={kind} onPointerDown={() => (byHand.current = true)} onKeyDown={(event) => { byHand.current = false; if (event.key === "Escape") stop(index); }} onBlur={() => stop(index)} className="flex flex-col items-center gap-3">
            <Fader aria-label={name} min={0} max={1} step={0.01} value={levels[index]} onValueChange={(value) => set(index, value)} onValueCommit={() => byHand.current && stop(index)} format={(value) => `${Math.round(value * 100)}%`} className="h-44" />
            <span className="text-small font-medium text-ink-2">{name}</span>
          </div>
        ))}
      </div>
    </Stand>
  );
}
