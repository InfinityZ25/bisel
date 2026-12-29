import { Badge, Button, Card, Checkbox, IconButton, LineChart, SearchInput, Segmented, Slider, Switch, cn } from "@bisel/react";
import { LocateFixed, Waves } from "lucide-react";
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
  const [asked, setAsked] = useState(0);
  return { boat, setBoat, pace, setPace, lights, setLights, cox, setCox, search, setSearch, asked, ask: () => setAsked((times) => times + 1) };
}

function Marked({ text, find }: { text: string; find: string }) {
  const at = find.trim() ? text.toLowerCase().indexOf(find.trim().toLowerCase()) : -1;
  if (at < 0) return text;
  const to = at + find.trim().length;
  return <>{text.slice(0, at)}<mark>{text.slice(at, to)}</mark>{text.slice(to)}</>;
}

/** How deep it is, here and there. */
const soundings: [x: number, y: number, metres: number][] = [[34, 96, 3], [92, 82, 6], [146, 98, 9], [250, 98, 11], [352, 76, 14], [352, 118, 12], [410, 66, 16], [508, 92, 18], [554, 78, 21], [588, 118, 19]];
/**
 * The chart of the harbour, wider than its frame, with a pane lying on it: what
 * a theme is made of only shows over something. As the page scrolls the coast
 * goes by underneath.
 */
function Chart({ asked, onAsk }: { asked: number; onAsk: () => void }) {
  return (
    <div className="edge relative h-48 overflow-clip rounded-card shadow-card">
      <svg aria-hidden viewBox="0 0 640 192" preserveAspectRatio="xMinYMid slice" className="harbour absolute top-0 left-0 h-full w-auto min-w-[150%] fill-none">
        <path d="M0 0H640V192H0Z" className="fill-accent-soft" />
        <path d="M0 192V92C70 78 110 122 176 114S262 58 330 72 430 114 500 92 590 42 640 54V192Z" className="fill-accent-muted" />
        <path d="M0 192V138C80 126 130 154 206 144S300 100 372 112 470 148 540 124 610 92 640 96V192Z" className="fill-accent" fillOpacity="0.32" />
        <path d="M292 32L640 -40V100Z" className="fill-highlight" fillOpacity="0.2" />
        <path d="M0 0H640V12C588 24 560 10 512 20S430 46 392 30 330 36 290 34 220 8 176 26 96 60 58 46 20 58 0 64Z" className="fill-canvas stroke-line-strong" strokeWidth="1.5" />
        <path d="M84 40C108 40 132 28 166 10M112 24C126 18 134 12 140 4M400 16C420 22 440 16 466 6" className="stroke-line-strong" />
        <path d="M0 192V178C40 160 84 176 124 172S176 182 192 192ZM404 192C424 172 470 178 506 160S600 158 640 166V192Z" className="fill-canvas stroke-line-strong" strokeWidth="1.5" />
        <path d="M-4 170C30 176 50 118 104 118S166 176 218 170 268 104 304 96 408 70 432 122 512 196 562 150 620 92 646 92" className="stroke-highlight" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="0.1 9.5" />
        <path d="M-4 170C30 176 50 118 104 118S166 176 218 170 268 104 304 96" className="stroke-highlight" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M170 14L222 200M500 14L452 200" className="stroke-ink" strokeWidth="7" />
        <path d="M170 14L222 200M500 14L452 200" className="stroke-canvas" strokeWidth="1.5" strokeDasharray="5 4" />
        <g className="fill-ink-2 text-micro" textAnchor="middle">{soundings.map(([x, y, metres]) => <text key={`${x} ${y}`} x={x} y={y}>{metres}</text>)}</g>
        <g className="fill-ink stroke-canvas text-caption font-semibold [paint-order:stroke]" strokeWidth="4" strokeLinejoin="round"><text x="16" y="30">Harbour</text><text x="306" y="24">Lighthouse</text></g>
        <circle cx="292" cy="32" r="5" className="fill-highlight stroke-canvas" strokeWidth="2" />
        <circle cx="246" cy="66" r="4.5" className="fill-third" />
        <circle cx="528" cy="116" r="4.5" className="fill-third" />
        {asked > 0 && <circle key={asked} cx="304" cy="96" r="26" className="harbour-ring stroke-highlight" strokeWidth="3" />}
        <circle cx="304" cy="96" r="7" className="fill-surface stroke-highlight" strokeWidth="4.5" />
      </svg>
      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-2.5 rounded-item floating-surface py-2 ps-3 pe-2">
        <Waves aria-hidden className="size-4 shrink-0 text-highlight-ink" />
        <p className="min-w-0 flex-1 text-small"><span className="block truncate font-medium">High water at 18:40</span><span className="block truncate text-caption text-ink-2">Back before dark</span></p>
        <IconButton size="sm" variant="secondary" label="Where the boat is" onClick={onAsk}><LocateFixed aria-hidden /></IconButton>
      </div>
    </div>
  );
}

/** A rowing club's page with a bit of everything on it, in one mode or the other. */
export function ThemePreview({ mode, outing, className }: { mode: "light" | "dark"; outing: ReturnType<typeof useOuting>; className?: string }) {
  const { boat, setBoat, pace, setPace, lights, setLights, cox, setCox, search, setSearch, asked, ask } = outing;
  return (
    <section data-demo data-appearance={mode} aria-label={mode === "light" ? "In light" : "In dark"} className={cn("well grid min-w-0 content-start gap-3 overflow-clip scene bg-canvas p-3 text-body text-ink", className)}>
      <div className="flex items-center justify-between gap-3 px-1.5 pt-1">
        <h3 className="truncate text-title font-semibold">Thursday’s outing</h3>
        <Badge tone="highlight">New route</Badge>
      </div>
      <Chart asked={asked} onAsk={ask} />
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
          <ul className="grid gap-1 px-1 text-small text-ink-2">{outings.slice(0, 2).map((name) => <li key={name} className="truncate"><Marked text={name} find={search} /></li>)}</ul>
        </div>
      </Card>
    </section>
  );
}
