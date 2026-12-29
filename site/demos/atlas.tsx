import { Atlas, Button, Card, ChartHeader, Distribution, Slider, useCrossfilter } from "@bisel/react";
import { useState } from "react";

import { bridge, dark, FALLEN, foxes, HOURS, isle, people, stations } from "./data/isle.js";

const percent = (share: number) => `${Math.round(share * 100)}%`;
const clock = (hour: number) => `${String((22 + hour) % 24).padStart(2, "0")}:00`;

/** An island votes on a bridge to the mainland. On the map it looks as if nearly everybody said no. But hills don’t vote: have the parishes drawn all alike, and there’s the town that said yes. Point at one for how it voted and what those beside it did. */
export function Bridge() {
  return (
    <Card className="w-full">
      <ChartHeader title="A bridge to the mainland" value="54% said yes. Can you see it?" />
      <Atlas label="Twenty-two parishes by how many said yes to a bridge. The six of the town did, by about 62%. The sixteen of the country, which are most of the land, didn’t." areas={isle()} values={bridge} middle={0.5} most={0.35} measure="said yes" format={percent} height={460} />
    </Card>
  );
}

/** At ten at night a tree takes a line down. Slide through the night: the dark goes out from where it fell, and comes back a parish at a time, the furthest from anywhere last. The discs are where the power comes through. */
export function Storm() {
  const [hour, setHour] = useState(1);
  const homes = dark()[hour].reduce((sum, share, index) => sum + share * people[index], 0);
  return (
    <Card className="w-full">
      <ChartHeader title={`Without power at ${clock(hour)}`} value={homes < 1 ? "All the lights are on" : `${(Math.round(homes / 10) * 10).toLocaleString("en")} people in the dark`} actions={<Slider className="w-52" aria-label="Time of night" min={0} max={HOURS} value={hour} onValueChange={setHour} format={clock} />} />
      <Atlas label={`Which share of the homes has no power at ${clock(hour)}, by parish. It’s most around Black Tarn, where the line came down.`} areas={isle()} values={dark()[hour]} most={1} measure="have no light" origin={FALLEN} points={stations} kinds={["Working", "Down"]} marked={hour ? 0 : null} format={percent} height={440} />
    </Card>
  );
}

const hourly = (hour: number) => `${String(Math.round(hour) % 24).padStart(2, "0")}:00`;
/** Twenty-four thousand foxes somebody saw, for every thousand people who could have. Draw over the hours: at dawn it’s the hills, and after midnight it’s the town. Press a parish, and the hours are of that one. */
export function Foxes() {
  const seen = useCrossfilter(foxes());
  return (
    <Card className="w-full">
      <ChartHeader title="Foxes seen in a year" value="When, and by whom" actions={<Button size="sm" onClick={() => seen.clear()}>All of them</Button>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Atlas label="Foxes seen for every person, by parish. The hills see most of them." areas={isle()} from={seen} by="parish" per={people} measure="for every person" format={(many) => many.toFixed(1)} height={400} />
        <Distribution label="Foxes seen by the hour. There are more at six in the morning and around midnight." from={seen} values="hour" width={1} format={hourly} height={400} controls={false} />
      </div>
    </Card>
  );
}
