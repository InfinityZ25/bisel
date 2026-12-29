import { Segmented, burst, prefersReducedMotion, ripple, sound, touch, type BurstKind } from "@bisel/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { Stand } from "./said.js";

const kinds: [BurstKind, string][] = [["sparks", "Sparks"], ["confetti", "Confetti"], ["coins", "Coins"], ["stars", "Stars"], ["embers", "Embers"], ["dust", "Dust"]];
const heard = { sparks: "sparkle", confetti: "pop", coins: "coin", stars: "sparkle", embers: "whoosh", dust: "drop" } as const;
/** How many scratches can be seen at once. */
const SCRATCHES = 40;

/** A plate of brushed steel. Drag something hard over it and it throws sparks, and keeps a line that was hot a moment ago. */
export function Steel() {
  const [kind, setKind] = useState<BurstKind>("sparks");
  const [last, setLast] = useState('burst({ x, y }, { kind: "sparks", angle: 200, spread: 40 })');
  const plate = useRef<HTMLDivElement>(null);
  const marks = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; gone: number; time: number } | null>(null);

  const scratch = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const box = plate.current!.getBoundingClientRect();
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", `M${from.x - box.x} ${from.y - box.y}L${to.x - box.x} ${to.y - box.y}`);
    marks.current!.append(line);
    if (marks.current!.childElementCount > SCRATCHES) marks.current!.firstElementChild!.remove();
    // White, yellow, red, and then only a line in the steel.
    line.animate({ stroke: ["oklch(0.99 0.05 95)", "oklch(0.86 0.17 80)", "oklch(0.6 0.2 35)", "oklch(0.55 0.02 60 / 0.5)", "oklch(0.55 0.02 60 / 0)"], strokeWidth: ["3.5px", "2.5px", "1.5px", "1px", "1px"], offset: [0, 0.06, 0.2, 0.3, 1] }, { duration: 4200 }).finished.then(() => line.remove(), () => {});
  };
  const throwAt = (at: { x: number; y: number }, count?: number) => {
    burst(at, { kind, count });
    sound(heard[kind], { from: (at.x / innerWidth) * 2 - 1, volume: 0.8 });
    touch("tap");
    setLast(`burst({ x: ${Math.round(at.x)}, y: ${Math.round(at.y)} }, { kind: "${kind}" })`);
  };
  const move = (event: PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    const [across, down] = [event.clientX - from.x, event.clientY - from.y];
    const far = Math.hypot(across, down);
    if (far < 7) return;
    const now = performance.now();
    const fast = Math.min(1, far / Math.max(8, now - from.time) / 2.2);
    if (kind === "sparks") {
      if (!prefersReducedMotion()) scratch(from, { x: event.clientX, y: event.clientY });
      // Off the wheel they fly the way it turns: back from where it's going, and up a little.
      const angle = (Math.atan2(down, across) * 180) / Math.PI;
      burst({ x: event.clientX, y: event.clientY }, { count: 3 + fast * 9, power: 0.25 + fast * 0.6, angle: angle + 180 + (Math.random() * 30 - 15), spread: 46 });
      setLast(`burst({ x, y }, { kind: "sparks", angle: ${Math.round((angle + 540) % 360)}, spread: 46 })`);
    } else if (from.gone > 46) burst({ x: event.clientX, y: event.clientY }, { kind, count: 3, power: 0.3, ...(kind === "confetti" && { angle: -90, spread: 80 }) });
    const gone = from.gone + far;
    if (gone > 30) {
      sound("tick", { kit: "metal", pitch: 3 + fast * 8 + Math.random() * 3, volume: 0.35 + fast * 0.5, from: (event.clientX / innerWidth) * 2 - 1 });
      touch("tick");
    }
    drag.current = { x: event.clientX, y: event.clientY, gone: gone > 46 ? 0 : gone, time: now };
  };
  return (
    <Stand code={last} flush>
      <div data-sound="none">
        <div
          ref={plate}
          role="button"
          tabIndex={0}
          aria-label={`A steel plate. Press it for ${kind}`}
          onPointerDown={(event) => {
            if (event.button) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, gone: 0, time: performance.now() };
            throwAt({ x: event.clientX, y: event.clientY }, kind === "sparks" ? 18 : undefined);
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            const box = event.currentTarget.getBoundingClientRect();
            throwAt({ x: box.x + box.width * (0.3 + Math.random() * 0.4), y: box.y + box.height * (0.35 + Math.random() * 0.3) });
          }}
          className="focus-ring-inset relative h-56 cursor-crosshair touch-pan-y overflow-hidden select-none sm:h-72"
          style={{ background: "repeating-linear-gradient(light-dark(rgb(0 0 0 / 0.035), rgb(255 255 255 / 0.02)) 0 1px, transparent 1px 3px), repeating-linear-gradient(light-dark(rgb(255 255 255 / 0.4), rgb(0 0 0 / 0.16)) 0 1px, transparent 1px 7px), repeating-linear-gradient(light-dark(rgb(0 0 0 / 0.03), rgb(255 255 255 / 0.018)) 0 2px, transparent 2px 11px), linear-gradient(100deg, transparent 22%, light-dark(rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.09)) 42%, transparent 58%), linear-gradient(var(--bisel-metal), var(--bisel-metal-low))" }}
        >
          {[["start-4 top-4", 20], ["end-4 top-4", 75], ["start-4 bottom-4", 130], ["end-4 bottom-4", 48]].map(([place, turn]) => (
            <span key={place} aria-hidden className={`absolute size-4 rounded-full ${place}`} style={{ rotate: `${turn}deg`, background: "linear-gradient(90deg, transparent 43%, rgb(0 0 0 / 0.45) 43% 57%, transparent 57%), radial-gradient(circle at 35% 30%, var(--bisel-metal-high), var(--bisel-metal-low))", boxShadow: "0 0 0 1px var(--bisel-metal-ring), 0 1px 2px rgb(0 0 0 / 0.35)" }} />
          ))}
          <svg ref={marks} aria-hidden className="pointer-events-none absolute inset-0 size-full" fill="none" strokeLinecap="round" />
        </div>
        <div className="overflow-x-auto border-t border-line px-5 py-4 sm:px-7">
          <Segmented label="What flies" value={kind} onValueChange={setKind} options={kinds.map(([value, label]) => ({ value, label }))} />
        </div>
      </div>
    </Stand>
  );
}

const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
/** A scale that can't sound wrong, whatever is typed. */
const scale = [0, 2, 4, 7, 9];

/** A keyboard. The ring that leaves a key lights the edge of every other one as it goes by. */
export function Keys() {
  const board = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState("g");
  const strike = (letter: string) => {
    const key = board.current!.querySelector<HTMLElement>(`[data-key=${letter}]`)!;
    const at = rows.findIndex((row) => row.includes(letter));
    const note = rows[at].indexOf(letter) + (2 - at) * 3;
    ripple(key, { tone: ["accent", "highlight", "third"][at], reach: 620, strength: 0.9 });
    sound("tap", { from: key, pitch: scale[note % 5] + 12 * Math.floor(note / 5) - 9, kit: "glass" });
    touch("tick");
    setLast(letter);
  };
  const typed = (event: KeyboardEvent) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !/^[a-z]$/i.test(event.key)) return;
    event.preventDefault();
    const letter = event.key.toLowerCase();
    board.current!.querySelector<HTMLElement>(`[data-key=${letter}]`)!.focus();
    strike(letter);
  };
  return (
    <Stand code={`ripple(key, { tone: "${["accent", "highlight", "third"][rows.findIndex((row) => row.includes(last))]}", reach: 620, strength: 0.9 })`}>
      <div ref={board} data-sound="none" role="group" aria-label="A keyboard. Type on yours, or press these" onKeyDown={typed} className="mx-auto grid max-w-2xl grid-cols-20 gap-1 sm:gap-2">
        {rows.map((row, at) => [...row].map((letter, index) => (
          <button key={letter} type="button" data-key={letter} tabIndex={letter === last ? 0 : -1} onPointerDown={(event) => !event.button && strike(letter)} onClick={(event) => !event.detail && strike(letter)} className="press focus-ring raised col-span-2 grid aspect-4/5 min-w-0 cursor-pointer touch-manipulation place-items-center rounded-item text-body font-medium text-ink-2 uppercase select-none sm:aspect-square sm:text-title" style={index ? undefined : { gridColumnStart: [1, 2, 4][at] }}>{letter}</button>
        )))}
      </div>
    </Stand>
  );
}
