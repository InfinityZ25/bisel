import { Card, ChartHeader, formatBytes, Slider, Treemap } from "@bisel/react";
import { useState } from "react";

import { disk } from "./data/disk.js";
import { exchange, MINUTES } from "./data/exchange.js";

const inYears = (days: number) => (days / 365).toFixed(1).replace(".0", "");
const since = (days: number) => (days < 1 ? "today" : days < 60 ? `${Math.round(days)} days` : days < 350 ? `${Math.round(days / 30.4)} months` : inYears(days) === "1" ? "1 year" : `${inYears(days)} years`);

/** Seven thousand files, each as large as it is. The darker it is, the longer nobody has opened it. Drag over the dark end of the colours to see just those, and how much they come to. Press a folder to step into it, and go back by the path. */
export function Disk() {
  return (
    <Card className="w-full">
      <ChartHeader title="Laptop disk" value="184 GB nobody has opened for two years" />
      <Treemap label="Seven thousand files on a disk by size, coloured by how long ago each was last opened. Of 460 GB nobody has opened 184 for two years, and the largest of that is an old laptop’s image." name="Disk" items={disk()} shade={{ label: "Not opened for", of: "least", from: 0, to: 3 * 365, format: since }} format={formatBytes} height={460} />
    </Card>
  );
}

const percent = new Intl.NumberFormat("en", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });
const change = (share: number) => percent.format(share).replace("-", "−");
const worth = (millions: number) => (millions >= 1000 ? `$${(millions / 1000).toLocaleString("en", { maximumFractionDigits: millions < 100_000 ? 1 : 0 })}bn` : `$${Math.round(millions)}m`);
const clock = (minute: number) => {
  const all = 9 * 60 + 30 + minute * 20;
  return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, "0")}`;
};
/** What there is to say of the day so far. */
const story = (minute: number) => {
  const energy = exchange()[minute][0].children!;
  const is = energy.reduce((sum, { value }) => sum + value!, 0);
  const fell = 1 - is / energy.reduce((sum, { value, shade }) => sum + value! / (1 + shade!), 0);
  if (fell < 0.003) return "A quiet morning so far";
  return minute < MINUTES ? `Energy is down ${change(fell).slice(1)}. Who holds the rest up?` : `Energy fell ${change(fell).slice(1)}. Who held the rest up?`;
};

/** An exchange that doesn’t exist, on a day when something happened to energy. Each is as large as it’s worth, and its colour is what the day has done to it. Point at one and the card says how much of all the change was its own. Slide through the day: the tiles stay where they are, and only their sizes and colours change. */
export function Exchange() {
  const [minute, setMinute] = useState(MINUTES);
  return (
    <Card className="w-full">
      <ChartHeader title={`Harbour Exchange at ${clock(minute)}`} value={story(minute)} actions={<Slider className="w-56" aria-label="Time of day" min={0} max={MINUTES} value={minute} onValueChange={setMinute} format={clock} />} />
      <Treemap label="Sixty-six companies by what they’re worth, in eight sectors, with their change since the morning. Energy fell, and software rose by more." name="Everything" items={exchange()[minute]} shade={{ label: "Since the morning", of: "change", middle: 0, from: -0.04, to: 0.04, format: change }} figure="shade" format={worth} height={440} />
    </Card>
  );
}
