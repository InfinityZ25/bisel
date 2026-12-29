import { Card, ChartHeader, Sankey, Segmented, Slider } from "@bisel/react";
import { useState } from "react";

import { boards } from "./data/boards.js";
import { busiest, grid } from "./data/grid.js";
import { household, lastYear, thisYear } from "./data/household.js";
import { buyers, visits } from "./data/visits.js";

const power = (megawatts: number) => (megawatts >= 1000 ? `${(megawatts / 1000).toFixed(2)} GW` : `${Math.round(megawatts)} MW`);

/** An island’s electricity through a day in March. What’s blue is the part that never gets to anybody, followed back to what it was made of. Press the cross to let go of it, then point at anything to follow that instead. Slide through the day and see what the gas is there for. */
export function Power() {
  const [hour, setHour] = useState(19);
  return (
    <Card className="w-full">
      <ChartHeader title={`Power on the island at ${String(hour).padStart(2, "0")}:00`} value="How much of it never arrives?" actions={<Slider className="w-56" aria-label="Hour of the day" min={0} max={23} value={hour} onValueChange={setHour} format={(value) => `${String(value).padStart(2, "0")}:00`} />} />
      <Sankey label="Where the island’s electricity comes from, hour by hour, and where it goes. Half of what the gas gives is lost as heat before it’s power." links={grid()[hour]} whole={busiest()} defaultKept={["Lost"]} format={power} />
    </Card>
  );
}

/** The same island at noon, with every band in the colours of what it was made from. A place’s bar is a mixture of what came to it: point at one and it says how much of each. */
export function Noon() {
  return (
    <Card className="w-full">
      <ChartHeader title="The same island at noon" value="Mostly sun in the homes. What did the smelter run on?" />
      <Sankey label="What everybody’s electricity was made of at noon. More than half of the homes’ came from the sun, and the smelter’s largest part was wind at sea." links={grid()[12]} colors="from" format={power} />
    </Card>
  );
}

const euros = (value: number) => `€${Math.round(value).toLocaleString("en")}`;

/** Two years of a household’s money on top of each other. What has grown is solid, what has shrunk is what’s missing. Open a group with its plus to see which part of it did that. */
export function Money() {
  const [years, setYears] = useState("both");
  return (
    <Card className="w-full">
      <ChartHeader title="A household’s money" value="€1,220 more came in. Where did it go?" actions={<Segmented size="sm" label="Which years" options={[{ value: "both", label: "Both years" }, { value: "now", label: "This year" }]} value={years} onValueChange={setYears} />} />
      <Sankey label="What a household took in and spent this year, beside the year before. The nursery and the fuel cost less, the mortgage and the trains more." links={thisYear} before={years === "both" ? lastYear : undefined} nodes={household} defaultOpen={["Getting about"]} format={euros} height={440} />
    </Card>
  );
}

/** A week in a shop for house plants. Blue is everyone who ended up buying, back to where they came from. Where a place fades into the page, people gave up. What goes round the outside went back to look at another. */
export function Visits() {
  const [links] = useState(visits);
  return (
    <Card className="w-full">
      <ChartHeader title="A week in the plant shop" value="1,510 bought something. Where did the others go?" />
      <Sankey label="The ways people took through the shop’s pages, from where they came to paying, and where they gave up. Most of them left from a plant’s own page." links={links} nodes={buyers} ends={(people) => `${people} leave`} height={460} />
    </Card>
  );
}

const cubic = (value: number) => (value < 1 ? `${value.toFixed(1)} m³` : `${Math.round(value).toLocaleString("en")} m³`);

/** Two hundred places and eight hundred ways between them: far too much to follow with the eye. A beetle has been found in one wood, and one press says which workshops have its boards and how many. */
export function Boards() {
  const { links, nodes, woods } = boards();
  return (
    <Card className="w-full">
      <ChartHeader title="Oak boards, from forty-four woods" value={`Who has boards from ${woods[8]}?`} />
      <Sankey label="A year of oak boards from the woods through the mills and the yards to the workshops." links={links} nodes={nodes} gather={0} defaultKept={[woods[8]]} format={cubic} height={860} />
    </Card>
  );
}
