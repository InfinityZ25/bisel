import { Compare } from "@bisel/react";

import { GrainPicture, WindowPicture } from "../parts/pictures.js";

/** Drag the edge, or press anywhere and it goes there. A label leaves before the edge runs over it. */
export function Oiled() {
  return (
    <Compare
      label="Oak before and after oiling"
      before={<GrainPicture aria-label="Dry oak, pale and grey" className="brightness-120 contrast-75 saturate-[0.35]" />}
      after={<GrainPicture aria-label="The same oak, warm and dark with oil" />}
      beforeLabel="Dry"
      afterLabel="Oiled"
      defaultValue={42}
      className="aspect-3/2 w-full max-w-lg"
    />
  );
}

/** Without labels of its own it says before and after. The value goes with a form, under its name. */
export function Evening() {
  return (
    <Compare
      label="The window seat at noon and at dusk"
      name="light"
      before={<WindowPicture aria-label="The window seat at noon" />}
      after={
        <div className="relative isolate">
          <WindowPicture aria-label="The window seat at dusk" className="size-full" />
          <span className="absolute inset-0 bg-[oklch(0.62_0.08_280)] mix-blend-multiply" />
        </div>
      }
      defaultValue={64}
      className="aspect-4/3 w-full max-w-sm"
    />
  );
}
