import { Link } from "../router.js";
import { samples } from "../samples.js";
import { SamplePicture } from "../parts/sample-picture.js";

export function Samples() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Samples</h1>
      <p className="mt-1.5 max-w-xl text-title text-ink-2">Small finished sites, made only of Bisel. Same components, another accent and another shape.</p>
      <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(100%,24rem),1fr))] gap-6">
        {samples.map((sample) => (
          <li key={sample.slug} className="press-wide relative overflow-clip rounded-card lifted">
            <SamplePicture sample={sample} />
            <div className="px-5 pt-4 pb-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2><Link href={`/samples/${sample.slug}`} className="text-title font-semibold text-ink outline-none after:absolute after:inset-0 after:rounded-card after:outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-accent">{sample.name}</Link></h2>
                <span className="text-small text-ink-3">{sample.kind}</span>
              </div>
              <p className="mt-1 text-body text-pretty text-ink-2">{sample.about}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
