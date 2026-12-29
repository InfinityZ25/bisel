import { cn } from "@bisel/react";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";

import { filmOf, type FilmId } from "./films.js";
import { useWatcher } from "./house.js";
import { progress, whereabouts } from "./model.js";
import { order, printed } from "./print.js";

/** What each is printed on: what's there until it's dry, and what stands in for it in one word. */
const papers: Record<FilmId, string> = {
  delayed: "#123064", east: "#3a2836", keeper: "#f1e4c9", lamp: "#e09a38", water: "#0c2026", king: "#a31b2b", umbrellas: "#d6d1c1", reverse: "#f3b0c0",
  surveyor: "#f3ede0", landing: "#c2512a", tall: "#f0c23b", snowed: "#f5f4f0", garden: "#12302b", pistols: "#f36a2f", floors: "#efe6cf", menders: "#c95c3c",
  length: "#18a5ac", insured: "#2450a6", address: "#a9cfdb", birches: "#1a221f", nil: "#23803f", volcano: "#f2b3a4", spare: "#260e1f", cat: "#e23f28",
};

/** Its place on a shelf: the size it's given, two by three. What comes forward out of it goes back into it. */
export function Poster({ film, large, className, children }: { film: FilmId; /** Held in the hand, and not hung on a wall. */ large?: boolean; className?: string; children?: ReactNode }) {
  const url = useSyncExternalStore(useCallback((listener: () => void) => order(film, listener, large), [film, large]), () => printed(film, large), () => null);
  return (
    <span data-seat={film} className={cn("noct-poster", className)} style={{ backgroundColor: papers[film] }}>
      {url && <img src={url} alt="" width={480} height={720} draggable={false} decoding="async" />}
      {children}
    </span>
  );
}

type PosterButtonProps = { film: FilmId; onOpen: (film: FilmId, poster: Element) => void; /** What it was found by, said instead of where it is. */ by?: string; /** Only the picture. What there is to say is said beside it. */ bare?: boolean; className?: string };

/** A poster that can be pressed, and under it what there is to say: how much is left, that it's been seen, or when it's back. */
export function PosterButton({ film, onOpen, by, bare, className }: PosterButtonProps) {
  const who = useWatcher();
  const it = filmOf(film);
  const along = progress(who, film);
  const where = whereabouts(who, it);
  return (
    <button type="button" aria-label={[it.title, it.director, where].join(", ")} data-film={film} onClick={(event) => onOpen(film, event.currentTarget.querySelector(".noct-poster")!)} className={cn("noct-card", className)}>
      <Poster film={film} className="noct-lifts" />
      {!bare && (
        <span className="mt-2.5 flex min-w-0 items-center gap-2 text-start text-small text-ink-3">
          {along > 0 && along < 1 && <span aria-hidden className="noct-along"><span style={{ transform: `scaleX(${along})` }} /></span>}
          <span className="min-w-0 truncate">{by ? <>For <span className="font-medium text-ink">{by}</span></> : where}</span>
        </span>
      )}
    </button>
  );
}
