import { Carousel } from "bisel";

import { samples } from "../samples.js";
import { SampleCard } from "./sample-card.js";

export function SampleRow() {
  return (
    <Carousel label="Samples" width="min(88%, 34rem)" className="mt-6">
      {samples.map((sample) => <SampleCard key={sample.slug} level="h3" sample={sample} />)}
    </Carousel>
  );
}
