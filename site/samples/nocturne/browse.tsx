import { Button, EmptyState, Rearrange, SearchInput, Select, ToggleButton } from "@bisel/react";
import { SearchX } from "lucide-react";
import { useDeferredValue, useId } from "react";

import type { FilmId } from "./films.js";
import { genres, moods, search, type Sieve } from "./model.js";
import { PosterButton } from "./poster.js";

export type Looking = { query: string; sieve: Sieve };

/** Every film there is, and fewer of them as you type. */
export function Browse({ looking: { query, sieve }, onLook, onOpen }: { looking: Looking; onLook: (next: Looking) => void; onOpen: (film: FilmId, poster: Element) => void }) {
  const words = useDeferredValue(query);
  const found = search(words, sieve);
  const heading = useId();
  const sift = (next: Sieve) => onLook({ query, sieve: { ...sieve, ...next } });
  const said = found.length === 24 ? "All twenty-four" : found.length === 1 ? "One film" : !found.length ? "Nothing" : `${found.length} films`;
  return (
    <section aria-labelledby={heading} className="grid gap-6 pt-6">
      <h2 id={heading} className="noct-page-name">Browse</h2>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2.5">
          <SearchInput aria-label="Look for a film" placeholder="A title, a name, a kind of evening" shortcut="/" size="lg" value={query} onValueChange={(next) => onLook({ query: next, sieve })} className="min-w-0 flex-1 basis-72" />
          <Select aria-label="Mood" size="lg" value={sieve.mood ?? ""} onChange={(event) => sift({ mood: (event.target.value || undefined) as Sieve["mood"] })} className="w-52 max-sm:w-full">
            <option value="">Any sort of evening</option>
            {moods.map((mood) => <option key={mood}>{mood}</option>)}
          </Select>
        </div>
        <div role="group" aria-label="Kinds" className="noct-chips">
          <ToggleButton size="sm" pressed={Boolean(sieve.here)} onPressedChange={(here) => sift({ here })}>In the building</ToggleButton>
          {genres.map((genre) => <ToggleButton key={genre} size="sm" pressed={sieve.genre === genre} onPressedChange={(on) => sift({ genre: on ? genre : undefined })}>{genre}</ToggleButton>)}
        </div>
      </div>
      <p role="status" className="-mb-2 text-small text-ink-3">{said}</p>
      {found.length ? (
        <Rearrange as="ul" className="noct-grid">
          {found.map(({ film, by }) => <li key={film.id}><PosterButton film={film.id} by={by} onOpen={onOpen} /></li>)}
        </Rearrange>
      ) : (
        <EmptyState icon={<SearchX aria-hidden />} title="We haven’t got that one" action={<Button onClick={() => onLook({ query: "", sieve: {} })}>Show me everything</Button>}>
          {query ? `Nothing here goes by “${query}”.` : "Nothing here is all of those at once."} Somebody could make it, but not by tonight.
        </EmptyState>
      )}
    </section>
  );
}
