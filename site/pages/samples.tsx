import { Segmented, TextLink } from "@bisel/react";

import { SampleCard } from "../parts/sample-card.js";
import { applications, small } from "../samples.js";
import { setDress, useSite } from "../theme.js";

export function Samples() {
  const { dress } = useSite();
  return (
    <div className="mx-auto max-w-7xl page-x py-10 sm:py-12">
      <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Samples</h1>
      <p className="mt-1.5 max-w-xl text-title text-ink-2">Finished things, made only of Bisel. Same components, another light and another subject. They remember what you do in them.</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span id="wearing" className="text-body font-medium text-ink-2">Open them in</span>
        <Segmented aria-labelledby="wearing" value={dress} onValueChange={setDress} options={[{ value: "own", label: "Their own look" }, { value: "mine", label: "Your theme" }]} />
        {dress === "mine" && <TextLink href="/themes" className="text-body">Change it</TextLink>}
      </div>

      <section aria-labelledby="applications" className="mt-10">
        <h2 id="applications" className="text-heading font-semibold text-ink">Applications</h2>
        <p className="mt-1 max-w-xl text-body text-ink-2">Bisel turned up. Whole programs, with depth, light and movement, and sound when you ask for it.</p>
        <ul className="mt-5 grid gap-6 sm:grid-cols-2">
          {applications.map((sample, index) => {
            // An odd one opens the page, lying down, and every row after it is full.
            const wide = index === 0 && applications.length % 2 === 1;
            return <li key={sample.slug} className={wide ? "sm:col-span-2" : undefined}><SampleCard level="h3" sample={sample} wide={wide && "alone"} /></li>;
          })}
        </ul>
      </section>

      <section aria-labelledby="small" className="mt-16">
        <h2 id="small" className="text-heading font-semibold text-ink">Small sites</h2>
        <p className="mt-1 max-w-xl text-body text-ink-2">Bisel as it comes, for the work of a day.</p>
        <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {small.map((sample, index) => {
            // Seven in three columns: the first and the last lie down, and every row is full.
            const wide = index === 0 || index === small.length - 1;
            return <li key={sample.slug} className="sm:first:col-span-2 lg:last:col-span-2"><SampleCard level="h3" sample={sample} wide={wide} /></li>;
          })}
        </ul>
      </section>
    </div>
  );
}
