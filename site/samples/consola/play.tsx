import { IconButton } from "bisel";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Hint } from "./front.js";
import type { Game } from "./games.js";
import { getSave, tell } from "./memory.js";
import { Overhang } from "./overhang.view.js";
import css from "./play.css?inline";
import { Wrap } from "./wrap.view.js";

/** One of the two that came with the machine, played on top of it. */
export default function Play({ game, itself, onLeave }: { game: Game; /** The machine is playing, with nobody there. */ itself: boolean; onLeave: () => void }) {
  useControls({ back: () => (onLeave(), true) });
  // It counts as played even when it didn't come off the shelf. When it did, that has just been counted.
  useEffect(() => {
    if (itself) return;
    const { who, players } = getSave();
    const now = Date.now();
    if (now - (players[who ?? "guest"].played[game.slug]?.last ?? 0) > 4000) tell({ type: "played", slug: game.slug, now });
  }, [game, itself]);
  return (
    <section aria-label={game.name} className="con-game">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {game.slug === "wrap" ? <Wrap onLeave={onLeave} /> : <Overhang itself={itself} onLeave={onLeave} />}
    </section>
  );
}

/** Over the game: how it's going, and the way out. */
export function Score({ children, onLeave }: { children: ReactNode; onLeave: () => void }) {
  const { by } = useConsole();
  return (
    <header className="con-score">
      <div className="min-w-0">{children}</div>
      <span className="flex items-center gap-3"><Hint by={by} on={{ keys: "Esc", pad: "B" }}>Leave</Hint><IconButton label="Leave the game" variant="secondary" size="lg" onClick={onLeave}><X aria-hidden /></IconButton></span>
    </header>
  );
}
