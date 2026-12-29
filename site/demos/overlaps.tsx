import { Card, ChartHeader, Distribution, Overlaps, useCrossfilter } from "@bisel/react";

import { ALARMS, alarms, CROPS, gardens } from "./data/plots.js";

/** What’s grown in 2,600 gardens. A column is exactly that and nothing else: its dots say what, and its bar how many gardens. The pale part is as many as there’d be if one crop had nothing to do with another. In order of surprise the first is beans, squash and sweetcorn, which have been sown together for as long as anybody remembers. */
export function Gardens() {
  return (
    <Card className="w-full">
      <ChartHeader title="2,600 gardens" value="What’s grown together on purpose?" />
      <Overlaps label="Which of eight crops are grown together in 2,600 gardens. Beans, squash and sweetcorn, with nothing else, are in far more of them than chance would give." sets={CROPS} members={gardens()} defaultOrder="surprise" least={8} />
    </Card>
  );
}

const minutes = (value: number) => `${Math.round(value)} min`;
const clock = (hour: number) => `${String(Math.round(hour) % 24).padStart(2, "0")}:00`;
/** Every alarm at a paper mill in a year. Four of them keep ringing at once: press that column. It’s always when the night shift starts, and it’s what stops the mill for an hour. Press a name for everything it had a part in. */
export function Alarms() {
  const things = useCrossfilter(alarms());
  return (
    <Card className="w-full">
      <ChartHeader title="Alarms at a paper mill" value="Which of them are really one?" />
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Overlaps label="Which of seven alarms rang together. Pump, pressure, heat and steam did so 1,150 times, and hardly ever apart." sets={ALARMS} members="rang" from={things} least={20} height={420} />
        <div className="grid content-start gap-5">
          <Distribution label="When they rang. As often at any hour, but for the evening." from={things} values="hour" width={1} format={clock} height={200} controls={false} />
          <Distribution label="How long the mill stood still. Mostly under ten minutes." from={things} values="stood" width={5} format={minutes} height={200} controls={false} />
        </div>
      </div>
    </Card>
  );
}
