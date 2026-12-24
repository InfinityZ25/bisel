import { SearchInput } from "bisel";
import { useState } from "react";

import { fold } from "../../src/lib/names.js";
import { catalog } from "../catalog.js";
import { thumbs } from "../parts/thumbs/index.js";
import { Link } from "../router.js";

export function Components() {
  const [text, setText] = useState("");
  const wanted = fold(text.trim());
  const groups = catalog.map(({ group, entries }) => ({ group, entries: entries.filter((entry) => fold(`${entry.name} ${entry.exports.join(" ")} ${entry.about}`).includes(wanted)) })).filter((each) => each.entries.length);
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Components</h1>
          <p className="mt-1.5 max-w-xl text-title text-ink-2">Each page has examples to use, their code, the keys and the props.</p>
        </div>
        <SearchInput value={text} onValueChange={setText} placeholder="Filter by name or export" className="w-full sm:w-72" />
      </div>
      {groups.map(({ group, entries }) => (
        <section key={group} aria-labelledby={`group-${group}`} className="mt-10">
          <h2 id={`group-${group}`} className="text-title font-semibold text-ink">{group}</h2>
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-4">
            {entries.map((entry) => {
              const Thumb = thumbs[entry.slug];
              return (
                <li key={entry.slug} className="press-wide relative overflow-clip rounded-card lifted">
                  <div inert aria-hidden data-demo className="grid h-44 place-items-center overflow-hidden border-b border-line bg-canvas p-4 text-body select-none"><Thumb /></div>
                  <div className="px-4 pt-3 pb-4">
                    <Link href={`/components/${entry.slug}`} className="text-body font-semibold text-ink outline-none after:absolute after:inset-0 after:rounded-card after:outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-focus">{entry.name}</Link>
                    <p className="mt-0.5 text-small text-pretty text-ink-2">{entry.about}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {groups.length === 0 && <p className="mt-16 text-center text-body text-ink-2">Nothing called “{text}”.</p>}
    </div>
  );
}
