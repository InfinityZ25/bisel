import { EmptyState, IconButton, PriceChart, Textarea, cn, type PriceLine } from "@bisel/react";
import { ChevronLeft, NotebookPen } from "lucide-react";
import { useMemo, useState } from "react";

import { Gain, Heads } from "./bits.js";
import { floor, marketOf, past } from "./floor.js";
import { sayCount, sayGain, sayMoney, type Trip } from "./model/account.js";
import { momentOf, sayDay, sayTime, SECONDS } from "./model/day.js";
import { createFeed } from "./model/feed.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { marksOf } from "./lines.js";
import { set, useStore } from "./store.js";

/** How long from one to the other, in words. */
function sayLong([day, from]: Trip["opened"], to: Trip["opened"]): string {
  const seconds = (to[0] - day) * SECONDS + to[1] - from;
  const nights = to[0] - day;
  if (nights) return `${nights} night${nights > 1 ? "s" : ""}`;
  return seconds < 90 ? `${Math.round(seconds)} s` : seconds < 5400 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1)} h`;
}
/** What was made for every one that was put at risk. */
const timesRisk = (trip: Trip) => {
  const risked = trip.stop === undefined ? 0 : Math.abs(trip.entry - trip.stop) * trip.quantity;
  return risked ? trip.profit / risked : null;
};

/** Every trade from flat to flat, afterwards: how it went, on its own chart, and what you thought of it. */
export function Journal() {
  const trips = useStore((state) => state.account.trips);
  const open = useStore((state) => state.trip);
  const trip = trips.find(({ id }) => id === open);
  const done = trips.filter(({ closed }) => closed);
  if (trip) return <One trip={trip} />;
  if (!trips.length) return <div className="flex h-full items-center justify-center overflow-y-auto"><EmptyState size="sm" icon={<NotebookPen />} title="Nothing to look back on">Every trade is written up here once it’s over: its chart, how far it went both ways, and room for what you were thinking.</EmptyState></div>;
  const won = done.filter(({ profit }) => profit > 0);
  const mean = (all: Trip[]) => (all.length ? all.reduce((sum, { profit }) => sum + profit, 0) / all.length : 0);
  return (
    <div className="@container flex h-full flex-col text-small">
      {done.length > 0 && (
        <p className="flex shrink-0 flex-wrap gap-x-4 border-b border-line bg-surface-2 px-3 py-1.5 text-ink-2 tabular-nums">
          <span><b className="font-medium text-ink">{won.length} of {done.length}</b> made money</span>
          <span>A good one made <Gain value={1}>{sayMoney(mean(won), false)}</Gain>, a bad one lost <Gain value={-1}>{sayMoney(Math.abs(mean(done.filter(({ profit }) => profit <= 0))), false)}</Gain></span>
          <span>Fees came to {sayMoney(trips.reduce((sum, { fees }) => sum + fees, 0), false)}</span>
        </p>
      )}
      <Heads><span className="flex-1">Trade</span><span className="w-24 @max-md:hidden">When</span><span className="w-20 text-end @max-lg:hidden">Held</span><span className="w-24 text-end">Made</span></Heads>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {trips.toReversed().map((each) => (
          <li key={each.id} className="border-b border-line">
            <button type="button" onClick={() => set({ trip: each.id })} className="focus-ring-inset flex h-9 w-full cursor-pointer items-center px-2.5 text-start tabular-nums hover:bg-ink/4 touch:h-13">
              <span className="min-w-0 flex-1 truncate"><span className="font-medium">{each.code}</span> <span className="text-ink-2">{each.side > 0 ? "bought" : "sold"} {sayCount(each.quantity)}</span>{each.note && <span className="text-ink-3">. {each.note}</span>}</span>
              <span className="w-24 text-ink-3 @max-md:hidden">{sayDay(each.opened[0], true)}, {sayTime(each.opened[1])}</span>
              <span className="w-20 text-end text-ink-3 @max-lg:hidden">{each.closed ? sayLong(each.opened, each.closed) : "still"}</span>
              <span className="w-24 text-end">{each.closed ? <Gain value={each.profit} className="font-medium">{sayGain(each.profit)}</Gain> : <span className="text-ink-3">open</span>}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function One({ trip }: { trip: Trip }) {
  const { code, opened, closed, fills, entry, exit, profit, best, worst, stop, side, quantity } = trip;
  const { index, decimals, name } = instrumentOf(code);
  const account = useStore((state) => state.account);
  const today = useStore((state) => state.day);
  const [note, setNote] = useState(trip.note ?? "");
  const day = closed?.[0] ?? opened[0];
  // The day it was over on is run once more, up to its end, if it isn't today.
  const { bars, marks } = useMemo(() => {
    const market = marketOf(day, code);
    return { bars: createFeed(market, past, index, "1m").bars, marks: marksOf({ code, account: { ...account, trips: [trip] }, day, news: market.day.news, until: day === today ? floor.market.clock : SECONDS, interval: "1m" }) };
  }, [trip.id, closed?.[1], day]);
  const range = useMemo((): [number, number] => {
    const [from, to] = [momentOf(...opened), closed ? momentOf(...closed) : momentOf(today, floor.market.clock)];
    const air = Math.max(900_000, (to - from) * 0.35);
    return [from - air, to + air];
  }, [trip.id]);
  const lines: PriceLine[] = [
    { id: "in", price: Number(entry.toFixed(decimals)), label: "In", kind: "level", fixed: true, away: false },
    ...(exit === undefined ? [] : [{ id: "out", price: Number(exit.toFixed(decimals)), label: "Out", kind: "order" as const, fixed: true, away: false }]),
    ...(stop === undefined ? [] : [{ id: "stop", price: stop, label: "The stop, at first", kind: "stop" as const, fixed: true, away: false }]),
  ];
  const times = timesRisk(trip);
  return (
    <div className="@container flex h-full flex-col">
      <header className="flex h-9 shrink-0 items-center gap-1.5 border-b border-line ps-1 pe-3 text-small">
        <IconButton size="sm" label="All of them" onClick={() => set({ trip: null })}><ChevronLeft aria-hidden /></IconButton>
        <span className="min-w-0 flex-1 truncate"><span className="font-medium">{name}</span> <span className="text-ink-3">{sayDay(opened[0], true)}, {sayTime(opened[1])}{closed ? `, ${sayLong(opened, closed)}` : ""}</span></span>
        <Gain value={profit} className="font-semibold">{sayGain(profit)}</Gain>
      </header>
      <div className="flex min-h-0 flex-1 @max-xl:flex-col @max-xl:overflow-y-auto">
        <div className="min-h-44 min-w-0 flex-1 px-2 pt-1"><PriceChart height="fill" label={`${name}, the trade`} bars={bars} decimals={decimals} marks={marks} lines={lines} start={range} controls={false} hours={["08:00", "16:30"]} volume={false} /></div>
        <div className={cn("shrink-0 space-y-2.5 border-line p-3 text-small @xl:w-64 @xl:overflow-y-auto @xl:border-s", "@max-xl:border-t")}>
          <dl className="grid grid-cols-[1fr_auto] gap-y-0.5 tabular-nums">
            <dt className="text-ink-3">{side > 0 ? "Bought" : "Sold"}</dt><dd>{sayCount(quantity)} at {sayPrice(entry, decimals)}</dd>
            {exit !== undefined && <><dt className="text-ink-3">{side > 0 ? "Sold" : "Bought back"}</dt><dd>{sayPrice(exit, decimals)}</dd></>}
            <dt className="text-ink-3">Furthest up</dt><dd><Gain value={best}>{sayGain(best, false)}</Gain></dd>
            <dt className="text-ink-3">Furthest down</dt><dd><Gain value={worst}>{sayGain(worst, false)}</Gain></dd>
            {times !== null && <><dt className="text-ink-3">For each one risked</dt><dd><Gain value={times}>{times > 0 ? "+" : "−"}{Math.abs(times).toFixed(1)}</Gain></dd></>}
            {fills.length > 2 && <><dt className="text-ink-3">In so many pieces</dt><dd>{fills.length}</dd></>}
          </dl>
          <Textarea aria-label="What you were thinking" rows={3} placeholder="What were you thinking? In a week you won’t know." value={note} onChange={(event) => setNote(event.target.value)} onBlur={() => floor.broker?.note(trip.id, note.trim())} />
        </div>
      </div>
    </div>
  );
}
