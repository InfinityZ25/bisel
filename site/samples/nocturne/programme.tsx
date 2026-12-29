import { Rearrange } from "@bisel/react";

import { clock, filmOf, type FilmId } from "./films.js";
import { resumeAt, type Profile } from "./model.js";

/** 21:04, whatever the country says about how to write it. */
export const oclock = (time: Date) => `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;

/** The evening, as the house would have it printed: what's on at what time, from now until bed. Changed about, it's printed again. */
export function Programme({ who, films, now }: { who: Profile; films: FilmId[]; now: Date }) {
  let from = now.getTime();
  const lines = films.map((id) => {
    const { title, long, director } = filmOf(id);
    const [at, begun] = [new Date(from), resumeAt(who, id)];
    from += (long - begun) * 1000;
    return { id, title, director, at, begun };
  });
  return (
    <aside aria-label="Tonight’s programme" className="noct-programme">
      <p className="noct-programme-house">Nocturne</p>
      <p className="noct-programme-for">For {who.name}, tonight only</p>
      <Rearrange as="ol" className="noct-programme-lines">
        {lines.map(({ id, title, director, at, begun }) => (
          <li key={id}>
            <time dateTime={oclock(at)}>{oclock(at)}</time>
            <span><strong>{title}</strong><span>{begun ? `from ${clock(begun)}, where it was left` : director}</span></span>
          </li>
        ))}
        <li key="bed"><time dateTime={oclock(new Date(from))}>{oclock(new Date(from))}</time><span><strong>Bed</strong><span>All seats</span></span></li>
      </Rearrange>
      <p className="noct-programme-foot">Latecomers will be told what happened</p>
    </aside>
  );
}
