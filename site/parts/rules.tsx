import { Card } from "@bisel/react";
import type { ReactNode } from "react";

import { Corners, Depths, Presses, Types } from "./figures.js";

/** Four rules of the style, each with what it looks like. */
export function Rules() {
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
      <Rule figure={<Depths />} title="Depth says what a thing does">Raised things are pressed. Flat, outlined things are typed in. Wells hold cards, and floating things leave when you’re done with them.</Rule>
      <Rule figure={<Corners />} title="Corners share a centre">An outer corner is the inner one plus the space between them, so the gap stays even all the way round.</Rule>
      <Rule figure={<Types />} title="Seven sizes of type">The whole library is set in these seven. Numbers that line up in columns keep one width.</Rule>
      <Rule figure={<Presses />} title="Motion answers, then gets out of the way">A press takes 150 milliseconds and leaving is quicker than arriving. From the keyboard nothing moves: it’s just there.</Rule>
    </div>
  );
}

function Rule({ figure, title, children }: { figure: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="[&>div]:p-0">
      <div className="grid h-64 place-items-center overflow-hidden border-b border-line bg-canvas p-5">{figure}</div>
      <div className="p-5"><h3 className="text-title font-semibold text-ink">{title}</h3><p className="mt-1 text-body text-pretty text-ink-2">{children}</p></div>
    </Card>
  );
}
