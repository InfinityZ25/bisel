import { Card, ChartHeader, Spans } from "@bisel/react";
import { useState } from "react";

import { jobs, TRADES, VISIT, visits } from "./data/lanes.js";

/** Six thousand visits to an emergency department in a week, a lane for each, all of them at once. In the order they came they’re one slope, with a dent on Wednesday evening: the scanner broke, and everybody waited for it. Put them in order of how long they waited, and those stand together at the bottom. Drag across to ask who was there. */
export function Visits() {
  const { spans, count, waited, stayed, came, down, up } = visits();
  return (
    <Card className="w-full">
      <ChartHeader title="6,000 visits in a week" value="What happened on Wednesday evening?" />
      <Spans label="Six thousand visits to an emergency department, each from when it began to when it ended. Those who came on Wednesday evening, while the scanner was broken, all waited until it worked again at one in the morning." spans={spans} lanes={count} kinds={VISIT} orders={[{ name: "As they came", by: came }, { name: "By the wait", by: waited }, { name: "By the stay", by: stayed }]} marks={[{ at: down, to: up, name: "No scanner" }]} height={440} />
    </Card>
  );
}

/** With a few lanes each has its name, and each stretch is a box. It’s the same component: a house, from the first digger to the keys. Press a lane to settle on it. */
export function House() {
  const [job, setJob] = useState<number | null>(null);
  return (
    <Card className="w-full">
      <ChartHeader title="A house" value={job === null ? "Fifteen weeks, if the slates come" : jobs.names[job]} />
      <Spans label="Fifteen jobs of building a house over fifteen weeks. The slates stopped for a storm, which held up the plaster." spans={jobs.spans} lanes={jobs.names} kinds={TRADES} marks={jobs.marks} marked={job} onPick={setJob} height={410} />
    </Card>
  );
}
