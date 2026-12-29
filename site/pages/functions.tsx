import { Contents, TextLink } from "@bisel/react";
import parts from "virtual:functions";

import { Calls } from "../parts/call.js";
import { Said } from "../parts/code.js";
import { Title } from "../parts/prose.js";

export function Functions() {
  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_11rem]">
      <article className="min-w-0">
        <Title name="Functions">Everything there is to import that isn’t a component. Most are what the components are made with, for something of your own.</Title>
        {parts.map(({ id, title, about, calls }) => (
          <section key={id} aria-labelledby={id} className="mt-14">
            <h2 id={id} className="text-heading font-semibold text-ink">{title}</h2>
            <p className="mt-1 max-w-xl text-body text-ink-2"><Said>{about}</Said></p>
            <Calls calls={calls} />
          </section>
        ))}
      </article>
      <div className="hidden xl:block">
        <div className="sticky top-26">
          <div className="layered text-small">
            <Contents offset={64} items={parts.map(({ id, title }) => ({ id, label: title }))} />
            <p className="mt-5"><TextLink href="/components">The components</TextLink></p>
          </div>
        </div>
      </div>
    </div>
  );
}
