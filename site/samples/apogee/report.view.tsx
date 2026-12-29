import { Button, ButtonLink, Card, EmptyState, IconButton, LineChart, Stat, StatGrid } from "@bisel/react";
import { ArrowLeft, Check, RotateCcw, Send, Warehouse } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { clock, kilometres, minutes, whole } from "./clock.js";
import { useKept } from "./kept.js";
import { Globe, Look, Profile, climbOf } from "./profile.js";
import { addressOf, tips, verdict, type Flight } from "./report.js";
import { rocketOf } from "./rockets.js";
import type { Setup } from "./run.js";

/** The same day for somebody else, in an address. On a phone it goes straight to whoever it's for. */
function SendDay({ flight }: { flight: Flight }) {
  const [said, setSaid] = useState<"" | "copied" | "no">("");
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2400);
    return () => clearTimeout(timer);
  }, [said]);
  const send = async () => {
    const url = `${location.origin}${location.pathname}${addressOf(flight)}`;
    // They may close it again without sending it to anyone, and that's no reason to say anything.
    if (matchMedia("(pointer: coarse)").matches && navigator.share) return void navigator.share({ url }).catch(() => {});
    await navigator.clipboard.writeText(url).then(() => setSaid("copied"), () => setSaid("no"));
  };
  const face = { "": "Send this day", copied: "Address copied", no: "It can’t be copied" }[said];
  return (
    <>
      <Button icon={said === "copied" ? <Check aria-hidden /> : <Send aria-hidden />} onClick={send} className="min-w-42">{face}</Button>
      <span role="status" className="sr-only">{said && face}</span>
    </>
  );
}

/** A flight afterwards: what happened, the way it went, and what to try next. */
export default function Report({ id, onBack, onRoll }: { id: number; onBack: () => void; onRoll: (setup?: Partial<Setup>) => void }) {
  const { flights } = useKept();
  const flight = flights.find((each) => each.id === id);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), [id]);
  if (!flight) return <div className="grid h-full place-items-center p-6"><EmptyState title={`There’s no flight ${Number.isFinite(id) ? id : "like that"}.`} action={<ButtonLink href="#hangar">To the hangar</ButtonLink>}>It may have been before the last thirty, which is as many as are kept.</EmptyState></div>;
  const rocket = rocketOf(flight.rocket);
  const { say, why, tone } = verdict(flight);
  const next = tips(flight, flights);
  const points = climbOf(flight);
  const flew = points.length > 1;
  const marks = flight.marks.filter(({ time, name }) => flew && time <= points.at(-1)![0] + 1 && name !== "Second stage");
  // One reading for every so many, or the lines would be all corners.
  const read = points.filter((_, index) => index % Math.ceil(points.length / 48) === 0);
  // Above the air there's nothing left to push against, and no more to see.
  const thick = points.filter(([time]) => time <= (marks.find(({ name }) => name === "Parted")?.time ?? Infinity));
  const pushed = thick.filter((_, index) => index % Math.ceil(thick.length / 48) === 0);
  const again = { rocket, cargo: flight.cargo };
  return (
    <article className="mx-auto flex max-w-5xl flex-col gap-5 px-4 pt-3 pb-10 sm:px-6">
      <Look />
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <IconButton label="Back to the console" variant="secondary" onClick={onBack} className="[&_svg]:rtl:-scale-x-100"><ArrowLeft aria-hidden /></IconButton>
          <ButtonLink href="#hangar" icon={<Warehouse aria-hidden />}>The hangar</ButtonLink>
        </div>
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="text-small text-ink-3 tabular-nums">Flight {flight.id}, {rocket.name}, {whole(flight.cargo)} kg</p>
            <h1 ref={title} tabIndex={-1} className="text-display font-semibold tracking-tight text-balance text-ink outline-none">{say}</h1>
            <p className="mt-1 mb-4 max-w-xl text-body text-pretty text-ink-2">{why}</p>
            <div className="flex flex-wrap gap-2">
              {flight.orbit && <ButtonLink data-first="" variant="primary" href="#aboard">Go aboard Wren</ButtonLink>}
              <SendDay flight={flight} />
            </div>
          </div>
          {flight.orbit && <Globe flight={flight} className="size-32 shrink-0 max-sm:hidden" />}
        </div>
      </header>
      {flew && (
        <Card flush aria-label="The way up" className="apogee-paper overflow-clip">
          <Profile flight={flight} />
          <ol className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-3 text-small">
            {marks.map(({ name, time }, index) => <li key={name} className="flex items-baseline gap-1.5"><span className="font-semibold text-accent-ink tabular-nums">{index + 1}</span><span className="text-ink">{name}</span><span className="text-caption text-ink-3 tabular-nums">{clock(time)}</span></li>)}
          </ol>
        </Card>
      )}
      <StatGrid style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 8.25rem), 1fr))" }}>
        <Stat label={flight.ended === "scrubbed" ? "Stopped at" : "It lasted"} value={clock(flight.time)} ticker={false} tone={tone === "bad" ? "bad" : undefined} />
        {flew && <Stat label="Hardest push" value={`${whole(flight.strain * 100)} %`} ticker={false} note="of what it stands" tone={flight.strain > 1 ? "bad" : undefined} />}
        {flew && <Stat label="Felt at the most" value={`${flight.felt.toFixed(1)} g`} ticker={false} note="times its own weight" />}
        {flight.orbit && <Stat label="Left in the tank" value={`${flight.left.toFixed(0)} %`} ticker={false} note={`${kilometres(flight.orbit[0])} by ${kilometres(flight.orbit[1])} km`} />}
        <Stat label="Holds" value={String(flight.holds)} ticker={false} className="max-sm:odd:col-span-full" note={flight.overruled.length ? `and ${flight.overruled.length} overruled` : "nobody overruled"} />
      </StatGrid>
      {read.length > 5 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="How fast"><LineChart label="Speed on the way up, in metres a second" height={150} series={[{ name: "Speed" }]} data={read.map(([time, , speed]) => ({ label: minutes(time), values: [speed] }))} format={(value) => `${whole(value)} m/s`} /></Card>
          <Card title="How hard the air pushed"><LineChart label="Load and engines until it parted, in per cent" height={150} series={[{ name: "Load" }, { name: "Engines" }]} baseline={{ value: 100, label: "What it stands" }} data={pushed.map(([time, , , strain, , , push]) => ({ label: minutes(time), values: [Math.round(strain * 100), Math.round(push * 100)] }))} format={(value) => `${whole(value)} %`} /></Card>
        </div>
      )}
      <Card title="Next time" footer={<div className="flex w-full flex-wrap justify-end gap-2 max-sm:*:flex-1"><Button icon={<RotateCcw aria-hidden />} onClick={() => onRoll({ ...again, seed: flight.seed, gentle: flight.gentle })}>Same day again</Button><Button variant="primary" onClick={() => onRoll({ ...again, gentle: false })}>Fly it again</Button></div>}>
        <ul className="flex flex-col gap-2 text-body text-ink-2">{(next.length ? next : ["Nothing to say. That’s rare."]).map((tip) => <li key={tip} className="flex gap-2.5"><span aria-hidden className="mt-[0.5625rem] size-1.25 shrink-0 rounded-full bg-accent" /><span className="text-pretty">{tip}</span></li>)}</ul>
      </Card>
    </article>
  );
}
