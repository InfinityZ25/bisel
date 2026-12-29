/* Meridian, a railway along a coast that isn't on any map. One page: search, train, seat, names. The tickets are the same page, with a clock where the search was. */
import { Avatar, Button, cn, FloatingBar, formatDate, morph, Reveal, still, Swap, TabLinks, Ticker, toast, useSettings } from "@bisel/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { Carriage } from "./carriage.js";
import { adults, byBoat, children, clock, coachesOf, email, fare, journeys, lasts, lastDay, leaving, lowest, money, now, reference, seatOf, seated, shift, span, startTickets, taken, total, town, type Ticket } from "./data.js";
import { Days } from "./days.js";
import { Headline, LineMap } from "./map.js";
import { Wordmark } from "./mark.js";
import { Pay } from "./pay.js";
import { SearchBar, crossing, type Search } from "./search.js";
import { ClockBar, Tickets } from "./tickets.js";
import { Times } from "./times.js";

/** The map's own colours: paper, water and ink. The route is the accent. */
const colours = {
  "--water": "light-dark(oklch(0.89 0.022 225), oklch(0.18 0.018 240))",
  "--shallow": "light-dark(oklch(0.945 0.013 215), oklch(0.225 0.022 232))",
  "--land": "light-dark(#f8f7f4, #1c1d1f)",
  "--shore": "light-dark(oklch(0.74 0.025 225), oklch(0.4 0.02 232))",
  "--rise": "light-dark(oklch(0.55 0.05 80), oklch(0.75 0.03 80))",
  "--contour": "light-dark(oklch(0.6 0.03 80 / 0.5), oklch(0.7 0.02 80 / 0.24))",
  "--track": "light-dark(oklch(0.52 0.01 80), oklch(0.62 0.01 80))",
  "--route": "var(--bisel-chart-1)",
} as CSSProperties;

/* Which half of the page it is, from the address, so going back works. */
type Place = "book" | "tickets";
const listeners = new Set<() => void>();
const usePlace = () =>
  useSyncExternalStore<Place>(
    (changed) => {
      listeners.add(changed);
      addEventListener("hashchange", changed);
      addEventListener("popstate", changed);
      return () => {
        listeners.delete(changed);
        removeEventListener("hashchange", changed);
        removeEventListener("popstate", changed);
      };
    },
    () => (location.hash === "#tickets" ? "tickets" : "book"),
    () => "book",
  );
const go = (place: Place) => {
  if (location.hash !== `#${place}`) history.pushState(null, "", `#${place}`);
  listeners.forEach((listener) => listener());
};
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reach = (element: RefObject<HTMLElement | null>) => element.current?.scrollIntoView({ behavior: still() ? "instant" : "smooth", block: "start" });

/** From the keyboard nothing moves, and that goes for what only the stylesheet moves too. */
const byHand = (event: PointerEvent<HTMLElement>) => event.currentTarget.removeAttribute("data-keys");
/** What had the focus has gone: what took its place has it now. */
const attend = (selector: string) => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });

export default function Trains() {
  const place = usePlace();
  const [search, setSearch] = useState<Search>({ from: "averil", to: "orrin", date: "2027-05-14", party: { adults: 2, children: 0, bicycles: 0 } });
  const [trainId, setTrainId] = useState<string | null>(null);
  const [asked, setAsked] = useState<(string | null)[]>([]);
  const [names, setNames] = useState({ adults, children });
  const [tickets, setTickets] = useState(startTickets);
  const [shownId, setShownId] = useState<string | null>(startTickets[0].id);
  const [fresh, setFresh] = useState<string | null>(null);
  const [tab, setTab] = useState<"coming" | "past">("coming");
  const [minute, setMinute] = useState<number | null>(null);

  const change = (to: Partial<Search>) => setSearch((now) => ({ ...now, ...to }));
  const { from, to, date, party } = search;
  const trains = useMemo(() => leaving(from, to, date), [from, to, date]);
  const journey = trains.find((each) => each.id === trainId) ?? null;
  const leg = journey && seated(journey);
  const boats = byBoat(from, to);
  const held = useMemo(() => new Set(tickets.filter((ticket) => ticket.state === "coming" && ticket.date === date && leg && seated(ticket.journey)?.service.id === leg.service.id).flatMap((ticket) => ticket.seats)), [tickets, date, leg]);

  const people = [...names.adults.slice(0, party.adults), ...names.children.slice(0, party.children)];
  // Whatever changes above, they keep the seats that are still theirs to have.
  const usable = (id: string | null | undefined) => (id && leg && !taken(leg.service, date).has(id) && !held.has(id) && coachesOf(leg.service).some((coach) => coach.id === seatOf(id).coach) ? id : null);
  const seats = people.map((_, person) => usable(asked[person]));
  const ready = journey !== null && (!leg || seats.every((seat) => seat !== null));

  const shown = tickets.find((ticket) => ticket.id === shownId) ?? null;
  const riding = place === "tickets" && shown ? { journey: shown.journey, minute: minute ?? (shown.state !== "coming" ? shown.journey.arrives : shown.date === now.date ? now.minute : shown.journey.leaves - 60) } : null;
  const show = (id: string | null) => {
    setShownId(id);
    setMinute(null);
    setFresh(null);
  };

  const [list, seating, paying] = [useRef<HTMLElement>(null), useRef<HTMLElement>(null), useRef<HTMLElement>(null)];
  const inSeats = useInView(seating, place === "book" && journey !== null);
  const inPay = useInView(paying, place === "book" && ready);

  const pay = async () => {
    if (!journey) return;
    await new Promise((resolve) => setTimeout(resolve, 900));
    const ticket: Ticket = { id: reference(`${date} ${journey.id} ${seats.join()} ${tickets.length}`), date, journey, people, seats: leg ? (seats as string[]) : [], paid: total(fare(journey, date), party), torn: false, state: "coming" };
    morph(() => {
      setTickets((all) => [...all, ticket]);
      show(ticket.id);
      setFresh(ticket.id);
      setTab("coming");
      setTrainId(null);
      setAsked([]);
      go("tickets");
    });
  };
  // Bought: the page is where the pass comes out, before it's seen.
  useBeforePaint(() => {
    if (!fresh) return;
    document.getElementById("pass")?.scrollIntoView({ behavior: "instant", block: "start" });
    attend("#trains-trip");
  }, [fresh]);
  const refund = (ticket: Ticket) => {
    const put = (state: Ticket["state"]) => setTickets((all) => all.map((each) => (each.id === ticket.id ? { ...each, state } : each)));
    put("refunded");
    const next = tickets.find((each) => each.state === "coming" && each.id !== ticket.id)?.id ?? null;
    show(next);
    requestAnimationFrame(() => attend(next ? "#trains-trip" : "#pass button"));
    toast(`${money(ticket.paid)} on its way back to you`, { description: `${town(ticket.journey.from).name} to ${town(ticket.journey.to).name}, to the card ending 4021`, action: { label: "Keep the ticket", onSelect: () => { put("coming"); show(ticket.id); setTab("coming"); } } });
  };
  const again = (ticket: Ticket, back: boolean) => {
    const { from, to } = ticket.journey;
    const day = back && ticket.date >= now.date ? shift(ticket.date, 2) : shift(now.date, 3);
    const young = ticket.people.filter((name) => names.children.includes(name)).length;
    setSearch({ from: back ? to : from, to: back ? from : to, date: day > lastDay ? lastDay : day, party: { adults: Math.max(1, ticket.people.length - young), children: young, bicycles: 0 } });
    setTrainId(null);
    setAsked([]);
    go("book");
    requestAnimationFrame(() => attend("h1"));
    scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });
  };

  const cheapest = lowest(from, to, date);
  const { locale } = useSettings();
  const ends = riding ? { from: riding.journey.from, to: riding.journey.to } : { from, to };
  return (
    <SampleFrame slug="trains">
      <div style={colours} className={cn("overflow-x-clip", crossing)} onKeyDownCapture={(event) => event.currentTarget.toggleAttribute("data-keys", true)} onPointerDownCapture={byHand} onPointerMoveCapture={byHand}>
        <div className="relative overflow-hidden bg-(--water)">
          <LineMap {...ends} riding={riding} onRoute={(from, to) => change({ from, to })} />
          <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto grid max-w-6xl gap-6 px-4 pt-3 sm:px-6 lg:gap-9">
            <div className="flex items-center justify-between gap-4">
              <Wordmark />
              <div onClick={(event) => {
                const link = (event.target as Element).closest("a");
                if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                go(link.hash === "#tickets" ? "tickets" : "book");
              }} className="pointer-events-auto [&_nav]:border-b-0 [&_nav]:shadow-none">
                <TabLinks label="Meridian" current={`#${place}`} items={[{ href: "#book", label: "Book" }, { href: "#tickets", label: "Tickets", count: tickets.filter((ticket) => ticket.state === "coming").length }]} />
              </div>
            </div>
            <Headline {...ends} time={span(riding ? lasts(riding.journey) : Math.min(...journeys(from, to).map(lasts)))} price={riding && shown ? money(shown.paid) : cheapest === null ? null : money(cheapest)} paid={riding !== null} />
          </div>
        </div>
        <div className="relative z-10 mx-auto -mt-12 max-w-6xl px-4 sm:px-6">
          <div className="lifted rounded-card">
            <Swap id={riding ? "clock" : "search"}>
              {riding && shown ? <ClockBar ticket={shown} minute={minute} onMinute={setMinute} /> : <SearchBar value={search} onChange={change} count={trains.length} boats={boats} onShow={() => { if (place !== "book") go("book"); requestAnimationFrame(() => reach(list)); }} />}
            </Swap>
          </div>
        </div>

        <Swap id={place}>
          {place === "tickets" ? (
            <Tickets
              tickets={tickets}
              shown={shown}
              fresh={fresh}
              tab={tab}
              onTab={(next) => {
                setTab(next);
                const first = tickets.filter((ticket) => (ticket.state === "coming") === (next === "coming")).sort((a, b) => (next === "coming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))[0];
                show(first?.id ?? null);
              }}
              onShow={show}
              onTorn={(id, torn) => setTickets((all) => all.map((ticket) => (ticket.id === id ? { ...ticket, torn } : ticket)))}
              onRefund={refund}
              onAgain={again}
              onFind={() => go("book")}
            />
          ) : (
            <div className="mx-auto max-w-6xl px-4 pt-10 pb-28 sm:px-6">
              <Stage ref={list} title={boats ? "Boats" : "Trains"} done={journey !== null} note={formatDate(date, locale, { weekday: "long", day: "numeric", month: "long" })}>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
                  <Days from={from} to={to} date={date} onChange={(date) => change({ date })} />
                  <Times trains={trains} boats={boats} date={date} chosen={journey?.id ?? null} held={held} onChoose={(chosen) => setTrainId(chosen.id)} />
                </div>
              </Stage>
              <Reveal open={journey !== null}>
                <Stage ref={seating} title="Seats" done={ready} note={journey && (leg ? `${leg.service.name} ${leg.service.id}, ${clock(leg.calls[0].leaves)} from ${town(leg.calls[0].town).name}` : "Nothing to choose")}>
                  {leg ? <Carriage key={`${leg.service.id}`} leg={leg} date={date} held={held} people={people} seats={seats} onSeats={setAsked} /> : <p className="max-w-prose text-body text-ink-2">Seats aren’t numbered on the {journey?.legs[0].service.line === "ferry" ? "ferry" : "railcar"}. Sit where you like.</p>}
                </Stage>
              </Reveal>
              <Reveal open={ready}>
                <Stage ref={paying} last title="Names and payment" done={false}>
                  {journey && <Pay journey={journey} date={date} party={party} people={people} seats={seats.flatMap((seat) => seat ?? [])} email={email} onPay={pay} onName={(person, name) => setNames((all) => (person < party.adults ? { ...all, adults: all.adults.with(person, name) } : { ...all, children: all.children.with(person - party.adults, name) }))} />}
                </Stage>
              </Reveal>
            </div>
          )}
        </Swap>

        <FloatingBar id="trip" label="Your trip so far">
          {place === "book" && journey && !inPay ? (
            <div className="flex items-center gap-4 py-2 ps-5 pe-2 sm:gap-6">
              <div className="min-w-0 max-[359px]:hidden"><p className="text-body font-semibold whitespace-nowrap text-ink"><Ticker>{`${clock(journey.leaves)}–${clock(journey.arrives)}`}</Ticker></p><p className="text-caption whitespace-nowrap text-ink-3">{formatDate(date, locale, { weekday: "short", day: "numeric", month: "short" })}<span className="max-sm:hidden">, {town(from).name} to {town(to).name}</span></p></div>
              {leg && <ul aria-label="Seats" className="flex gap-1 max-sm:hidden">{people.map((name, person) => <li key={person} className="grid justify-items-center"><span className={cn("transition-opacity duration-(--bisel-duration-base)", !seats[person] && "opacity-40")}><Avatar name={name || "?"} size="sm" decorative /></span><span className="sr-only">{name}: </span><span className="text-micro text-ink-3 tabular-nums">{seats[person] ?? "–"}</span></li>)}</ul>}
              <p className="text-heading font-semibold text-ink"><span className="sr-only">Total </span><Ticker>{money(total(fare(journey, date), party))}</Ticker></p>
              {inSeats && !ready ? <p className="pe-3 text-small whitespace-nowrap text-ink-2"><Ticker>{`${seats.filter(Boolean).length} of ${people.length} seated`}</Ticker></p> : <Button variant="primary" size="lg" onClick={() => reach(ready ? paying : seating)}>{ready ? "To payment" : "Choose seats"}</Button>}
            </div>
          ) : null}
        </FloatingBar>
      </div>
    </SampleFrame>
  );
}

/** One stop of the page's own line. The line fills as each is done. */
function Stage({ ref, title, note, done, last, children }: { ref: RefObject<HTMLElement | null>; title: string; note?: ReactNode; done: boolean; last?: boolean; children: ReactNode }) {
  const id = `trains-${title.split(" ")[0].toLowerCase()}`;
  return (
    <section ref={ref} aria-labelledby={id} className={cn("relative scroll-mt-16 lg:ps-14", !last && "pb-14")}>
      <span aria-hidden className={cn("absolute start-[0.8125rem] top-3 w-0.5 overflow-clip rounded-full bg-line-strong max-lg:hidden", last ? "h-0" : "-bottom-3")}><span className={cn("block size-full origin-top bg-accent transition-[scale] duration-(--bisel-duration-spring) ease-spring in-data-keys:transition-none", !done && "scale-y-0")} /></span>
      <span aria-hidden className={cn("absolute start-1.5 top-1.5 size-4 rounded-full border-3 transition-colors duration-(--bisel-duration-base) max-lg:hidden", done ? "border-accent bg-accent" : "border-accent bg-canvas")} />
      <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5"><h2 id={id} className="text-heading font-semibold text-ink">{title}</h2>{note && <p className="text-body text-ink-3">{note}</p>}</div>
      {children}
    </section>
  );
}

/** Whether a part of the page is on screen, past the bar at the bottom. */
function useInView(element: RefObject<HTMLElement | null>, there: boolean) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!there || !element.current) return setSeen(false);
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { rootMargin: "-10% 0px -30%" });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [there]);
  return seen;
}
