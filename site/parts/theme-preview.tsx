import { Badge, Button, Card, Checkbox, LineChart, Notice, SearchInput, Segmented, Slider, Switch, cn } from "bisel";
import { useState } from "react";

const weeks = ["2 Mar", "9 Mar", "16 Mar", "23 Mar", "30 Mar", "6 Apr", "13 Apr"];
const rowed = { eights: [62, 70, 66, 81, 88, 84, 97], fours: [48, 45, 52, 57, 55, 63, 66], singles: [21, 26, 24, 30, 35, 33, 41] };
const outings = ["Harbour wall and back", "Lighthouse at high tide", "Sprints under the bridge", "The long way round"];

/** What the previews share: use one and the other follows. */
export function useOuting() {
  const [boat, setBoat] = useState("eight");
  const [pace, setPace] = useState(24);
  const [lights, setLights] = useState(true);
  const [cox, setCox] = useState(true);
  const [search, setSearch] = useState("tide");
  return { boat, setBoat, pace, setPace, lights, setLights, cox, setCox, search, setSearch };
}

function Marked({ text, find }: { text: string; find: string }) {
  const at = find.trim() ? text.toLowerCase().indexOf(find.trim().toLowerCase()) : -1;
  if (at < 0) return text;
  const to = at + find.trim().length;
  return <>{text.slice(0, at)}<mark>{text.slice(at, to)}</mark>{text.slice(to)}</>;
}

/** A rowing club's page with a bit of everything on it, in one mode or the other. */
export function ThemePreview({ mode, outing, className }: { mode: "light" | "dark"; outing: ReturnType<typeof useOuting>; className?: string }) {
  const { boat, setBoat, pace, setPace, lights, setLights, cox, setCox, search, setSearch } = outing;
  return (
    <section data-demo data-appearance={mode} aria-label={mode === "light" ? "In light" : "In dark"} className={cn("well grid min-w-0 content-start gap-3 bg-canvas p-3 text-body text-ink", className)}>
      <div className="flex items-center justify-between gap-3 px-1.5 pt-1">
        <h3 className="truncate text-title font-semibold">Thursday’s outing</h3>
        <Badge tone="highlight">New route</Badge>
      </div>
      <Card>
        <LineChart
          label="Kilometres rowed each week since March, by boat"
          height={104}
          series={[{ name: "Eights" }, { name: "Fours", tone: "highlight" }, { name: "Singles", tone: "third" }]}
          data={weeks.map((label, index) => ({ label, values: [rowed.eights[index], rowed.fours[index], rowed.singles[index]] }))}
        />
      </Card>
      <Card>
        <div className="grid gap-3.5">
          <Segmented full size="sm" label="Boat" value={boat} onValueChange={setBoat} options={[{ value: "eight", label: "Eight" }, { value: "four", label: "Four" }, { value: "single", label: "Single" }]} />
          <div>
            <div className="flex justify-between text-small"><span className="font-medium text-ink-2">Strokes a minute</span><span className="text-ink-3 tabular-nums">{pace}</span></div>
            <Slider aria-label="Strokes a minute" min={16} max={36} value={pace} onValueChange={setPace} />
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-2"><Switch label="Lights on" checked={lights} onCheckedChange={setLights} /><Checkbox label="With a cox" checked={cox} onCheckedChange={(on) => setCox(on === true)} /></div>
          <div className="flex gap-2"><Button variant="primary" className="flex-1">Book the boat</Button><Button>Not today</Button></div>
        </div>
      </Card>
      <Card>
        <div className="grid gap-2.5">
          <SearchInput aria-label="Search outings" value={search} onValueChange={setSearch} size="sm" />
          <ul className="grid gap-1 px-1 text-small text-ink-2">{outings.slice(0, 3).map((name) => <li key={name} className="truncate"><Marked text={name} find={search} /></li>)}</ul>
        </div>
      </Card>
      <Notice tone="highlight">High water is at 18:40</Notice>
    </section>
  );
}
