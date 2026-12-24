import { cn } from "bisel";

import { Link } from "../router.js";
import type { Sample } from "../samples.js";
import { SamplePicture } from "./sample-picture.js";

/** A sample as it opens, its name and what it is. All of it is the link. */
export function SampleCard({ sample, level: Heading = "h2", wide, className }: { sample: Sample; level?: "h2" | "h3"; /** Where there's room, the words go beside the picture. */ wide?: boolean; className?: string }) {
  return (
    <div className={cn("edge press-wide h-full overflow-clip rounded-card lifted", wide && "lg:flex", "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent", className)}>
      <SamplePicture sample={sample} className={wide && "lg:shrink-0 lg:border-e lg:border-b-0"} />
      <div className={cn("px-5 pt-4 pb-5", wide && "lg:min-w-0 lg:flex-1 lg:self-end")}>
        <div className={cn("flex items-baseline justify-between gap-3", wide && "lg:flex-col lg:gap-0.5")}>
          <Heading><Link href={`/samples/${sample.slug}`} draggable={false} className="text-title font-semibold text-ink outline-none after:absolute after:inset-0 after:z-1">{sample.name}</Link></Heading>
          <span className="text-small text-ink-3">{sample.kind}</span>
        </div>
        <p className="mt-1 text-body text-pretty text-ink-2">{sample.about}</p>
      </div>
    </div>
  );
}
