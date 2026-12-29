import { Button, EmptyState, IconButton, Menu, MenuItem, SortableList, Ticker, sound, toast } from "@bisel/react";
import { Clapperboard, Ellipsis, ListVideo, Play, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { filmOf, minutes, type FilmId } from "./films.js";
import { change, useWatcher } from "./house.js";
import { evening, keep, programme, reorder, resumeAt, whereabouts } from "./model.js";
import { Poster } from "./poster.js";
import { oclock, Programme } from "./programme.js";

/** What time it is, to the minute, and nothing until somebody's looking. */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

type KeepingProps = {
  onOpen: (film: FilmId, poster: Element | null) => void;
  onWatch: (film: FilmId, poster: Element | null) => void;
  /** All of these, one after the other. */
  onEvening: (films: FilmId[], poster: Element | null) => void;
  onBrowse: () => void;
};

/** What you're keeping, in the order you mean to watch it, and when that would have you in bed. */
export function Keeping({ onOpen, onWatch, onEvening, onBrowse }: KeepingProps) {
  const who = useWatcher();
  const now = useNow();
  const heading = useId();
  const films = who.list.map(filmOf);
  const long = evening(who);
  const here = programme(who);
  const bed = now && new Date(now.getTime() + long * 1000);
  const loaned = films.length - here.length;
  const drop = (film: FilmId) => {
    const undo = change((house) => keep(house, film, false));
    sound("off", { volume: 0.5 });
    toast(`${filmOf(film).title} is off the list`, { action: { label: "Undo", onSelect: undo } });
  };
  /** The poster of one of them, for its picture to come out of. */
  const hanging = (film: FilmId) => document.querySelector(`.noct-kept [data-seat="${film}"]`);
  return (
    <section aria-labelledby={heading} className="grid gap-6 pt-6">
      <div>
        <h2 id={heading} className="noct-page-name">Your list</h2>
        {films.length > 0 && <p className="mt-2 text-body text-pretty text-ink-2 tabular-nums">{films.length === 1 ? "One film" : `${films.length} films`}{!here.length ? ", and nothing to watch: they’re all out on loan." : `${loaned ? `, ${loaned} of them out on loan. What’s here is` : ","} ${minutes(long)}.`}{bed && here.length > 0 && <> Start now and you’re in bed by <Ticker>{oclock(bed)}</Ticker>.</>}</p>}
        {here.length > 0 && <Button variant="primary" size="lg" icon={<Play aria-hidden fill="currentColor" />} onClick={() => onEvening(here, hanging(here[0]))} className="mt-4">{here.length > 1 ? "Start the evening" : "Watch it"}</Button>}
      </div>
      {films.length ? (
        <div className="noct-evening">
          <SortableList
            label="Your list"
            items={films}
            itemName={({ title }) => title}
            onReorder={(next) => change((house) => reorder(house, next.map(({ id }) => id)))}
            renderItem={(film) => {
              const left = resumeAt(who, film.id);
              const where = film.away ? `Your seat’s kept. Back ${film.away.back}` : whereabouts(who, film);
              const play = left ? `Carry on with ${film.title}` : `Watch ${film.title}`;
              const start = () => onWatch(film.id, hanging(film.id));
              return (
                <div className="flex min-w-0 flex-1 items-center gap-2 py-1 sm:gap-3">
                  <button type="button" aria-label={`${film.title}. ${where}`} onClick={(event) => onOpen(film.id, event.currentTarget.querySelector(".noct-poster"))} className="noct-kept focus-ring">
                    <Poster film={film.id} className="noct-lifts w-14 shrink-0 sm:w-16" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-title font-semibold text-balance text-ink">{film.title}</span>
                      <span className="mt-0.5 block text-small text-ink-3">{where}</span>
                    </span>
                  </button>
                  {!film.away && <Button size="sm" aria-label={play} icon={<Play aria-hidden fill="currentColor" />} onClick={start} className="max-sm:hidden">{left ? "Carry on" : "Watch"}</Button>}
                  {!film.away && <IconButton label={play} variant="secondary" onClick={start} className="rounded-full sm:hidden @max-[23rem]/noct:hidden"><Play aria-hidden fill="currentColor" /></IconButton>}
                  <IconButton label={`Take ${film.title} off the list`} onClick={() => drop(film.id)} className="max-sm:hidden"><X aria-hidden /></IconButton>
                  <Menu label={film.title} align="end" trigger={<IconButton label={`More about ${film.title}`} className="sm:hidden"><Ellipsis aria-hidden /></IconButton>}>
                    {!film.away && <MenuItem icon={<Play aria-hidden fill="currentColor" />} onSelect={() => onWatch(film.id, hanging(film.id))}>{left ? "Carry on" : "Watch"}</MenuItem>}
                    <MenuItem icon={<Clapperboard aria-hidden />} onSelect={() => onOpen(film.id, hanging(film.id))}>About it</MenuItem>
                    <MenuItem icon={<X aria-hidden />} onSelect={() => drop(film.id)}>Take it off the list</MenuItem>
                  </Menu>
                </div>
              );
            }}
          />
          {now && here.length > 0 && <Programme who={who} films={here} now={now} />}
        </div>
      ) : (
        <EmptyState icon={<ListVideo aria-hidden />} title="Nothing kept yet" action={<Button variant="primary" onClick={onBrowse}>Have a look round</Button>}>
          Keep a film and it waits here. Drag them into the order you mean to watch them in, and ignore it.
        </EmptyState>
      )}
    </section>
  );
}
