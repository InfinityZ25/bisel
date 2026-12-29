import { Button, EmptyState, SearchInput, TextLink, fold } from "@bisel/react";
import { useState } from "react";
import parts from "virtual:names";

import { Said } from "../parts/code.js";
import { Title } from "../parts/prose.js";

const listed = parts.map(({ group, names }) => ({ group, names: names.map((name) => ({ ...name, found: fold([name.theirs, name.how, ...name.ours.map((each) => each.name)].join(" ")) })) }));

export function Names() {
  const [text, setText] = useState("");
  const words = fold(text).split(/\s+/).filter(Boolean);
  const left = listed.map(({ group, names }) => ({ group, names: names.filter(({ found }) => words.every((word) => found.includes(word))) })).filter(({ names }) => names.length);
  return (
    <article className="max-w-3xl">
      <Title name="Names">Everyone calls these things something else. Type what you’d call it, and find what it is here.</Title>
      <SearchInput size="lg" aria-label="What you’d call it" placeholder="Sheet, Alert, DropdownMenu…" value={text} onValueChange={setText} />
      <p role="status" className="sr-only">{words.length ? `${left.reduce((sum, { names }) => sum + names.length, 0)} found` : ""}</p>
      {left.map(({ group, names }) => (
        <section key={group} aria-labelledby={`names-${group}`} className="mt-10">
          <h2 id={`names-${group}`} className="text-title font-semibold text-ink">{group}</h2>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {names.map(({ theirs, ours, how }) => (
              <div key={theirs} className="grid gap-x-8 gap-y-0.5 py-3 text-body sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
                <dt className="min-w-0 text-ink-2 wrap-anywhere">{theirs}</dt>
                <dd className="min-w-0">
                  {ours.length > 0 && <p className="flex flex-wrap gap-x-3 font-medium">{ours.map(({ name, href }) => (href ? <TextLink key={name} href={href}>{name}</TextLink> : <span key={name} className="text-ink">{name}</span>))}</p>}
                  {how && <p className="text-small text-ink-2"><Said>{how}</Said></p>}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {!left.length && <EmptyState className="mt-10" title={`Nothing called “${text.trim()}”`} action={<Button onClick={() => setText("")}>Show them all</Button>}>It may not have been needed yet, or it’s a div with a class.</EmptyState>}
    </article>
  );
}
