import { Card, ChartHeader, Heatmap } from "@bisel/react";
import { useEffect, useState } from "react";

import { comers, crossings, DAY, electricity, hours, meadows, posts, ROAD, road, YEAR } from "./data/matrices.js";

const WEEK = 7 * DAY;
const kilowatts = (value: number) => `${Math.round(value).toLocaleString("en")} kW`;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (value: number) => `${Math.round(value)} s`;

/** What a small town draws, by the hour and the day. The rows go by a clock nobody changes, so in March everybody gets up an hour earlier, and in October an hour later. Look for the weekends, the two weeks of August when the works are shut, and the night the line came down. */
export function Electricity() {
  return (
    <Card className="w-full">
      <ChartHeader title="Electricity, hour by hour" value="A year of getting up, cooking and going to bed" />
      <Heatmap
        label="Kilowatts a town drew in every hour of 2026. Evenings in winter are the highest, and the pattern moves by an hour from the end of March to the end of October."
        rows={hours}
        columns={{ start: YEAR, step: DAY, count: 365 }}
        values={electricity()}
        format={kilowatts}
        height={360}
      />
    </Card>
  );
}

/** Sixty-four meadows and what grows in them, in the order someone walked them. It looks like nothing at all. Put them by likeness, and there are five kinds of ground. */
export function Meadows() {
  const { fields, plants, values } = meadows();
  return (
    <Card className="w-full">
      <ChartHeader title="How much of each meadow is covered" value="Who grows with whom?" />
      <Heatmap label="How much of 64 meadows is covered by each of 34 plants. By likeness they fall into five groups." rows={fields} columns={plants} values={values} orders={["given", "size", "likeness"]} format={(value) => `${Math.round(value)}%`} height={520} />
    </Card>
  );
}

/** Forty-eight kilometres of road through a day, with a figure for every minute and every hundred metres: 691,200 of them. Each stripe is a jam nobody can see from a car: it runs back along the road while everybody in it drives on. Hold Ctrl or Cmd and scroll to get closer, or drag over the scale to keep only the worst. */
export function Road() {
  const [lost, setLost] = useState<Float32Array | undefined>();
  // Made once the page is there, since it takes a moment.
  useEffect(() => {
    const timer = setTimeout(() => setLost(road()), 30);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Card className="w-full">
      <ChartHeader title="Seconds lost in each kilometre, 7 October" value="Jams that travel backwards" />
      <Heatmap label="Seconds lost in each kilometre of a road, by the minute and by the hundred metres. There are jams from seven to half past nine and from half past four to seven, and each runs back along the road as slanted stripes." rows={posts} columns={{ start: ROAD.start, step: ROAD.step, count: ROAD.minutes }} values={lost} domain={[0, 240]} format={seconds} height={460} />
    </Card>
  );
}

/** Who comes back, week after week. Each row began together. From the ninth on somebody climbs with them on their first evenings, and twice as many stay. The dark line falling across is one week for everybody: the hall was under water. */
export function Cohorts() {
  const { values, weeks, joined } = comers();
  return (
    <Card className="w-full">
      <ChartHeader title="New members of a climbing hall, by weeks since they began" value="Still there after ten weeks" />
      <Heatmap
        label="The share of each week’s new members who came in each week after. Of those who began before March a fifth are left after ten weeks, and of those who began later nearly half."
        rows={joined.map((_, group) => new Date(YEAR + 4 * DAY + group * WEEK).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }))}
        columns={Array.from({ length: weeks }, (_, week) => String(week))}
        rowsName="Joined"
        columnsName="Week"
        values={values}
        edges={false}
        format={percent}
        height={458}
      />
    </Card>
  );
}

/** A year as a calendar. Give it `days`, the day it begins, and a value for each. */
export function Calendar() {
  return (
    <Card className="w-full">
      <ChartHeader title="Bicycles over the bridge" value="Rain, weekends and one Sunday in June" />
      <Heatmap label="How many people cycled over a bridge on each day of 2026. More in summer and on dry working days, and most of all on the 14th of June." days="2026-01-01" values={crossings()} />
    </Card>
  );
}
