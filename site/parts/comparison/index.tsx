import { Avatar, Badge, Button, Card, Checkbox, Meter, Progress, Switch, Ticker, themeStyle } from "@bisel/react";
import { Moon, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";

import { DeliveryMap, Face, Pulse, SleepPlot } from "./plots.js";
import "./comparison.css";

const look = themeStyle({ hue: 270, chroma: 0.14, cast: "deep", round: 1.6, line: 0.4, shadow: 0.6 });
const cities = [
  { name: "Lunton", gmt: "+0", offset: "−5h", time: "05:32", angle: 166 },
  { name: "Kiyoa", gmt: "+9", offset: "+4h", time: "14:32", angle: 76 },
  { name: "New Vale", gmt: "−5", offset: "−10h", time: "00:32", angle: 16 },
];
const spending = [
  { label: "Food", value: 412, tone: "muted" },
  { label: "Travel", value: 368, tone: "accent" },
  { label: "Home", value: 296, tone: "highlight" },
  { label: "Other", value: 208, tone: "third" },
] as const;
const habits = ["Read 20 min", "Run", "2 L water", "No sugar"];
const week = ["111011", "101010", "111111", "011101"];

function Heading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <h3 className="flex items-center gap-1.5 text-[var(--sub)]">
      <span className="size-1.5 shrink-0 rounded-full bg-[var(--blue)]" />
      {children}
      {aside && <span className="ms-auto font-mono text-micro">{aside}</span>}
    </h3>
  );
}

function Courier({ calling, onCall }: { calling: boolean; onCall: () => void }) {
  return (
    <Card flush className="day-courier">
      <DeliveryMap />
      <div className="day-order">
        <Heading aside="18:46">Courier</Heading>
        <div className="day-figure day-large">1<span>min</span></div>
        <p className="day-note">On the way · 1.2 km</p>
        <div className="relative mx-1 mt-3">
          <Progress label="Delivery" value={85} />
          {["Packed", "On the way", "Door"].map((place, i) => <span key={place} className="day-stop" style={{ left: `${i * 50}%` }} />)}
        </div>
        <div className="mt-auto flex items-center gap-1.5 pt-2">
          <Avatar decorative name="Dana K." className="day-rider" />
          <span className="flex-1 font-medium">{calling ? "Demo call" : "Dana K."}</span>
          <Button size="sm" variant="primary" className="day-call" onClick={onCall}>{calling ? "End" : "Call"}</Button>
        </div>
      </div>
    </Card>
  );
}

function Spending() {
  return (
    <Card flush className="day-budget">
      <Heading aside="80%">December</Heading>
      <div className="day-figure">$1,284</div>
      <p className="day-note">of $1,600 budget</p>
      <Meter label="December spending" parts={[...spending]} max={1284} format={(value) => `$${value}`} />
      <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-micro">
        {spending.map(({ label, value, tone }) => (
          <li key={label} className="flex items-center gap-1">
            <span className="size-1.5 rounded-full" style={{ background: `var(--${tone})` }} />{label}
            <span className="ms-auto font-mono text-[var(--sub)]">{value}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Comparison() {
  const [city, setCity] = useState(0);
  const [calling, setCalling] = useState(false);
  const [today, setToday] = useState([true, true, true, false]);
  const [alarm, setAlarm] = useState(true);
  const { name, gmt, offset, time, angle } = cities[city];
  const left = today.filter((done) => !done).length;
  const Icon = alarm ? Moon : Sun;

  return (
    <div data-demo="comparison" className="mt-6 grid gap-4 md:grid-cols-2">
      {(["light", "dark"] as const).map((mode) => (
        <div key={mode} role="group" aria-label={mode === "light" ? "Light" : "Dark"} data-appearance={mode} className="day-board well" style={look}>
          <div className="day-grid">
            <Card flush>
              <Heading aside={`GMT${gmt}`}>
                <button className="focus-ring cursor-pointer rounded-mark underline decoration-dotted underline-offset-4 before:absolute before:inset-0" onClick={() => setCity((city + 1) % cities.length)} aria-label={`Change city, now ${name}`}>{name}</button>
              </Heading>
              <Face hour={angle} />
              <div className="flex items-baseline justify-between">
                <span className="text-body font-medium">{time}</span>
                <span className="font-mono text-micro text-[var(--sub)]">{offset}</span>
              </div>
            </Card>
            <Courier calling={calling} onCall={() => setCalling(!calling)} />
            <Card flush>
              <Heading>Heart rate</Heading>
              <div className="day-figure day-large">72<span>bpm</span></div>
              <p className="day-note">Resting 58 · Max 142</p>
              <Pulse />
            </Card>
            <Card flush>
              <Heading aside="86/100">Sleep</Heading>
              <div className="day-figure">7h 42m</div>
              <p className="day-note">1h 48m deep</p>
              <SleepPlot />
              <div className="flex justify-between font-mono text-micro text-[var(--sub)]"><span>23:14</span><span>06:56</span></div>
            </Card>
            <Spending />
            <Card flush className="day-habits">
              <div className="day-streak">
                <Heading>Habits</Heading>
                <div className="day-count"><Ticker>{left ? 11 : 12}</Ticker></div>
                <p>Day streak</p>
                <Badge className="day-badge" data-done={!left || undefined}>{left ? `${left} left` : "All done"}</Badge>
              </div>
              <div className="day-week">
                <div aria-hidden className="font-mono text-micro text-[var(--sub)]">
                  <span />{[..."MTWTFSS"].map((day, i) => <span key={i} className="text-center last:text-[var(--blue)]">{day}</span>)}
                </div>
                {habits.map((habit, i) => (
                  <label key={habit}>
                    <span>{habit}</span>
                    {[...week[i]].map((done, d) => <span key={d} aria-hidden className="day-dot" data-done={done === "1" || undefined} />)}
                    <Checkbox aria-label={`${habit} today`} checked={today[i]} onCheckedChange={(done) => setToday(today.with(i, done))} />
                  </label>
                ))}
              </div>
            </Card>
            <Card flush className="day-alarm" data-on={alarm || undefined}>
              <Heading>Alarm</Heading>
              <div className="day-icon"><Icon aria-hidden size={16} strokeWidth={1.75} /></div>
              <div className="day-figure">06:30<span>{alarm ? "On" : "Off"}</span></div>
              <p className="day-note">{alarm ? "Rings in 7h 12m" : "Weekdays"}</p>
              <label className="cursor-pointer before:absolute before:inset-0">
                <Switch className="relative block" aria-label="06:30 alarm" checked={alarm} onCheckedChange={setAlarm} />
              </label>
            </Card>
          </div>
        </div>
      ))}
    </div>
  );
}
