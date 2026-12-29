/* Five ways to look at the same people, one at a time. */
import { Segmented, cn } from "@bisel/react";
import { Suspense, lazy } from "react";

import { set, useStore, type Tab } from "../store.js";

const views = { word: lazy(() => import("./word.js")), illness: lazy(() => import("./illness.js")), timing: lazy(() => import("./timing.js")), places: lazy(() => import("./places.js")), supply: lazy(() => import("./supply.js")) };
const tabs: { value: Tab; label: string }[] = [{ value: "word", label: "Days" }, { value: "illness", label: "Illness" }, { value: "timing", label: "Timing" }, { value: "places", label: "Places" }, { value: "supply", label: "Supply" }];

export function Clues({ height, full = false, className }: { height?: number; full?: boolean; className?: string }) {
  const tab = useStore((state) => state.tab);
  const View = views[tab];
  // What a view has to say and to press goes beside the tabs where there's room, and the view itself over all of the width.
  return (
    <section aria-label={tabs.find(({ value }) => value === tab)!.label} data-clue={tab} className={cn("miasma-clues", className)}>
      <Segmented size="sm" full={full} label="Look at" value={tab} onValueChange={(next) => set({ tab: next })} options={tabs} />
      <Suspense fallback={<div className="miasma-view" style={{ height }} />}><View height={height ?? "fill"} /></Suspense>
    </section>
  );
}
