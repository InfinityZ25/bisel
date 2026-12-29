import { Badge, Button, ButtonLink, Card, EmptyState, Facts, IconButton, Slider, cn } from "@bisel/react";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef } from "react";

import moon from "./aboard/moon.webp";
import { useBook } from "./aboard/saved.js";
import { clock, whole } from "./clock.js";
import { RocketDrawing } from "./drawing.js";
import { keep, useKept } from "./kept.js";
import { Look, Spark } from "./profile.js";
import { verdict } from "./report.js";
import { errands, rocketOf, rockets, type Rocket } from "./rockets.js";
import { underWay, type Run, type Setup } from "./run.js";

/** What it leaves the ground with against what it weighs: how it jumps, or doesn't. */
const jumps = ({ stages: [first, second], cargo }: Rocket) => first.thrust[0] / 9.81 / (first.dry + first.ox + first.fuel + second.dry + second.ox + second.fuel + cargo[1]);
const names = { orbit: "In orbit", lost: "Lost", scrubbed: "Scrubbed" };
const tones = { orbit: "good", lost: "bad", scrubbed: "neutral" } as const;

/** Pixels to the metre, in here. */
const METRE = 10.6;
/** Someone who works here, a metre and three quarters, or nobody would know how big these are. */
const Someone = () => <svg aria-hidden viewBox="0 0 8 18" width={(METRE * 1.75 * 8) / 18} height={METRE * 1.75} className="apogee-someone"><path d="M4 0a1.75 1.75 0 0 1 .9 3.25C6.4 3.5 7 4.3 7 5.6V9.5a.6.6 0 0 1-1.2 0V6.2h-.2V17.4a.7.7 0 0 1-1.4 0V11h-.4v6.4a.7.7 0 0 1-1.4 0V6.2h-.2V9.5a.6.6 0 0 1-1.2 0V5.6C1 4.3 1.6 3.5 3.1 3.25A1.75 1.75 0 0 1 4 0Z" /></svg>;

/** The one that doesn't stand here. She's up there already, and anyone can go aboard. */
function Wren() {
  const { chapter, trips, known, found, friends, best, softest } = useBook();
  /** Everywhere she's been and has said hello. */
  const been = Math.max(known - 1, Math.min(1, trips));
  const away = chapter !== null && chapter !== "sea" && chapter !== "aboard";
  return (
    <section aria-labelledby="wren" className="apogee-wren lifted edge rounded-card bg-surface">
      <img src={moon} alt="Wren standing on the Moon on her four legs, with an astronaut and a flag beside her and the Earth low over the hills." width={960} height={480} loading="lazy" />
      <div className="flex flex-col items-start gap-4 p-5">
        <div>
          <h2 id="wren" className="text-heading font-semibold tracking-tight text-ink">Wren, and everywhere else</h2>
          <p className="mt-1 text-body text-pretty text-ink-2">She’s in orbit, with room for one. Float about in her, mend a wing on the end of a line, then take her to the Moon and get out. Something up there knows the way to the next one.</p>
        </div>
        <Facts layout="grid" className="w-full" items={[
          { label: "Been to", value: been ? `${been} ${been === 1 ? "world" : "worlds"}` : "Nowhere yet" },
          { label: friends.length ? "Rocks and friends" : "Rocks found", value: friends.length ? `${found.length} and ${friends.length}` : String(found.length) },
          { label: "Highest jump", value: best ? `${best.toFixed(1)} m` : "None" },
          { label: "Softest landing", value: softest === null ? "None" : `${softest.toFixed(1)} m/s` },
        ]} />
        <ButtonLink href="#aboard" className="mt-auto">{away ? "Back aboard" : "Go aboard"}</ButtonLink>
      </div>
    </section>
  );
}

/** Where they stand when they aren't flying, and the book of the ones that have. */
export default function Hangar({ run, onBack, onRoll }: { run: Run; onBack: () => void; onRoll: (setup?: Partial<Setup>) => void }) {
  const kept = useKept();
  const rocket = rocketOf(kept.rocket);
  const cargo = kept.cargo[rocket.id] ?? rocket.cargo[1];
  const [least, usual, most] = rocket.cargo;
  const best = kept.best[rocket.id];
  // Nothing moves while they're in here, so this is how it'll still be when they go back.
  const { day } = run.shown();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pt-3 pb-10 sm:px-6">
      <Look />
      <header className="flex items-center gap-3">
        <IconButton label="Back to the console" variant="secondary" onClick={onBack} className="[&_svg]:rtl:-scale-x-100"><ArrowLeft aria-hidden /></IconButton>
        <h1 ref={title} tabIndex={-1} className="text-display font-semibold tracking-tight text-ink outline-none">The hangar</h1>
      </header>
      {underWay(day) && (
        <section aria-label="Under way" className="apogee-waiting raised">
          <span className="text-title font-semibold text-accent-ink tabular-nums">{clock(day.time)}</span>
          <p className="min-w-0 flex-1 text-body text-pretty text-ink-2"><strong className="font-semibold text-ink">{day.rocket.name} is {day.time < 0 ? "on the pad" : "up there"}.</strong><span className="max-sm:hidden"> It waits for you.</span></p>
          <Button onClick={onBack}>Back to it</Button>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <fieldset className="apogee-hall well">
          <legend className="sr-only">Which rocket</legend>
          {rockets.map((each) => (
            <label key={each.id} className="apogee-bay">
              <input type="radio" name="rocket" value={each.id} checked={each.id === rocket.id} onChange={() => keep({ rocket: each.id })} className="sr-only" />
              <span aria-hidden className="apogee-beam" />
              <span className="apogee-standing"><RocketDrawing rocket={each} metre={METRE} /><Someone /></span>
              <span className="apogee-plaque"><strong className="block text-body font-semibold text-ink">{each.name}</strong><span className="text-caption text-ink-3 max-sm:hidden">{each.kind}</span></span>
            </label>
          ))}
        </fieldset>
        <Card title={rocket.name} description={rocket.kind} footer={<Button data-first="" variant="primary" className="w-full" onClick={() => onRoll()}>Roll it out</Button>}>
          <div className="flex flex-col gap-4">
            <p className="text-body text-pretty text-ink-2">{rocket.about}</p>
            <Facts items={[
              { label: "Tall", value: `${rocket.height} m` },
              { label: "Pushes", value: `${jumps(rocket).toFixed(2)} times its weight` },
              { label: "Stands wind of", value: `${rocket.limits.wind} m/s aloft` },
              { label: "Most to orbit", value: best ? `${whole(best)} kg` : "Nothing yet" },
              { label: "Flown", value: whole(kept.flights.filter((flight) => flight.rocket === rocket.id && flight.ended !== "scrubbed").length) },
            ]} />
            <div className="flex flex-col gap-1.5">
              <span className="flex items-baseline justify-between text-small"><span className="font-medium text-ink">Cargo</span><span className="font-semibold text-ink tabular-nums">{whole(cargo)} kg</span></span>
              <Slider aria-label="Cargo" min={least} max={most} step={10} value={cargo} marks={[usual]} format={(value) => `${whole(value)} kg`} onValueChange={(value) => keep({ cargo: { ...kept.cargo, [rocket.id]: value } })} />
              <p className="min-h-10 text-caption text-pretty text-ink-3">{errands[(kept.count + rockets.indexOf(rocket)) % errands.length]}.{cargo > (usual + most) / 2 ? " It’s a lot. There’ll be little left over." : ""}</p>
            </div>
          </div>
        </Card>
      </div>
      <Wren />
      <Card title="Flights" flush>
        {kept.flights.length ? (
          <ul className="divide-y divide-line">
            {kept.flights.map((flight) => (
              <li key={flight.id}>
                <a href={`#flight-${flight.id}`} className="focus-ring-inset flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2">
                  <Spark flight={flight} />
                  <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2 text-body font-medium text-ink"><span className="tabular-nums">{flight.id}</span>{rocketOf(flight.rocket).name}</span><span className="block truncate text-small text-ink-3">{verdict(flight).say}</span></span>
                  <span className="text-small text-ink-3 tabular-nums max-sm:hidden">{whole(flight.cargo)} kg</span>
                  <span className="w-18 text-end text-small text-ink-3 tabular-nums max-sm:hidden">{clock(flight.time)}</span>
                  <Badge tone={tones[flight.ended]} dot className={cn("w-24 justify-start", "max-sm:w-auto")}>{names[flight.ended]}</Badge>
                </a>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="Nothing has flown yet." className="py-10">The first one’s a kind one: a single small thing goes wrong, and the wind stays down.</EmptyState>}
      </Card>
    </div>
  );
}
