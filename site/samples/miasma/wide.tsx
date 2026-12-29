/* At a desk: the question over everything, then the town and what's asked about it side by side, and under each what came of it. */
import { Card } from "@bisel/react";

import { Clues } from "./clues/index.js";
import { Question } from "./lead.js";
import { Evidence, Paper } from "./order.js";
import { Top } from "./top.js";
import { Curve, Map } from "./town.js";

export function Wide() {
  return (
    <div className="miasma-desk h-full overflow-y-auto px-4 pt-3 pb-4">
      <Top />
      <Question />
      <Card className="miasma-map"><Map /></Card>
      <Card className="miasma-clue"><Clues /></Card>
      <Card><Curve height={148} /></Card>
      <Card className="miasma-order"><Evidence /><Paper /></Card>
    </div>
  );
}
