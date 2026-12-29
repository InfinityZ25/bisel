import { Carousel } from "@bisel/react";

import { applications, small } from "../samples.js";
import { SampleCard } from "./sample-card.js";

export function SampleRow() {
  return (
    <Carousel label="Samples" width="min(90%, 40rem)" className="mt-6">
      {[...applications, ...small].map((sample) => <SampleCard key={sample.slug} level="h3" sample={sample} />)}
    </Carousel>
  );
}
