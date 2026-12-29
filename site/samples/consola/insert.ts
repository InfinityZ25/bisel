/* From the moment somebody says "play" until it's played: into the slot, a breath, and it opens. All the way there it can be called off. */
import { sound } from "@bisel/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { find, prepare, url, useGo } from "../../router.js";
import type { Game } from "./games.js";
import { useCalm } from "./hooks.js";
import { tell, win } from "./memory.js";

const pageOf = ({ slug, own }: Game) => (own ? null : (find(url(`/samples/${slug}`)) ?? null));
/** The page behind it is fetched while it's being looked at. */
export const fetchPage = (game: Game) => {
  const page = pageOf(game);
  if (page) void prepare(page).catch(() => {});
  else if (game.own) void import("./play.js").catch(() => {});
};

export type Insertion = {
  /** On its way into the slot, or in it and about to open. */
  into: Game | null;
  /** What was on its label is growing over the screen. */
  opening: Game | null;
  /** Pushes it in. */
  insert: (game: Game) => void;
  /** It's in. */
  landed: (slug: string) => void;
  /** Opens what's in there already. */
  open: (game: Game) => void;
  /** Calls it off, whatever it was in the middle of. What was on its way in, or nothing. */
  cancel: () => Game | null;
  /** Whether there's anything to call off. */
  readonly busy: boolean;
};

export function useInsertion(onOpen: (game: Game) => void): Insertion {
  const go = useGo();
  const calm = useCalm();
  const [into, setInto] = useState<Game | null>(null);
  const [opening, setOpening] = useState<Game | null>(null);
  /** What's going on, at once: whoever is in a hurry is two keys on before the first of them has been drawn. */
  const now = useRef<{ game: Game; pushed: boolean; in: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const after = (milliseconds: number, then: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(then, milliseconds);
  };
  const leave = () => {
    const { game, pushed } = now.current!;
    // Only now has it been played, and is it where it'll be found.
    if (pushed) tell({ type: "insert", slug: game.slug, now: Date.now() });
    now.current = null;
    setInto(null);
    if (!game.own) return go(url(`/samples/${game.slug}`));
    setOpening(null);
    onOpen(game);
  };
  const open = (game: Game) => {
    const mine = (now.current ??= { game, pushed: false, in: true });
    if (game.own) return leave();
    // However long the page takes to come, until it's there it can still be called off.
    const ready = () => void (now.current === mine && leave());
    const wait = () => {
      const page = pageOf(game);
      if (page) prepare(page).then(ready, ready);
      else ready();
    };
    if (calm) return wait();
    setOpening(game);
    sound("open", { volume: 0.7 });
    sound("go", { volume: 0.4, delay: 0.08 });
    after(470, wait);
  };
  const landed = (slug: string) => {
    const { current } = now;
    if (current?.game.slug !== slug || current.in) return;
    current.in = true;
    win("clicks");
    // A breath, for the click to have been one.
    after(calm ? 0 : 240, () => open(current.game));
  };
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    const { current } = now;
    now.current = null;
    setInto(null);
    setOpening(null);
    return current?.pushed ? current.game : null;
  }, []);
  useEffect(() => () => void cancel(), [cancel]);
  return {
    into, opening, landed, open, cancel,
    insert: (game) => {
      now.current = { game, pushed: true, in: false };
      setInto(game);
      // It's in after so long, whatever became of the picture: it was asked for to be played, and not to be watched.
      after(2500, () => landed(game.slug));
    },
    get busy() {
      return now.current !== null;
    },
  };
}
