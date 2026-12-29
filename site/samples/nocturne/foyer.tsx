import { Aura, Button, IconButton, Rating, SoundToggle, ToggleButton, burst, cn, shine, sound, toast, touch } from "@bisel/react";
import { ArrowLeft, Bell, BellRing, Bookmark, BookmarkCheck, Clapperboard, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { useProjector, useShowing } from "./booth.js";
import { Chapters } from "./chapters.js";
import { clock, type Film, type FilmId } from "./films.js";
import { change, useHouse } from "./house.js";
import { keep, rate, resumeAt, suits, watcher } from "./model.js";
import { hasReel } from "./reels.js";
import { Row } from "./row.js";
import { Screen } from "./screen.js";
import { useLightOf } from "./wearing.js";

/** How long you look at a poster before it starts by itself, in milliseconds. */
const PATIENCE = 2600;
const verdicts: Record<number, string> = { 0.5: "Left before the title", 1: "Asked for the money back", 1.5: "Watched the ceiling", 2: "It was warm in there", 2.5: "Neither here nor there", 3: "Didn’t look at the clock", 3.5: "Told somebody about it", 4: "Stayed for the credits", 4.5: "Rang somebody afterwards", 5: "Would marry it" };

/** A film's own page, with the lights going down. Leaving, it's still there for as long as the picture takes to get home. */
export function Foyer({ film, state, onClose, onWatch, onOpen }: { film: Film; state: "here" | "behind" | "leaving"; onClose: () => void; onWatch: (at?: number) => void; onOpen: (film: FilmId, poster: Element) => void }) {
  const projector = useProjector();
  const showing = useShowing();
  const house = useHouse();
  const who = watcher(house);
  const title = useRef<HTMLHeadingElement>(null);
  const [said, setSaid] = useState(false);
  const { id } = film;
  const at = resumeAt(who, id);
  const kept = who.list.includes(id);
  const waiting = state === "here" && showing.film === id && showing.ready && showing.mode === "poster";

  useEffect(() => title.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions), [id]);
  // It starts by itself, once. Stopped, it stays stopped.
  useEffect(() => {
    if (!waiting || said || !house.trailers || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      setSaid(true);
      projector.play("trailer");
    }, PATIENCE);
    return () => clearTimeout(timer);
  }, [waiting, said, house.trailers, projector]);

  const trailer = showing.mode === "trailer" && showing.playing;
  const toggleTrailer = () => {
    setSaid(true);
    if (trailer) projector.rest();
    else projector.play("trailer");
  };
  const toggleKept = (on: boolean) => {
    const undo = change((now) => keep(now, id, on));
    sound(on ? "on" : "off", { volume: 0.6 });
    touch("tap");
    if (!on) toast(film.away ? "Gave your seat away" : "Off your list", { action: { label: "Undo", onSelect: undo } });
    else if (film.away) toast("Your seat’s kept", { description: `We’ll have it back ${film.away.back}.` });
  };

  return (
    <article aria-labelledby="noct-title" data-appearance="dark" data-state={state} inert={state !== "here"} style={useLightOf(film)} className="noct-foyer bisel-theme text-ink">
      <div className="noct-foyer-page">
        <div className="noct-foyer-top">
          <IconButton label="Back to the shelf" variant="secondary" onClick={onClose}><ArrowLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
          <SoundToggle />
        </div>
        <div className="noct-foyer-main">
          <Aura live strength={state === "leaving" ? 0 : 0.85} spread={110} className="noct-foyer-picture">
            <Screen />
            <Button size="sm" className="noct-trailer frosted" icon={trailer ? <Square aria-hidden fill="currentColor" /> : <Clapperboard aria-hidden />} onClick={toggleTrailer} disabled={!showing.ready}>{trailer ? "Stop the trailer" : "Trailer"}</Button>
          </Aura>
          <div className="noct-foyer-say">
            <div className="min-w-0">
              <h1 id="noct-title" ref={title} tabIndex={-1} className="noct-title outline-none">{film.title}</h1>
              <p className="mt-3 text-body text-ink-2">{film.director}, {film.year} · {clock(film.long)} · {film.genres.join(", ").toLowerCase().replace(/^./, (first) => first.toUpperCase())}</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                {film.away ? (
                  <ToggleButton size="lg" pressed={kept} onPressedChange={toggleKept} icon={kept ? <BellRing aria-hidden /> : <Bell aria-hidden />}>{kept ? "Your seat’s kept" : "Keep me a seat"}</ToggleButton>
                ) : (
                  <>
                    <Button variant="primary" size="lg" icon={<Play aria-hidden fill="currentColor" />} onClick={() => onWatch()}>{at ? `Carry on from ${clock(at)}` : "Watch"}</Button>
                    {at > 0 && <Button size="lg" icon={<RotateCcw aria-hidden />} onClick={() => onWatch(0)}>From the start</Button>}
                    <ToggleButton size="lg" pressed={kept} onPressedChange={toggleKept} icon={kept ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}>{kept ? "On your list" : "Keep it"}</ToggleButton>
                  </>
                )}
              </div>
              {film.away && <p className="mt-4 text-body text-pretty text-ink-2">The print is {film.away.where}. It’s back {film.away.back}.</p>}
              <p className="mt-6 max-w-[60ch] text-title text-pretty text-ink">{film.about}</p>
            </div>
            <div className="grid content-start gap-8">
              <Credits film={film} />
              <Verdict film={film} stars={who.rated[id] ?? 0} />
            </div>
          </div>
        </div>
        {hasReel(id) && (
          <section aria-labelledby="noct-chapters">
            <h2 id="noct-chapters" className="mb-3 text-title font-semibold text-ink">Begin anywhere</h2>
            <Chapters film={id} long={film.long} at={at} onGo={(from) => onWatch(from)} />
          </section>
        )}
        <Row shelf={{ id: "suits", name: "Goes well with", films: suits(id) }} onOpen={onOpen} />
      </div>
    </article>
  );
}

/** As they roll: who, and what they did. */
function Credits({ film }: { film: Film }) {
  return (
    <dl className="noct-credits">
      <div><dt>Directed by</dt><dd>{film.director}</dd></div>
      {film.cast.map(([name, part]) => <div key={name}><dt>{part}</dt><dd>{name}</dd></div>)}
    </dl>
  );
}

function Verdict({ film, stars }: { film: Film; stars: number }) {
  const label = useId();
  const row = useRef<HTMLDivElement>(null);
  const change_ = (next: number) => {
    change((house) => rate(house, film.id, next));
    // Each half is a note higher than the one before.
    sound(next === 5 ? "sparkle" : "tick", { pitch: next === 5 ? 0 : next * 2.4 - 6, from: row.current });
    touch(next === 5 ? "good" : "tick");
    if (next === 5) {
      shine(row.current, { strength: 0.7 });
      burst(row.current, { kind: "stars", count: 18, power: 0.4 });
    }
  };
  return (
    <section aria-labelledby={label}>
      <h2 id={label} className="text-title font-semibold text-ink">How was it?</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Rating ref={row} label={`${film.title}, out of five`} size="lg" step={0.5} value={stars} onValueChange={change_} />
        <span role="status" className={cn("text-body", stars ? "text-ink" : "text-ink-3")}>{stars ? verdicts[stars] : "Nobody’s asking. But if they were"}</span>
      </div>
      <p className="mt-1.5 text-small text-ink-3">{film.liked.toFixed(1)} from {film.votes.toLocaleString("en-GB")} others, who are wrong or right</p>
    </section>
  );
}
