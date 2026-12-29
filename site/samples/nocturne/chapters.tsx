import { cn } from "@bisel/react";

import { clock, type FilmId } from "./films.js";
import { chapterAt, reels, type ReelId } from "./reels.js";
import { Still } from "./still.js";

/** A second in each chapter worth looking at: a little way in, once it has faded up. */
const into = (from: number, until: number) => from + (until - from) * 0.42;

/** Where to begin. The one you had got to says so. */
export function Chapters({ film, long, at, onGo, small, className }: { film: FilmId & ReelId; long: number; /** Where you are, in seconds, or 0. */ at: number; onGo: (from: number, frame: Element) => void; /** Only the pictures, as a strip. Their names are read out. */ small?: boolean; className?: string }) {
  const { chapters } = reels[film];
  const here = at ? chapterAt(chapters, at) : -1;
  return (
    <ol className={cn("noct-chapters", className)} data-small={small || undefined}>
      {chapters.map(({ from, name }, index) => (
        <li key={from}>
          <button type="button" aria-label={small ? `${name}, from ${clock(from)}` : undefined} title={small ? name : undefined} aria-current={index === here ? "true" : undefined} data-gone={index < here || undefined} onClick={(event) => onGo(from, event.currentTarget.firstElementChild!)} className="noct-chapter focus-ring">
            <span data-seat={film} data-second={into(from, chapters[index + 1]?.from ?? long)} className="noct-chapter-still"><Still film={film} at={into(from, chapters[index + 1]?.from ?? long)} /></span>
            {!small && <span className="mt-2 block truncate text-small font-medium text-ink">{name}</span>}
            {!small && <span className="block text-caption text-ink-3 tabular-nums">{index === here ? `You’re here, at ${clock(at)}` : clock(from)}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}
