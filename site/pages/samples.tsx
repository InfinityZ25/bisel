import { Segmented, TextLink } from "bisel";

import { SampleCard } from "../parts/sample-card.js";
import { samples } from "../samples.js";
import { setDress, useSite } from "../theme.js";

export function Samples() {
  const { dress } = useSite();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Samples</h1>
      <p className="mt-1.5 max-w-xl text-title text-ink-2">Small finished sites, made only of Bisel. Same components, another accent and another shape.</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span id="wearing" className="text-body font-medium text-ink-2">Open them in</span>
        <Segmented aria-labelledby="wearing" value={dress} onValueChange={setDress} options={[{ value: "own", label: "Their own look" }, { value: "mine", label: "Your theme" }]} />
        {dress === "mine" && <TextLink href="/themes" className="text-body">Change it</TextLink>}
      </div>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {samples.map((sample, index) => {
          // Seven in three columns: the first and the last lie down, and every row is full.
          const wide = index === 0 || index === samples.length - 1;
          return <li key={sample.slug} className="sm:first:col-span-2 lg:last:col-span-2"><SampleCard sample={sample} wide={wide} /></li>;
        })}
      </ul>
    </div>
  );
}
