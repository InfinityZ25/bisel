/* The tickets somebody has: the pass, the clock that moves its train along the map, and the trips that are over. */
import { Badge, Button, EmptyState, IconButton, Rearrange, Slider, Swap, Tabs, Ticker, cn, formatDate, useSettings } from "@bisel/react";
import { ArrowLeftRight, Pause, Play, RotateCcw, Scissors, Ticket as TicketIcon, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { clock, daysTo, money, now, span, town, type Ticket } from "./data.js";
import { between, placeAt } from "./geo.js";
import { Pass, Printer, type PassHandle } from "./pass.js";

/** From when to when the clock can be moved: from now, or an hour before it leaves if that's another day. */
export const hoursOf = ({ date, journey }: Ticket): [number, number] => [date === now.date ? Math.min(now.minute, journey.leaves) : journey.leaves - 60, journey.arrives + 5];

/** Where a trip is at a minute, in words. Without one it's now, however many days away. */
function saying(ticket: Ticket, minute: number | null): { title: string; detail: string } {
  const { journey, date } = ticket;
  const away = daysTo(date);
  if (minute === null && away > 0) {
    const left = away * 1440 + journey.leaves - now.minute;
    const [days, rest] = [Math.floor(left / 1440), left % 1440];
    return { title: `Leaves in ${days ? `${days} ${days === 1 ? "day" : "days"} ` : ""}${days ? `${Math.round(rest / 60)} h` : span(rest)}`, detail: `${clock(journey.leaves)} from ${town(journey.from).name}` };
  }
  const at = minute ?? (ticket.state === "coming" ? now.minute : journey.arrives);
  if (at < journey.leaves) return { title: `Leaves in ${span(journey.leaves - at)}`, detail: `${clock(journey.leaves)} from ${town(journey.from).name}` };
  if (at >= journey.arrives) return { title: `Arrived at ${clock(journey.arrives)}`, detail: town(journey.to).name };
  const { to, standing } = between(journey, at);
  return { title: `Arrives in ${span(journey.arrives - at)}`, detail: standing ? placeAt(journey, at) : `On the way to ${town(to).name}` };
}

export function ClockBar({ ticket, minute, onMinute }: { ticket: Ticket; minute: number | null; onMinute: (minute: number | null) => void }) {
  const { locale } = useSettings();
  const [low, high] = hoursOf(ticket);
  const at = minute ?? (ticket.state === "coming" ? low : ticket.journey.arrives);
  const [playing, setPlaying] = useState(false);
  const latest = useRef({ at, onMinute });
  useEffect(() => {
    latest.current = { at, onMinute };
  });
  useEffect(() => setPlaying(false), [ticket.id]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    let here = latest.current.at >= high ? low : latest.current.at;
    const tick = (time: number) => {
      // The whole trip in about twelve seconds.
      here += last === null ? 0 : ((Math.min(64, time - last) / 1000) * (high - low)) / 12;
      last = time;
      latest.current.onMinute(Math.min(high, here));
      if (here >= high) return setPlaying(false);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const { title, detail } = saying(ticket, minute);
  return (
    <div className="grid items-center gap-x-8 gap-y-3 p-4 sm:px-5 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="text-heading font-semibold whitespace-nowrap text-ink"><Ticker>{title}</Ticker></p>
        <p className="truncate text-body text-ink-2">{detail}</p>
      </div>
      <div className="flex items-center gap-4">
        <IconButton label={playing ? "Stop the clock" : "Run the clock"} variant="secondary" size="lg" onClick={() => setPlaying(!playing)}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
        <div className="min-w-0 flex-1" onPointerDownCapture={() => setPlaying(false)} onKeyDownCapture={() => setPlaying(false)}>
          <div className="flex items-baseline justify-between gap-3 text-small text-ink-3">
            <span>{formatDate(ticket.date, locale, { weekday: "long", day: "numeric", month: "long" })}</span>
            <span className="font-semibold text-ink tabular-nums">{minute === null && ticket.state === "coming" ? (daysTo(ticket.date) ? "Now, ahead of the day" : `Now, ${clock(now.minute)}`) : clock(at)}</span>
          </div>
          <Slider aria-label="The time" min={Math.floor(low)} max={high} value={Math.round(at)} onValueChange={(value) => onMinute(value)} format={clock} marks={ticket.journey.legs.flatMap(({ calls }) => calls.map((call) => call.arrives))} className="w-full" />
        </div>
        <Button variant="ghost" onClick={() => { setPlaying(false); onMinute(null); }} disabled={minute === null} icon={<RotateCcw aria-hidden />} className="max-sm:hidden">Now</Button>
      </div>
    </div>
  );
}

export type TicketsProps = {
  tickets: Ticket[];
  shown: Ticket | null;
  fresh: string | null;
  tab: "coming" | "past";
  onTab: (tab: "coming" | "past") => void;
  onShow: (id: string) => void;
  onTorn: (id: string, torn: boolean) => void;
  onRefund: (ticket: Ticket) => void;
  onAgain: (ticket: Ticket, back: boolean) => void;
  onFind: () => void;
};

export function Tickets({ tickets, shown, fresh, tab, onTab, onShow, onTorn, onRefund, onAgain, onFind }: TicketsProps) {
  const pass = useRef<PassHandle>(null);
  const [turned, setTurned] = useState(false);
  useEffect(() => setTurned(false), [shown?.id]);
  const coming = tickets.filter((ticket) => ticket.state === "coming").sort((a, b) => a.date.localeCompare(b.date) || a.journey.leaves - b.journey.leaves);
  const past = tickets.filter((ticket) => ticket.state !== "coming").sort((a, b) => b.date.localeCompare(a.date));
  const list = (items: Ticket[], label: string) => (
    <Rearrange as="ul" aria-label={label} className="isolate grid gap-1">
      {items.map((ticket) => <Row key={ticket.id} ticket={ticket} on={ticket.id === shown?.id} onShow={() => onShow(ticket.id)} />)}
    </Rearrange>
  );
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-4 py-10 sm:px-6 lg:grid-cols-[23.5rem_minmax(0,1fr)]">
      <section aria-label="Your pass" id="pass" className="relative z-10 scroll-mt-20">
        {shown ? <Printer ticket={shown} fresh={fresh === shown.id}>{(ticket) => <Pass ref={pass} ticket={ticket} onTorn={(torn) => onTorn(ticket.id, torn)} onTurn={setTurned} />}</Printer> : <EmptyState icon={<TicketIcon aria-hidden />} title="No trips ahead" action={<Button variant="primary" onClick={onFind}>Find a train</Button>}>When you buy a ticket, it prints here.</EmptyState>}
      </section>
      <div className="grid content-start gap-8">
        {shown && (
          <section aria-labelledby="trains-trip" className="grid gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 id="trains-trip" tabIndex={-1} className="outline-none text-heading font-semibold text-ink"><Swap as="span" id={shown.id}>{town(shown.journey.from).name} to {town(shown.journey.to).name}</Swap></h2>
              {shown.state === "refunded" ? <Badge tone="warn">Refunded</Badge> : shown.state === "past" ? <Badge>Used</Badge> : shown.torn ? <Badge tone="good" dot>Checked in</Badge> : <Badge tone="accent" dot>Ready</Badge>}
            </div>
            <p className="max-w-prose text-body text-pretty text-ink-2">{shown.state === "coming" ? (shown.torn ? "The conductor has your stub. Find your seat and sit down." : "Tear off the stub when you board: pull it away from the pass. Slide the pass sideways to turn it over.") : shown.state === "refunded" ? `${money(shown.paid)} went back to the card it came from.` : `${money(shown.paid)} for ${shown.people.length === 1 ? "one person" : `${shown.people.length} people`}. The pass is yours to keep.`}</p>
            <div className="flex flex-wrap gap-2">
              <Button icon={<ArrowLeftRight aria-hidden />} onClick={() => pass.current?.turn()}>{turned ? "See the front" : "See the stops"}</Button>
              {shown.state === "coming" && (shown.torn ? <Button icon={<Undo2 aria-hidden />} onClick={() => pass.current?.mend()}>Put the stub back</Button> : <Button icon={<Scissors aria-hidden />} onClick={() => pass.current?.tear()}>Tear off the stub</Button>)}
              <Button onClick={() => onAgain(shown, true)}>Book the way back</Button>
              {shown.state === "coming" ? <Button variant="danger" onClick={() => onRefund(shown)}>Refund {money(shown.paid)}</Button> : <Button onClick={() => onAgain(shown, false)}>Book it again</Button>}
            </div>
          </section>
        )}
        <Tabs
          label="Trips"
          value={tab}
          onValueChange={onTab}
          items={[
            { value: "coming", label: "To come", count: coming.length, content: coming.length ? list(coming, "Trips to come") : <p className="py-4 text-body text-ink-3">Nothing booked. A refunded ticket is under Past, in case you need its reference.</p> },
            { value: "past", label: "Past", count: past.length, content: list(past, "Past trips") },
          ]}
        />
      </div>
    </div>
  );
}

function Row({ ticket, on, onShow }: { ticket: Ticket; on: boolean; onShow: () => void }) {
  const { locale } = useSettings();
  const { journey } = ticket;
  return (
    <li>
      <button type="button" aria-pressed={on} onClick={onShow} className={cn("press-wide focus-ring grid w-full cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-4 rounded-card px-4 py-3 text-start", on ? "raised" : "hover:bg-surface-3")}>
        <span className="text-small text-ink-2">{formatDate(ticket.date, locale, { day: "numeric", month: "short" })}<span className="block text-caption text-ink-3">{ticket.date === now.date ? "Today" : formatDate(ticket.date, locale, { weekday: "long" })}</span></span>
        <span className="min-w-0"><span className="block text-body font-medium text-balance text-ink">{town(journey.from).name} to {town(journey.to).name}</span><span className="block truncate text-small text-ink-3 tabular-nums">{clock(journey.leaves)}–{clock(journey.arrives)}{ticket.seats.length ? `, ${ticket.seats.join(" ")}` : ""}</span></span>
        {ticket.state === "refunded" ? <Badge tone="warn">Refunded</Badge> : <span className="text-body font-medium text-ink tabular-nums">{money(ticket.paid)}</span>}
      </button>
    </li>
  );
}
