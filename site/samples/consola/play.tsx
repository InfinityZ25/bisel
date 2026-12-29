import { IconButton } from "@bisel/react";
import { X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, type ComponentType, type ReactNode } from "react";

import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Hint } from "./front.js";
import type { Game } from "./games.js";
import { getSave, tell } from "./memory.js";
import css from "./play.css?inline";
import type { Sizes } from "./shelf.js";

export type GameProps = { sizes: Sizes; /** How wide the room is. */ room: number; /** The machine is playing, with nobody there. */ itself: boolean; onLeave: () => void };
/** Each comes when it's opened, and not along with another. */
const views: Record<string, ComponentType<GameProps>> = {
  overhang: lazy(() => import("./overhang.view.js").then(({ Overhang }) => ({ default: Overhang }))),
  wrap: lazy(() => import("./wrap.view.js").then(({ Wrap }) => ({ default: Wrap }))),
  hairpin: lazy(() => import("./hairpin/view.js").then(({ Hairpin }) => ({ default: Hairpin }))),
  plectrum: lazy(() => import("./plectrum.view.js").then(({ Plectrum }) => ({ default: Plectrum }))),
  ribbon: lazy(() => import("./ribbon/view.js").then(({ Ribbon }) => ({ default: Ribbon }))),
  spinet: lazy(() => import("./spinet.view.js").then(({ Spinet }) => ({ default: Spinet }))),
};

/** The way out of any of them. It's before the game, so that the game is asked first: Escape may only be meant for what's open in it. */
function Out({ onLeave }: { onLeave: () => void }) {
  useControls({ back: () => (onLeave(), true) });
  return null;
}

/** One of those that came with the machine, played on top of it. */
export default function Play({ game, ...own }: GameProps & { game: Game }) {
  const { itself, onLeave } = own;
  const View = views[game.slug];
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
      <Out onLeave={onLeave} />
      <Suspense><View {...own} /></Suspense>
    </section>
  );
}

/** Over the game: how it's going, and the way out, or whatever stands in its place while it's going. */
export function Score({ children, onLeave, word = "Leave", label = "Leave the game", icon = <X aria-hidden /> }: { children: ReactNode; onLeave: () => void; word?: string; label?: string; icon?: ReactNode }) {
  const { by } = useConsole();
  return (
    <header className="con-score">
      <div className="min-w-0">{children}</div>
      <span className="flex items-center gap-3"><Hint by={by} on={{ keys: "Esc", pad: "B" }}>{word}</Hint><IconButton label={label} variant="secondary" size="lg" onClick={onLeave}>{icon}</IconButton></span>
    </header>
  );
}

/** The light goes to it as it appears. */
export function Focused({ children }: { children: ReactNode }) {
  const { light } = useConsole();
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => light()?.put(root.current?.querySelector<HTMLElement>("[data-first]") ?? root.current?.querySelector("button")), [light]);
  return <span ref={root} className="contents">{children}</span>;
}
