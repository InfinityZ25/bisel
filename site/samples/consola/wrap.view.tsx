import { cn, onSize, sound, touch } from "@bisel/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useConsole } from "./console.js";
import { onWay } from "./light.js";
import { tell, useSave, win } from "./memory.js";
import { Score } from "./play.js";
import { secondsLeft } from "./save.js";
import { left, noteOf, pop, roll, type Sheet } from "./wrap.js";

/** For a wait. It can be left at any moment, and nothing is lost. */
export function Wrap({ onLeave }: { onLeave: () => void }) {
  const { light } = useConsole();
  const save = useSave();
  const root = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [at, setAt] = useState(0);
  const latest = useRef({ sheet, at });
  useEffect(() => {
    latest.current = { sheet, at };
  });
  // As many as there's room for, each as large as a finger wants it.
  useEffect(() => onSize([root.current!], () => {
    const { clientWidth, clientHeight } = root.current!;
    const size = Math.max(46, Math.min(86, clientWidth / 7, clientHeight / 3));
    const across = Math.max(4, Math.min(16, Math.floor(clientWidth / size - 0.5)));
    // Every other row is half a bubble further on, so a row is that much wider than what's in it.
    const down = Math.max(3, Math.min(9, Math.floor(clientHeight / (clientWidth / (across + 0.5)))));
    return () => setSheet((now) => (now && now.across === across && now.down === down ? now : roll(across, down, now?.number)));
  }), []);
  const popAt = (index: number) => {
    const { sheet } = latest.current;
    if (!sheet || sheet.popped[index]) return;
    const next = pop(sheet, index);
    latest.current.sheet = next;
    setSheet(next);
    sound("pop", { volume: 0.7, pitch: noteOf(sheet, index) });
    touch("tap");
    light()?.rumble(0.1, 0.5, 26);
    if (left(next)) return;
    win("sheet");
    tell({ type: "sheet" });
    sound("good", { volume: 0.5, delay: 0.1 });
    setTimeout(() => {
      setSheet(roll(next.across, next.down, next.number + 1));
      setAt(0);
      sound("slide", { volume: 0.5 });
    }, 650);
  };
  // A finger goes along the sheet and takes every one it passes.
  const over = (event: React.PointerEvent) => {
    if (!event.buttons) return;
    // Everywhere it has been since the last picture, or a quick finger would leave some out. Set down, it has been nowhere yet.
    const passed = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of passed.length ? passed : [event]) {
      const bubble = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-bubble]");
      if (bubble) popAt(Number(bubble.dataset.bubble));
    }
  };
  useEffect(() => onWay(root.current!, (way) => {
    const { sheet, at } = latest.current;
    if (!sheet || !(document.activeElement as HTMLElement | null)?.dataset.bubble) return false;
    const { across, down } = sheet;
    const [x, y] = [at % across, Math.floor(at / across)];
    const [nextX, nextY] = way === "left" ? [x - 1, y] : way === "right" ? [x + 1, y] : [x, y + (way === "down" ? 1 : -1)];
    // Off the top there's the way out.
    if (nextY < 0) return false;
    if (nextX < 0 || nextX >= across || nextY >= down) return "edge";
    setAt(nextY * across + nextX);
    root.current!.querySelector<HTMLElement>(`[data-bubble="${nextY * across + nextX}"]`)?.focus({ preventScroll: true });
    sound("tick", { volume: 0.3 });
    return true;
  }), []);
  const ready = Boolean(sheet);
  useEffect(() => {
    if (ready) light()?.put(root.current!.querySelector<HTMLElement>("[data-bubble='0']"));
  }, [ready, light]);
  const number = sheet?.number;
  const job = save.jobs[0];
  const popped = useMemo(() => (sheet ? sheet.popped.length - left(sheet) : 0), [sheet]);
  const all = save.players[save.who ?? "guest"].sheets;
  return (
    <>
      <Score onLeave={onLeave}>
        <p className="con-of"><b className="text-ink tabular-nums">{popped}</b> of {sheet?.popped.length ?? 0} gone{all > 0 && `, and ${all} whole ${all === 1 ? "sheet" : "sheets"} before`}</p>
        <p className="con-of">{job ? `${job.name}: ${Math.ceil(secondsLeft(save, 1))} s to go` : "Nothing to wait for. Carry on."}</p>
      </Score>
      <div ref={root} role="group" aria-label="A sheet of bubbles" onPointerDown={over} onPointerMove={over} className="con-sheet-room">
        {sheet && (
          <div key={number} className="con-sheet" style={{ "--across": sheet.across } as React.CSSProperties}>
            {sheet.popped.map((gone, index) => {
              const row = Math.floor(index / sheet.across);
              return (
                <button
                  key={index}
                  type="button"
                  data-bubble={index}
                  data-sound="none"
                  tabIndex={index === at ? 0 : -1}
                  aria-label={`Row ${row + 1}, bubble ${(index % sheet.across) + 1}${gone ? ", flat" : ""}`}
                  onFocus={() => setAt(index)}
                  onKeyDown={(event) => {
                    if (event.key !== " " && event.key !== "Enter") return;
                    event.preventDefault();
                    popAt(index);
                  }}
                  onClick={(event) => event.detail === 0 && popAt(index)}
                  className={cn("con-bubble", row % 2 && "con-odd")}
                >
                  <i data-gone={gone || undefined} style={{ "--turn": `${(index * 47) % 180}deg` } as React.CSSProperties}><svg aria-hidden viewBox="0 0 40 40"><path d="M10 14q8 4 5 15M20 8q-2 9 9 12M26 26q-5-1-6 7" /></svg></i>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
