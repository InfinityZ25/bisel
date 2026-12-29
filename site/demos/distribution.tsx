import { Button, Card, ChartHeader, Distribution } from "@bisel/react";
import { useState } from "react";

import { clock, counters, loaves, marathon } from "./data/spreads.js";

const WIDTHS = [0.5, 1, 2, 5, 10, 15, 30, 60];

/** Eleven thousand finish times of a marathon. By the quarter of an hour it’s a hill like any other. Pull the edge of the bar under the scale until it says one minute, and see what a round number does to people. Drag across to count a stretch. */
export function Marathon() {
  const [width, setWidth] = useState(15);
  return (
    <Card className="w-full">
      <ChartHeader
        title="Finish times, hours and minutes"
        value="Nobody wants four hours and one minute"
        actions={
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setWidth(15)}>By quarter hour</Button>
            <Button size="sm" onClick={() => setWidth(1)}>By minute</Button>
          </div>
        }
      />
      <Distribution label="Finish times of 11,340 runners. Many arrive just before three, three and a half and four hours, and few just after." values={marathon()} width={width} onWidthChange={setWidth} widths={WIDTHS} format={clock} />
    </Card>
  );
}

/** How long people waited at nine counters. Two of them have two humps: those with an appointment go straight through, and nobody else does. Change to boxes and it’s gone, which is why a box alone isn’t enough. */
export function Counters() {
  return (
    <Card className="w-full">
      <ChartHeader title="Minutes in the queue, this spring" value="Two counters that treat people differently" />
      <Distribution label="Minutes people waited at nine counters of a town hall. At passports and at building work there are two groups, one that waits three minutes and one that waits over twenty." groups={counters()} defaultForm="ridges" format={(value, decimals = 0) => `${value.toFixed(decimals)} min`} />
    </Card>
  );
}

/** Two of them compared, one over the other. They’re shares, so it doesn’t matter if there are more of one. What’s picked is counted for both: take it by an edge and look for the weight where nobody is short-changed. */
export function Loaves() {
  return (
    <Card className="w-full">
      <ChartHeader title="A loaf of 800 g" value="How many weigh less than they should?" />
      <Distribution label="What 1,800 loaves weighed from the old divider and as many from the new one. With the new one two in a hundred are under 800 grams, and with the old one in four." groups={loaves()} defaultPicked={{ from: Number.NEGATIVE_INFINITY, to: 800 }} format={(value) => `${Number(value.toFixed(1))} g`} />
    </Card>
  );
}
