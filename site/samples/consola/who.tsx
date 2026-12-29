import { sound } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { inkOf } from "./cart.js";
import { useConsole } from "./console.js";
import css from "./evening.css?inline";
import { Face } from "./face.js";
import { Fade } from "./fade.js";
import { Hint } from "./front.js";
import { useBeforePaint, useSettled } from "./hooks.js";
import { Machine } from "./machine.js";
import { useSave } from "./memory.js";
import { players, type PlayerId } from "./people.js";
import type { Sizes } from "./shelf.js";
import { trophies } from "./things.js";

/** Who it is this time. Whoever the light is on has the room their way already: that's how you know it's yours. */
export function Who({ sizes, room, first, onTry, onChoose }: { sizes: Sizes; room: number; first: PlayerId | null; onTry: (id: PlayerId) => void; onChoose: (id: PlayerId) => void }) {
  const { light, by } = useConsole();
  const save = useSave();
  const root = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<PlayerId>(first ?? "vera");
  const [gone, setGone] = useState<PlayerId | null>(null);
  const settled = useSettled(on, 160);
  const [foot, setFoot] = useState({ x: room / 2, y: 0, width: 0 });
  // Under whoever it is there's a light in their own colour, on the machine as well: that's how it goes in all of this, and here is where they see it first.
  useBeforePaint(() => {
    const person = root.current!.querySelector<HTMLElement>("[data-on]")!;
    const [all, box] = [root.current!.getBoundingClientRect(), (person.offsetParent as HTMLElement).getBoundingClientRect()];
    setFoot({ x: box.x - all.x + person.offsetLeft + person.offsetWidth / 2, y: box.y - all.y + person.offsetTop + person.offsetHeight, width: person.offsetWidth });
  }, [on, room, sizes]);
  useEffect(() => onTry(settled), [settled, onTry]);
  useEffect(() => light()?.put(root.current?.querySelector<HTMLElement>("[data-first]")), [light]);
  const at = players.findIndex(({ id }) => id === on);
  const choose = (id: PlayerId) => {
    if (gone) return;
    setOn(id);
    onTry(id);
    setGone(id);
    sound("good", { volume: 0.5 });
    setTimeout(() => onChoose(id), 420);
  };
  const { name: chosen, theme } = players[at];
  return (
    <div ref={root} data-gone={gone ?? undefined} data-own className="con-who" style={{ ...inkOf({ look: theme }), "--gleam": `${foot.x - room / 2}px` } as React.CSSProperties}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="con-lower"><Machine sizes={sizes} room={room} shell={save.shell} low light={<Fade name={on} style={inkOf({ look: theme })} />}><p className="con-who-foot"><Hint by={by} on={{ keys: "Enter", pad: "A" }}>I’m {chosen}</Hint></p></Machine></div>
      <span aria-hidden className="con-who-light" style={{ transform: `translate(${foot.x}px, ${foot.y}px)`, "--wide": `${foot.width}px` } as React.CSSProperties}><Fade name={on} style={inkOf({ look: theme })} className="con-who-pool" /></span>
      <h1>Who’s playing?</h1>
      <ul data-keep>
        {players.map(({ id, name, about, face }, index) => {
          const won = Object.keys(save.players[id].won).length;
          return (
            <li key={id} style={{ "--at": index } as React.CSSProperties}>
              <button
                type="button"
                data-first={id === (first ?? "vera") || undefined}
                data-on={id === on || undefined}
                data-gone={gone === id || undefined}
                onFocus={() => { if (!gone && id !== on) { setOn(id); sound("tick", { volume: 0.5, pitch: index * 3 }); } }}
                onPointerEnter={(event) => event.pointerType === "mouse" && !gone && setOn(id)}
                onClick={() => choose(id)}
                className="con-person raised press-wide focus-ring"
              >
                <i aria-hidden className="con-person-shade" />
                <Face look={face} gaze={id === on ? 0 : Math.max(-1, Math.min(1, (at - index) * 0.7))} />
                <b>{name}</b>
                <span>{won ? `${won} of ${trophies.length} trophies` : about}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
