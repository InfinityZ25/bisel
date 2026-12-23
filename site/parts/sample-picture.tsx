import type { Sample } from "../samples.js";
import { lookStyle } from "./sample.js";

const pictures = import.meta.glob<string>("../samples/*/picture-*.webp", { eager: true, query: "?url", import: "default" });

/** A sample as it opens, in the mode the page is in. Made by scripts/screenshots.mjs. */
export function SamplePicture({ sample }: { sample: Sample }) {
  const at = (mode: string) => pictures[`../samples/${sample.slug}/picture-${mode}.webp`];
  return (
    <div style={{ ...lookStyle(sample.look), viewTransitionName: `sample-${sample.slug}` }} className="bisel-theme aspect-[16/10] overflow-hidden border-b border-line bg-canvas">
      {at("light") && <img src={at("light")} alt="" loading="lazy" decoding="async" width={1280} height={800} className="only-light size-full object-cover object-top" />}
      {at("dark") && <img src={at("dark")} alt="" loading="lazy" decoding="async" width={1280} height={800} className="only-dark size-full object-cover object-top" />}
    </div>
  );
}
