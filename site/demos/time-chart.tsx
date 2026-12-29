import { Button, Card, ChartHeader, Combobox, Segmented, TimeChart, columns, useChartLink } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { KILN, kiln } from "./data/kiln.js";
import { useNear } from "./data/near.js";
import { BANK, YEAR, floods, rain, river, riverEvents } from "./data/river.js";
import { SHUT, timber, timbers } from "./data/timber.js";
import { allWarmth, machines, minutes } from "./data/workshop.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const metres = (value: number, decimals = 2) => `${value.toFixed(decimals)} m`;

/** A year of a river’s height, minute by minute: half a million points. Ask for the flood, or hold Ctrl or Cmd and scroll to get closer to anything else, and drag to go along. With all of it in view, dragging measures. In January the gauge froze, and nobody knows what the river did. */
export function River() {
  const link = useChartLink();
  const [flood] = floods();
  const places = { year: null, flood: [flood.from - 3 * DAY, flood.to + 5 * DAY], storm: [YEAR + 196.4 * DAY, YEAR + 197.6 * DAY], hour: [flood.from - HOUR / 2, flood.from + HOUR / 2] };
  return (
    <Card className="w-full">
      <ChartHeader
        title="The Ombrel at Lower Mill"
        value="Out of its banks three times"
        actions={
          <div className="flex flex-wrap gap-2">
            {([["year", "The year"], ["flood", "February flood"], ["storm", "One storm"], ["hour", "One hour"]] as const).map(([key, name]) => (
              <Button key={key} size="sm" onClick={() => (places[key] ? link.view.go(places[key][0], places[key][1]) : link.view.home())}>{name}</Button>
            ))}
          </div>
        }
      />
      <TimeChart
        label="How high the river stood in 2026, by the minute. It was over its banks in February, November and December."
        link={link}
        series={[{ name: "Height", area: true }]}
        data={river()}
        format={metres}
        limits={[{ value: BANK, label: "Over its banks", tone: "bad", side: "over" }]}
        bands={floods()}
        events={riverEvents}
      />
    </Card>
  );
}

/** Forty machines for ten weeks, a reading a minute from each: four million points. One of them is wearing out. By day it’s no warmer than others, so look at the nights: get closer to the last week and see who doesn’t cool down. Press a line to keep it, and the rest stay grey. */
export function Machines() {
  const [data, setData] = useState<{ times: typeof minutes; values: Float32Array[] } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const link = useChartLink();
  const frame = useNear(() => {
    let gone = false;
    void allWarmth(() => gone).then((values) => values && setData({ times: minutes, values }));
    return () => void (gone = true);
  });
  return (
    <Card ref={frame} className="w-full">
      <ChartHeader
        title="Main bearings in the workshop"
        value="Which one is wearing out?"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Combobox className="w-44" aria-label="Find a machine" placeholder="Find a machine" options={machines.map((name) => ({ value: name, label: name }))} value={null} onValueChange={(name) => name && !picked.includes(name) && setPicked([...picked, name].slice(-8))} />
            <Button onClick={() => link.view.go(link.view.whole[1] - 7 * DAY, link.view.whole[1])}>Last week</Button>
          </div>
        }
      />
      <TimeChart
        label="How warm the main bearing of each of forty machines was, by the minute, for ten weeks. Band saw 4 stops cooling down at night in the last three."
        link={link}
        height={320}
        series={machines.map((name) => ({ name }))}
        data={data}
        picked={picked}
        onPickedChange={setPicked}
        format={(value, decimals = 1) => `${value.toFixed(decimals)} °C`}
        limits={[{ value: 75, label: "Stop and look", tone: "warn" }]}
      />
    </Card>
  );
}

/** What fell on the hills, and what came down from them. Two charts that share what’s shown and what’s read: move either one, and point at the rain to see how long the river took to answer. */
export function RainAndRiver() {
  const link = useChartLink({ start: [YEAR + 40 * DAY, YEAR + 62 * DAY] });
  return (
    <Card className="grid w-full gap-4">
      <TimeChart label="Rain on the hills by the hour, in millimetres." link={link} height={96} strip={false} controls={false} series={[{ name: "Rain", area: true }]} data={rain()} format={(value, decimals = 1) => `${value.toFixed(decimals)} mm`} />
      <TimeChart label="How high the river stood below them, in metres." link={link} height={170} series={[{ name: "Height" }]} data={river()} format={metres} limits={[{ value: BANK, label: "Over its banks", tone: "bad", side: "over" }]} />
    </Card>
  );
}

const ways = { price: "Price", change: "Change", log: "Log" };
/** Walnut costs ten times what pine does, so a scale for both says little about either. As change from where you are, it’s plain which one ran away: go along and it’s counted anew from the left edge. On a log scale, the same slope is the same growth. */
export function Compared() {
  const [way, setWay] = useState<keyof typeof ways>("change");
  return (
    <Card className="w-full">
      <ChartHeader title="A cubic metre of timber" value="Pine came back down. Alder never did" actions={<Segmented size="sm" label="Drawn as" value={way} onValueChange={setWay} options={Object.entries(ways).map(([value, label]) => ({ value: value as keyof typeof ways, label }))} />} />
      <TimeChart
        label="What five kinds of timber have cost since December 2016. Alder has nearly trebled, and ash costs less than it did."
        series={timbers.map((name) => ({ name }))}
        data={timber()}
        change={way === "change"}
        scale={way === "log" ? "log" : "linear"}
        zero={way === "price"}
        format={(value, decimals = 0) => `$${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`}
        events={[{ at: SHUT, label: "Ports shut" }]}
      />
    </Card>
  );
}

/** Three thermometers in a kiln, a reading a second. While the end is in view the chart goes along with it. Go back to look at something, and it stays there. */
export function Live() {
  const [on, setOn] = useState(false);
  const read = useRef<ReturnType<typeof kiln>>(null);
  const [data] = useState(() => {
    const next = kiln();
    read.current = next;
    const rows = Array.from({ length: 900 }, next);
    return columns({ start: KILN, step: 1000 }, [0, 1, 2].map((column) => rows.map((row) => row[column])));
  });
  const link = useChartLink({ start: [KILN + 720_000, KILN + 899_000] });
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => data.add(KILN + data.length * 1000, read.current!()), 250);
    return () => clearInterval(timer);
  }, [on, data]);
  return (
    <Card className="w-full">
      <ChartHeader title="Kiln 2" value="Drying oak, second day" actions={<Button size="sm" onClick={() => setOn(!on)}>{on ? "Stop" : "Start"}</Button>} />
      <TimeChart
        label="The temperature of the air in a kiln, of the wet thermometer and of the middle of a board."
        link={link}
        height={220}
        series={[{ name: "Air" }, { name: "Wet bulb" }, { name: "Board" }]}
        data={data}
        format={(value, decimals = 1) => `${value.toFixed(decimals)} °C`}
      />
    </Card>
  );
}
