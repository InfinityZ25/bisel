import { cn } from "@bisel/react";

import { Link } from "../router.js";
import type { Sample } from "../samples.js";
import { SamplePicture } from "./sample-picture.js";

/** A sample as it opens, its name and what it is. All of it is the link. */
export function SampleCard({ sample, level: Heading = "h2", wide, className }: { sample: Sample; level?: "h2" | "h3"; /** Where there's room, the words go beside the picture. In a row by itself it's the picture that says how high. */ wide?: boolean | "alone"; className?: string }) {
  const alone = wide === "alone";
  return (
    <div className={cn("edge press-wide h-full overflow-clip rounded-card lifted", wide && "lg:flex", "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus", className)}>
      <SamplePicture sample={sample} className={wide && cn("lg:shrink-0 lg:border-e lg:border-b-0", alone && "lg:w-2/3")} />
      <div className={cn("px-5 pt-4 pb-5", wide && "lg:min-w-0 lg:flex-1 lg:self-end", alone && "lg:px-7 lg:pb-7")}>
        <div className={cn("flex items-baseline justify-between gap-3", wide && "lg:flex-col lg:gap-0.5")}>
          <Heading><Link href={`/samples/${sample.slug}`} draggable={false} className={cn("text-title font-semibold text-ink outline-none after:absolute after:inset-0 after:z-1", alone && "lg:text-[1.75rem] lg:leading-tight lg:tracking-[-0.025em]")}>{sample.name}</Link></Heading>
          <span className="text-small text-ink-3">{sample.kind}</span>
        </div>
        <p className={cn("mt-1 text-body text-pretty text-ink-2", alone && "lg:mt-2 lg:text-title")}>{sample.about}</p>
      </div>
    </div>
  );
}
