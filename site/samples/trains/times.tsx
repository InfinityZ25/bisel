/* The trains of a day as lines of time: they all share one axis, so a longer line is a longer journey and a gap is a change. */
import { Badge, cn, EmptyState, glideMoved, Rearrange, Reveal, Segmented, Ticker } from "bisel";
import { Bike, ChevronDown, Coffee, Accessibility, Plug, Sailboat, Snowflake, TrainFront, VolumeX, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { clock, coachesOf, fare, heading, lasts, many, money, now, seated, services, span, taken, town, type Journey, type Leg } from "./data.js";
import { placeAt } from "./geo.js";

const [OPENS, CLOSES] = [5 * 60, 24 * 60];
const share = (minute: number) => ((minute - OPENS) / (CLOSES - OPENS)) * 100;
const hours = [6, 9, 12, 15, 18, 21];

type Order = "leaves" | "arrives" | "fastest" | "cheapest";
/** Shared by the rows and by the hours behind them, so the two line up. */
const columns = "grid grid-cols-[minmax(0,1fr)_auto_4rem_1.25rem] gap-x-4 px-4 sm:grid-cols-[7.75rem_minmax(0,1fr)_7rem_3.5rem_1.25rem] sm:px-5";
const axis = "col-span-full sm:col-span-1 sm:col-start-2";

const ends = (journey: Journey) => journey.legs.length - 1;
const changes = (journey: Journey) => (ends(journey) === 0 ? "Direct" : ends(journey) === 1 ? "1 change" : `${ends(journey)} changes`);

export type TimesProps = { trains: Journey[]; date: string; chosen: string | null; held: Set<string>; boats: boolean; onChoose: (journey: Journey) => void };

export function Times({ trains, boats, date, chosen, held, onChoose }: TimesProps) {
  const [order, setOrder] = useState<Order>("leaves");
  const [open, setOpen] = useState<string | null>(null);
  const by: Record<Order, (journey: Journey) => number> = { leaves: (each) => each.leaves, arrives: (each) => each.arrives, fastest: lasts, cheapest: (each) => fare(each, date) };
  const rows = trains.toSorted((a, b) => by[order](a) - by[order](b) || a.leaves - b.leaves);
  const frame = useRef<HTMLDivElement>(null);
  const reading = useReading(trains);
  // A row that has opened or closed has moved the ones under it. That is where they are now, and nothing to glide from.
  const settle = () => void glideMoved(frame.current?.querySelectorAll<HTMLElement>("[data-train]:not([data-leaving])") ?? [], { instant: true });

  return (
    <div className="lifted rounded-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line px-4 py-3 sm:px-5">
        <p className="text-small text-ink-3"><Ticker>{many(trains.length, boats)}</Ticker>, fares for one adult</p>
        <Segmented label="Order" size="sm" value={order} onValueChange={setOrder} options={[{ value: "leaves", label: "Leaves" }, { value: "arrives", label: "Arrives" }, { value: "fastest", label: "Fastest" }, { value: "cheapest", label: "Cheapest" }]} />
      </div>
      {trains.length === 0 ? (
        <EmptyState icon={<TrainFront aria-hidden />} title="Nothing more today">The last {boats ? "boat" : "train"} has gone. Choose another day above.</EmptyState>
      ) : (
        <div ref={frame} className="relative isolate" onPointerMove={reading.onPointerMove} onPointerLeave={reading.onPointerLeave}>
          <div aria-hidden className={cn(columns, "pointer-events-none absolute inset-0 -z-1")}>
            <div ref={reading.axis} className={cn(axis, "relative h-full")}>
              {hours.map((hour) => <span key={hour} className="absolute inset-y-0 border-s border-line" style={{ insetInlineStart: `${share(hour * 60)}%` }}><span className="absolute top-1.5 -translate-x-1/2 bg-surface px-1 text-micro text-ink-3 tabular-nums">{clock(hour * 60)}</span></span>)}
              {date === now.date && <span className="absolute top-7 bottom-0 border-s border-accent" style={{ insetInlineStart: `${share(now.minute)}%` }}><span className="absolute -top-1 -translate-x-1/2 rounded-mark bg-accent px-1 text-micro font-medium text-on-accent">Now</span></span>}
            </div>
          </div>
          <Rearrange as="ol" aria-label={boats ? "Boats" : "Trains"} className="grid pt-8 pb-1.5" onTransitionEnd={(event) => event.propertyName === "grid-template-rows" && settle()}>
            {rows.map((journey) => <Row key={journey.id} journey={journey} date={date} held={held} chosen={journey.id === chosen} open={journey.id === open} onPress={() => { setOpen(open === journey.id ? null : journey.id); if (journey.id !== chosen) onChoose(journey); }} />)}
          </Rearrange>
          <div ref={reading.line} aria-hidden className="pointer-events-none absolute inset-y-0 start-0 w-px bg-ink-3 opacity-0 transition-opacity duration-(--bisel-duration-press) data-on:opacity-100" />
          <div ref={reading.bubble} aria-hidden className="pointer-events-none absolute start-0 top-0 rounded-item bg-inverse px-2.5 py-1 text-small whitespace-nowrap text-inverse-ink-2 opacity-0 shadow-float transition-opacity duration-(--bisel-duration-press) data-on:opacity-100"><b className="font-semibold text-inverse-ink tabular-nums" /> <span /></div>
        </div>
      )}
    </div>
  );
}

function Row({ journey, date, held, chosen, open, onPress }: { journey: Journey; date: string; held: Set<string>; chosen: boolean; open: boolean; onPress: () => void }) {
  return (
    <li data-train={journey.id} className={cn("relative rounded-card", open && "z-1")}>
      <button type="button" aria-expanded={open} aria-pressed={chosen} onClick={onPress} className={cn(columns, "group/row focus-ring-inset relative w-full cursor-pointer items-center gap-y-2 py-3 text-start sm:h-15 sm:py-0")}>
        <span className="flex items-baseline gap-1.5 text-title font-semibold whitespace-nowrap text-ink tabular-nums"><span className="sr-only">Leaves </span>{clock(journey.leaves)}<span className="text-small font-normal text-ink-3"><span aria-hidden>–</span><span className="sr-only">, arrives </span></span><span className="font-medium text-ink-2">{clock(journey.arrives)}</span></span>
        <Bar journey={journey} chosen={chosen} />
        <span className="text-small whitespace-nowrap text-ink-2 max-sm:col-start-2 max-sm:row-start-1 max-[359px]:sr-only"><span className="tabular-nums">{span(lasts(journey))}</span><span className="block text-caption text-ink-3 max-sm:sr-only">{changes(journey)}</span></span>
        <Ticker className="justify-self-end text-title font-semibold text-ink max-sm:col-start-3 max-sm:row-start-1">{money(fare(journey, date))}</Ticker>
        <ChevronDown aria-hidden className={cn("size-4 justify-self-end text-ink-3 transition-[rotate] duration-(--bisel-duration-base) in-data-keys:transition-none ease-settle max-sm:col-start-4 max-sm:row-start-1", open && "rotate-180")} />
      </button>
      <Reveal open={open}><div className="mx-px bg-surface"><Details journey={journey} date={date} held={held} /></div></Reveal>
    </li>
  );
}

/** Cut to its two times, so when they change both ends slide. Its stops are all there underneath, uncovered as it grows. */
function Bar({ journey, chosen }: { journey: Journey; chosen: boolean }) {
  return (
    <span aria-hidden className={cn(axis, "relative h-5 max-sm:row-start-2 sm:row-start-1")} data-bar>
      {journey.legs.length > 1 && <span className="absolute inset-0 transition-[clip-path] duration-(--bisel-duration-spring) in-data-keys:transition-none ease-spring" style={{ clipPath: `inset(0 ${100 - share(journey.arrives)}% 0 ${share(journey.leaves)}%)` }}><span className={cn("absolute inset-x-0 top-1/2 h-px", chosen ? "bg-accent" : "bg-ink-3")} /></span>}
      {journey.legs.map((leg, index) => {
        const [starts, stops] = [leg.calls[0].leaves, leg.calls.at(-1)!.arrives];
        return (
          <span key={index} className={cn("absolute inset-0 transition-[clip-path,background-color] duration-(--bisel-duration-spring) ease-spring [transition-duration:var(--bisel-duration-spring),var(--bisel-duration-press)] in-data-keys:transition-none", chosen ? "bg-accent" : "bg-line-strong group-hover/row:bg-ink-3/60")} style={{ clipPath: `inset(${leg.service.line === "coast" ? 3 : 5.5}px ${(100 - share(stops)).toFixed(3)}% ${leg.service.line === "coast" ? 3 : 5.5}px ${share(starts).toFixed(3)}% round 4px)` }}>
            {services.find((each) => each.id === leg.service.id)!.calls.slice(1, -1).map((call) => <span key={call.town} className="absolute top-1/2 size-1 -translate-1/2 rounded-full bg-surface" style={{ insetInlineStart: `${share((call.arrives + call.leaves) / 2).toFixed(3)}%` }} />)}
          </span>
        );
      })}
    </span>
  );
}

/** The hour under the pointer, on every line at once, and where that train is by then. */
function useReading(trains: Journey[]) {
  const axis = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const hide = () => [line, bubble].forEach((each) => each.current?.removeAttribute("data-on"));
  useEffect(hide, [trains]);
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const [ruler, mark, label] = [axis.current, line.current, bubble.current];
    if (!ruler || !mark || !label || event.pointerType === "touch") return;
    const root = event.currentTarget.getBoundingClientRect();
    const box = ruler.getBoundingClientRect();
    const row = (event.target as Element).closest<HTMLElement>("[data-train]");
    const button = row?.querySelector<HTMLElement>("[data-bar]")?.getBoundingClientRect();
    const minute = OPENS + ((event.clientX - box.left) / box.width) * (CLOSES - OPENS);
    // Over the words of an open row there's nothing to read.
    if (minute < OPENS || minute > CLOSES || !button || event.clientY > button.bottom + 24) return hide();
    const journey = trains.find((each) => each.id === row!.dataset.train);
    const [hour, place] = label.children;
    const whole = Math.round(minute);
    hour.textContent = clock(Math.min(whole, 1439));
    place.textContent = journey && whole >= journey.leaves && whole <= journey.arrives ? placeAt(journey, whole) : "";
    const x = event.clientX - root.left;
    mark.style.translate = `${x}px 0`;
    const wide = label.offsetWidth;
    label.style.translate = `${Math.max(8, Math.min(root.width - wide - 8, x - wide / 2))}px ${button.top - root.top - 32}px`;
    for (const each of [mark, label]) each.setAttribute("data-on", "");
  };
  return { axis, line, bubble, onPointerMove, onPointerLeave: hide };
}

/* ---- Inside a row: its stops, and what's on board ---- */

const aboard = (leg: Leg): [LucideIcon, string][] =>
  leg.service.line === "ferry" ? [[Sailboat, "Open deck, and benches inside"], [Coffee, "Tea and soup at the counter"]]
    : leg.service.line === "fell" ? [[Snowflake, "Heated, with windows to the roof"], [Bike, "Two hooks by the door"]]
    : [[VolumeX, "Coach A is quiet"], ...(leg.service.fast ? [[Coffee, "Café in coach B"] as [LucideIcon, string]] : []), [Bike, "Bicycle hooks in coach C"], [Accessibility, "Step-free door in coach C"], ...(leg.service.fast ? [[Plug, "A socket at every table"] as [LucideIcon, string]] : [])];

function Details({ journey, date, held }: { journey: Journey; date: string; held: Set<string> }) {
  const leg = seated(journey);
  const seats = leg ? coachesOf(leg.service).flatMap((coach) => coach.seats).filter((seat) => !taken(leg.service, date).has(seat.id) && !held.has(seat.id)) : [];
  const sea = seats.filter((seat) => seat.window && seat.side === "sea").length;
  return (
    <div className="grid gap-x-10 gap-y-6 px-4 pt-2 pb-6 sm:px-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ol className="grid" aria-label="Stops">
        {journey.legs.map((each, index) => (
          <li key={index}>
            {index > 0 && <p className="flex min-h-9 items-center ps-22 text-small text-ink-3">Change, {span(each.calls[0].leaves - journey.legs[index - 1].calls.at(-1)!.arrives)} to {each.service.line === "ferry" ? "walk down to the boat" : "cross the platform"}</p>}
            <Calls leg={each} />
          </li>
        ))}
      </ol>
      <div className="grid content-start gap-5">
        {journey.legs.map((each, index) => (
          <div key={index}>
            <h3 className="text-body font-semibold text-ink">{each.service.name} {each.service.id}</h3>
            <ul className="mt-2 grid gap-1.5">{aboard(each).map(([Icon, words]) => <li key={words} className="flex items-center gap-2.5 text-small text-ink-2"><Icon aria-hidden className="size-4 shrink-0 text-ink-3" />{words}</li>)}</ul>
          </div>
        ))}
        {leg && <p className="flex flex-wrap gap-2"><Badge>{seats.length === 1 ? "1 seat" : `${seats.length} seats`} left</Badge><Badge tone="accent">{sea ? `${sea} by the sea window` : "No sea windows left"}</Badge></p>}
      </div>
    </div>
  );
}

/** A leg's stops down a line, with their times. */
export function Calls({ leg, passed }: { leg: Leg; /** The clock, to show how far it has got. */ passed?: number }) {
  const way = leg.service.line === "coast" ? (heading(leg) === 1 ? "The sea is on your right" : "The sea is on your left") : null;
  return (
    <ol className="relative">
      {leg.calls.map((call, index) => {
        const [first, last] = [index === 0, index === leg.calls.length - 1];
        const gone = passed !== undefined && passed >= call.arrives;
        return (
          <li key={call.town} className={cn("relative grid min-h-8 grid-cols-[3rem_1rem_minmax(0,1fr)] items-start gap-x-3 text-body", last && "min-h-0")}>
            <span className={cn("text-end tabular-nums", first || last ? "font-semibold text-ink" : "text-ink-2")}>{clock(first ? call.leaves : call.arrives)}</span>
            <span aria-hidden className="relative grid h-5.5 place-items-center">
              {!last && <span className={cn("absolute top-1/2 h-8 w-0.5", passed === undefined || passed >= leg.calls[index + 1].arrives ? "bg-accent" : "bg-line-strong")} />}
              <span className={cn("relative rounded-full border-2 transition-colors duration-(--bisel-duration-base)", first || last ? "size-3" : "size-2.5", passed === undefined || gone ? "border-accent" : "border-line-strong", gone ? "bg-accent" : "bg-surface")} />
            </span>
            <span className={cn(first || last ? "font-semibold text-ink" : "text-ink-2")}>{town(call.town).name}{first && way && passed === undefined && <span className="ms-2 text-small font-normal text-ink-3">{way}</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}
