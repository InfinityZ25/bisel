import { hum, prefersReducedMotion, shakeScreen, sound, thump, type Hum } from "@bisel/react";
import { useEffect, useRef } from "react";

import css from "./evening.css?inline";
import { Machine } from "./machine.js";
import type { Sizes } from "./shelf.js";

const NAME = [..."consola"];
/** Seven letters, seven notes: up, and home again. */
const notes = [-5, -1, 2, 4, 7, 9, 14];

/**
 * The first evening. A light goes along and what it passes turns out to have
 * been there all the time: a name cut into the wall. Then the machine comes up
 * under it, and the name goes to where it belongs. Any key skips it.
 */
export function Start({ sizes, room, onDone }: { sizes: Sizes; room: number; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const element = root.current!;
    if (prefersReducedMotion()) return done.current();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let voice: Hum | null = hum("charge");
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      voice?.stop();
      voice = null;
      done.current();
    };
    NAME.forEach((_, index) => {
      const at = 330 + index * 130;
      timers.push(setTimeout(() => {
        sound("count", { volume: 0.5, pitch: notes[index] });
        voice?.set((index + 1) / NAME.length);
      }, at));
    });
    timers.push(setTimeout(() => {
      voice?.stop();
      voice = null;
      sound("whoosh", { volume: 0.4, pitch: -4 });
    }, 1450));
    timers.push(setTimeout(() => {
      sound("thud", { volume: 0.9, pitch: -3 });
      shakeScreen({ strength: 0.22, angle: 90, duration: 260 });
      thump(element.querySelector(".con-machine"), { strength: 0.3 });
    }, 1930));
    timers.push(setTimeout(end, 2850));
    const skip = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.metaKey || event.ctrlKey || event.altKey || event.key === "Tab" || event.key === "Shift")) return;
      event.preventDefault();
      end();
    };
    addEventListener("keydown", skip);
    element.addEventListener("pointerdown", skip);
    return () => {
      over = true;
      timers.forEach(clearTimeout);
      voice?.stop();
      removeEventListener("keydown", skip);
      element.removeEventListener("pointerdown", skip);
    };
  }, []);
  return (
    <div ref={root} className="con-start">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <h1 aria-label="Consola">
        <span aria-hidden className="con-beam" />
        {NAME.map((letter, index) => <span key={index} aria-hidden data-letter={letter} style={{ "--at": index } as React.CSSProperties}>{letter}</span>)}
      </h1>
      <div className="con-lower con-rising"><Machine sizes={sizes} room={room} shell="plain" gleam={undefined} light={<i className="con-running" />} /></div>
      <button type="button" className="con-skip">Skip</button>
    </div>
  );
}
