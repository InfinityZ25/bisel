import { IconButton } from "@bisel/react";
import { Play } from "lucide-react";
import { useId } from "react";

import { Chapters } from "./chapters.js";
import { clock, minutes, type Film, type FilmId } from "./films.js";
import { useWatcher } from "./house.js";
import { resumeAt } from "./model.js";
import { PosterButton } from "./poster.js";
import { chapterAt, hasReel, lastSaid, reels, type ReelId } from "./reels.js";
import { useLightOf } from "./wearing.js";

type Ways = { onOpen: (film: FilmId, poster: Element | null) => void; onWatch: (film: FilmId, poster: Element | null, at?: number) => void };

/** What you were in the middle of. */
export function Onward({ films, ...ways }: Ways & { films: Film[] }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading} className="mb-3 text-title font-semibold text-ink">Carry on</h2>
      <ul className="noct-onward">{films.map((film) => hasReel(film.id) && <Left key={film.id} film={film} reel={film.id} {...ways} />)}</ul>
    </section>
  );
}

/** One of them, in its own light: the poster, what was last heard, and the film laid out from end to end with you in it. */
function Left({ film, reel, onOpen, onWatch }: Ways & { film: Film; reel: ReelId }) {
  const who = useWatcher();
  const at = resumeAt(who, reel);
  const { chapters, cues } = reels[reel];
  const last = lastSaid(cues, at);
  return (
    <li style={useLightOf(film)} className="bisel-theme lifted rounded-card p-3.5">
      <PosterButton bare film={reel} onOpen={onOpen} className="noct-onward-poster" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-title font-semibold text-ink">{film.title}</h3>
            <p className="mt-0.5 text-small text-ink-3"><span className="inline-block">{chapters[chapterAt(chapters, at)].name}, at {clock(at)}.</span> <span className="inline-block">{minutes(film.long - at)} left</span></p>
          </div>
          <IconButton label={`Carry on with ${film.title}`} variant="primary" onClick={(event) => onWatch(reel, event.currentTarget.closest("li")!.querySelector(".noct-poster"))}><Play aria-hidden fill="currentColor" /></IconButton>
        </div>
        {last && <p className="noct-previously"><span className="sr-only">Last heard: </span>“{last}”</p>}
        <Chapters film={reel} long={film.long} at={at} small onGo={(from, frame) => onWatch(reel, frame, from)} className="mt-auto" />
      </div>
    </li>
  );
}
