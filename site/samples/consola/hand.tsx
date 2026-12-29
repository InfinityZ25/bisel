import { Button } from "@bisel/react";
import { FlipHorizontal2, Play, Undo2 } from "lucide-react";
import { useEffect, useRef } from "react";

import { inkOf } from "./cart.js";
import { useConsole } from "./console.js";
import { Big, Hint } from "./front.js";
import type { Game } from "./games.js";
import { underHand } from "./held.js";
import type { Sizes } from "./shelf.js";

/** Beside the one in the hand: what it is, and what can be done with it. */
export function Hand({ game, sizes, turned, alone, onPlay, onTurn, onBack }: { game: Game; sizes: Sizes; turned: boolean; /** Nobody is holding it: the machine shows it by itself, and there's nothing to press until somebody comes. */ alone: boolean; onPlay: () => void; onTurn: () => void; onBack: () => void }) {
  const { light, by } = useConsole();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => alone ? undefined : light()?.put(root.current?.querySelector<HTMLElement>("[data-first]")), [light, alone]);
  const tall = sizes.kind === "tall";
  return (
    <div ref={root} role="dialog" aria-label={`${game.name}, in your hand`} data-own className="con-hand con-own" style={inkOf(game)}>
      <div className="con-hand-text" style={tall ? { top: underHand(sizes) } : undefined}>
        <h2>{game.name}</h2>
        <p><b>{game.kind}.</b> <span>{game.about}</span></p>
        {!alone && <div className="con-hand-keys" data-keep>
          {!tall && <Big data-first icon={<Play aria-hidden className="fill-current" />} onClick={onPlay}>Play</Big>}
          <Button size="lg" data-first={tall || undefined} icon={<FlipHorizontal2 aria-hidden />} aria-pressed={turned} onClick={onTurn}>Turn it over</Button>
          <Button size="lg" icon={<Undo2 aria-hidden />} onClick={onBack}>Put it back</Button>
        </div>}
        {!tall && !alone && by === "pad" && <p className="con-hints"><Hint by={by} on={{ keys: "", pad: "X" }}>Straight in</Hint><Hint by={by} on={{ keys: "", pad: "Y" }}>Turn over</Hint><Hint by={by} on={{ keys: "", pad: "RS" }}>Look round it</Hint></p>}
      </div>
    </div>
  );
}
