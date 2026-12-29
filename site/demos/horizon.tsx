import { Card, ChartHeader, Horizon, Segmented, TimeChart, useChartLink } from "@bisel/react";
import { useState } from "react";

import { APIARIES, GAUGES, hives, river } from "./data/rows.js";

const kilos = (value: number, decimals = 1) => `${value.toFixed(decimals).replace(/^-(?=0\.?0*$)/, "").replace("-", "−")} kg`;

/** Forty beehives on scales, and what each has gained or lost in a day, by the hour from April to September. They all grow when something blooms and lose when it rains, so that says nothing about any of them. Put the oddest first, and there are the ones that are being robbed, that have lost their queen, or that half of the bees left one day at noon. Press one to open it. */
export function Hives() {
  const [place, setPlace] = useState("Heath");
  const { names, data } = hives(place);
  return (
    <Card className="w-full">
      <ChartHeader title="Gained or lost in 24 hours, 1 April to 30 September" value="Which hives need a visit?" actions={<Segmented size="sm" label="Apiary" value={place} onValueChange={setPlace} options={APIARIES.slice(0, 3).map((value) => ({ value, label: value }))} />} />
      <Horizon
        label={`What 40 beehives in ${place} gained or lost in a day, by the hour through a summer. They go up and down together, but for two that lose weight from June on, two that are robbed in August and six that swarm.`}
        series={names}
        data={data}
        base={0}
        orders={["given", "size", "odd"]}
        defaultOrder="odd"
        format={kilos}
      />
    </Card>
  );
}

/** Rain in the hills, and the river under it from its spring to the harbour. Each flood runs down the chart as it runs down the valley: a day and a half after the rain it's in town. At the weir it's cut off, since the meadows there are let under water. The two move together, and point at the same moment. */
export function River() {
  const { rain, levels } = river();
  const link = useChartLink();
  return (
    <Card className="w-full">
      <ChartHeader title="Rain in the hills, and the river above its usual level" value="When will it be in town?" />
      <TimeChart label="Rain in the hills in November, in millimetres in a quarter of an hour. The heaviest fell on the 20th." series={[{ name: "Rain", area: true }]} data={rain} link={link} height={110} controls={false} format={(value, decimals = 1) => `${value.toFixed(decimals)} mm`} />
      <Horizon
        className="mt-2"
        label="How far 24 gauges along a river are above usual in November, from the spring to the harbour. Three floods run down it, each a day and a half long."
        series={GAUGES}
        data={levels}
        base={0}
        figure="highest"
        link={link}
        format={(value, decimals = 2) => `${value.toFixed(decimals)} m`}
      />
    </Card>
  );
}
