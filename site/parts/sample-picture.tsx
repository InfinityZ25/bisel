import { cn, themeStyle } from "@bisel/react";

import type { CSSProperties } from "react";

import type { Sample } from "../samples.js";

const pictures = import.meta.glob<string>("../samples/*/picture-*.webp", { eager: true, query: "?url", import: "default" });

/** A sample as it opens, in the mode the page is in. Made by scripts/screenshots.mjs. */
export function SamplePicture({ sample, className }: { sample: Sample; className?: string | false }) {
  const at = (mode: string) => pictures[`../samples/${sample.slug}/picture-${mode}.webp`];
  return (
    <div data-travels style={{ ...themeStyle(sample.look), "--travels": `sample-${sample.slug}` } as CSSProperties} className={cn("bisel-theme relative aspect-[16/10] overflow-hidden border-b border-line bg-canvas", className)}>
      {at("light") && <img src={at("light")} alt="" loading="lazy" decoding="async" width={1280} height={800} className="only-light absolute inset-0 size-full object-cover object-top" />}
      {at("dark") && <img src={at("dark")} alt="" loading="lazy" decoding="async" width={1280} height={800} className="only-dark absolute inset-0 size-full object-cover object-top" />}
    </div>
  );
}
