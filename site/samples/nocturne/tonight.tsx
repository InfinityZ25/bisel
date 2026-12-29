import { CoverFlow } from "@bisel/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { filmOf, films, type FilmId } from "./films.js";
import { Hero } from "./hero.js";
import { useWatcher } from "./house.js";
import { featured, shelves, whereabouts, type Profile } from "./model.js";
import { Onward } from "./onward.js";
import { Poster } from "./poster.js";
import { Row } from "./row.js";

/** Hung by eye: a dark one next to a light one, and no two reds. */
const hung = ["cat", "snowed", "delayed", "tall", "water", "king", "surveyor", "lamp", "address", "floors", "insured", "reverse", "garden", "pistols", "birches", "keeper", "volcano", "nil", "umbrellas", "landing", "length", "menders", "spare", "east"] satisfies FilmId[];
const wall = hung.map((id) => films.find((film) => film.id === id)!);

/** As long as the shelf takes to be out of sight, in milliseconds. */
const DARK = 700;
/** What's in the window is only changed behind somebody's back: while another film is in front of all this, or because it's on in the corner by now. */
function useHung(who: Profile, out: FilmId | null, corner: FilmId | null) {
  const next = featured(who, corner).id;
  const [hangs, setHangs] = useState(next);
  useEffect(() => {
    if (hangs === next || (hangs !== corner && (!out || out === hangs))) return;
    const timer = setTimeout(() => setHangs(next), hangs === corner ? 0 : DARK);
    return () => clearTimeout(timer);
  }, [hangs, next, out, corner]);
  return filmOf(hangs);
}

export function Tonight({ out, corner, onOpen, onPlay }: { /** The film that's in front of all this. */ out: FilmId | null; /** And the one that's on in the corner. */ corner: FilmId | null; onOpen: (film: FilmId, poster: Element | null) => void; onPlay: (film: FilmId, poster: Element | null, at?: number) => void }) {
  const who = useWatcher();
  const film = useHung(who, out, corner);
  const rows = useMemo(() => shelves(who), [who]);
  // What's in the window, or in the corner, needn't be said again underneath.
  const on = rows.find(({ id }) => id === "on")?.films.filter(({ id }) => id !== film.id && id !== corner) ?? [];
  const [first, ...rest] = rows.filter(({ id }) => id !== "on");
  const shelf = useRef<HTMLDivElement>(null);
  return (
    <>
      <Hero key={film.id} film={film} onOpen={(from) => onOpen(film.id, from)} onPlay={(from) => onPlay(film.id, from)} />
      {on.length > 0 && <Onward films={on} onOpen={onOpen} onWatch={onPlay} />}
      <Row shelf={first} onOpen={onOpen} />
      <section aria-labelledby="noct-wall" ref={shelf}>
        <h2 id="noct-wall" className="mb-3 text-title font-semibold text-ink">The whole wall</h2>
        <CoverFlow
          label="Every film we have"
          items={wall}
          defaultValue={7}
          width="clamp(9rem, 21cqi, 14.5rem)"
          ratio="2 / 3"
          itemName={({ title }) => title}
          caption={(each) => `${each.director}, ${each.year} · ${whereabouts(who, each).replace(/^./, (first) => first.toLowerCase())}`}
          renderItem={({ id }) => <Poster film={id} className="size-full rounded-none" />}
          onOpen={({ id }) => onOpen(id, shelf.current!.querySelector(`[data-seat="${id}"]`))}
          className="noct-wall"
        />
      </section>
      {rest.map((each) => <Row key={each.id} shelf={each} onOpen={onOpen} />)}
    </>
  );
}
