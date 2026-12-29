import { Button, Deck, EmptyState, Swap, sound, touch } from "@bisel/react";
import { Bookmark, CloudMoon, Popcorn, Shuffle } from "lucide-react";
import { useId, useRef, useState } from "react";

import { minutes, type FilmId } from "./films.js";
import { change, getHouse, useHouse } from "./house.js";
import { keep, pass, pile, type Profile } from "./model.js";
import { Poster } from "./poster.js";

/** For when nobody can decide: one at a time, and it's yes, no, or that one, now. */
export function Surprise({ who, onOpen }: { who: Profile; onOpen: (film: FilmId, poster: Element | null) => void }) {
  const house = useHouse();
  const root = useRef<HTMLDivElement>(null);
  const heading = useId();
  // Dealt once. What's kept or turned down stays in it, so that it can come back.
  const [films, setFilms] = useState(() => pile(house));
  const [at, setAt] = useState(0);
  const film = films[at];
  const again = () => {
    change((now) => ({ ...now, turn: now.turn + 1, profiles: now.profiles.map((each) => (each.id === who.id ? { ...each, passed: [] } : each)) }));
    setFilms(pile(getHouse()));
    setAt(0);
    sound("slide");
    touch("tap");
  };
  return (
    <section aria-labelledby={heading} className="noct-surprise">
      <span aria-hidden className="noct-off" style={{ backgroundColor: film && `oklch(0.7 ${film.chroma} ${film.hue})` }} />
      <div className="min-w-0">
        <h2 id={heading} className="noct-page-name">Surprise me</h2>
        <div className="noct-aloud" aria-live="polite">
          <Swap id={film?.id ?? "none"}>
            {film && (
              <div className="max-w-md">
                <p className="text-heading font-semibold text-balance text-ink">{film.line}</p>
                <p className="mt-2 text-body text-ink-2">{film.director}, {film.year} · {film.away ? `back ${film.away.back}` : minutes(film.long)}</p>
              </div>
            )}
          </Swap>
        </div>
      </div>
      <div ref={root} className="noct-pile">
        <Deck
          key={films.map(({ id }) => id).join()}
          label="Films you might like"
          items={films}
          itemName={({ title }) => title}
          ratio="2 / 3"
          value={at}
          onValueChange={setAt}
          renderItem={({ id }) => <Poster large film={id} className="size-full rounded-none" />}
          ways={{ left: { label: "Not tonight", icon: <CloudMoon aria-hidden />, tone: "neutral" }, up: { label: "That one", icon: <Popcorn aria-hidden />, tone: "accent" }, right: { label: "Keep it", icon: <Bookmark aria-hidden />, tone: "good" } }}
          onAim={(way) => way && touch("tick")}
          onThrow={({ id }, way) => {
            if (way === "left") change((now) => pass(now, id, true));
            else if (way === "right") change((now) => keep(now, id, true));
            else onOpen(id, root.current!.querySelector(`[data-seat="${id}"]`));
            sound(way === "left" ? "whoosh" : way === "right" ? "pop" : "open", { volume: 0.5 });
          }}
          onUndo={({ id }, way) => way !== "up" && change((now) => (way === "left" ? pass(now, id, false) : keep(now, id, false)))}
          empty={<EmptyState size="sm" icon={<Shuffle aria-hidden />} title="That was all of them" action={<Button onClick={again}>Shuffle and start again</Button>}>You turned down some very good films.</EmptyState>}
        />
      </div>
    </section>
  );
}
