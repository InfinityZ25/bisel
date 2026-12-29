import { cn, onSize } from "@bisel/react";
import { Backpack, Bot, Check, ChevronsUp, Footprints, Heart, Lock, Magnet, Swords } from "lucide-react";
import { useEffect, useRef } from "react";

import type { Game, Shown } from "./game.js";
import { shots } from "./overlay.js";

const icons = { jets: ChevronsUp, pack: Backpack, boots: Footprints, magnet: Magnet, blaster: Swords, shield: Heart, bot: Bot };

/** What there is to choose from, in a row over the window. The stick goes along it too, and so does a finger on the picture. */
export function Chooser({ game, choice: { of, at, chips } }: { game: Game; choice: NonNullable<Shown["choice"]> }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = row.current?.children[at] as HTMLElement | undefined;
    if (!chosen) return;
    if (row.current!.contains(document.activeElement)) chosen.focus({ preventScroll: true });
    // Only along the row: nothing else is to move for it. And there again when the screen's been turned.
    const centre = () => row.current!.scrollTo({ left: chosen.offsetLeft - (row.current!.clientWidth - chosen.offsetWidth) / 2 });
    return onSize([row.current!], () => centre);
  }, [at]);
  return (
    <div ref={row} role="radiogroup" aria-label={of === "chart" ? "Where to" : "What to make"} className="aboard-chooser">
      {chips.map(({ id, name, state, hue, part, arm }, index) => {
        const Icon = part ? icons[part] : arm && shots[arm];
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={index === at}
            aria-label={id === "unknown" ? "Nobody knows yet" : undefined}
            tabIndex={index === at ? 0 : -1}
            data-state={state}
            className={cn("focus-ring", "raised")}
            onClick={(event) => {
              // A key on the one that's chosen already means that one.
              if (event.detail || index !== at) return game.choose(index);
              game.press("chip", true);
              setTimeout(() => game.press("chip", false), 120);
            }}
          >
            {Icon ? <Icon aria-hidden /> : <i aria-hidden style={hue ? { background: hue } : undefined}>{hue ? null : "?"}</i>}
            {id !== "unknown" && <span>{name}</span>}
            {state === "far" && <Lock aria-hidden />}
            {arm && state === "here" && <Check aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
