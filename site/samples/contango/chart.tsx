import { IconButton, Menu, MenuItem, PriceChart, Segmented, cn, type PriceChartHandle, type PriceLine } from "@bisel/react";
import { ChevronDown, MoreHorizontal } from "lucide-react";
import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useBeat, useSeen } from "./beat.js";
import { readAt, showStretch } from "./board.js";
import { floor, onFloor, past, priceOf } from "./floor.js";
import { hitLine } from "./hit.js";
import { linesOf, marksOf, type Quote } from "./lines.js";
import { heldAt, meant } from "./model/account.js";
import { momentOf, secondOf } from "./model/day.js";
import { createFeed, intervals, lengths, type Feed } from "./model/feed.js";
import { instrumentOf, tidy } from "./model/names.js";
import { focus, get, set, setBoard, setSlot, useStore, type Slot } from "./store.js";

const ChartMore = lazy(() => import("./chart-more.js"));
const hours = ["08:00", "16:30"] as const;
const now = () => momentOf(floor.market.day.index, floor.market.time);

/** How charts beside one another keep up with one another. */
export type Link = {
  join: (at: number, chart: PriceChartHandle | null, feed: Feed | null) => void;
  /** What the others show, for one that's only now drawn. */
  start: (at: number) => readonly [from: number, to: number] | null;
  /** One has other bars than it had, so it goes by the others and not they by it. */
  anew: (at: number) => void;
  /** Time has gone on in one of them. */
  pulled: () => void;
  view: (at: number, from: number, to: number) => void;
  point: (at: number, moment: number | null, price: number | null) => void;
};

/** So many of the last bars, with a little air after them. */
const lastOf = (feed: Feed | null, many: number): readonly [number, number] | null => {
  if (!feed) return null;
  const { time, length } = feed.bars;
  const long = lengths[feed.interval] * 1000;
  return [time[Math.max(0, length - many)] - long / 2, time[length - 1] + long * many * 0.06];
};

type ChartProps = { at: number; slot: Slot; active: boolean; /** The only one: with everything round it. */ alone: boolean; extra?: () => ReactNode; link?: Link; /** The room for the figures at the side, the same in charts over one another. */ side?: number; onSide?: (at: number, wide: number) => void; /** Under a thumb, without what's round it. */ plain?: boolean };
export const Chart = memo(function Chart({ at, slot, active, alone, extra, link, side, onSide, plain = false }: ChartProps) {
  const { code, interval } = slot;
  const instrument = instrumentOf(code);
  const { index, decimals, name } = instrument;
  const ready = useStore((state) => state.caught >= 1);
  const day = useStore((state) => state.day);
  const looking = useStore((state) => state.looking);
  const account = useStore((state) => state.account);
  const alerts = useStore((state) => state.alerts);
  const draft = useStore((state) => state.draft);
  const typed = useStore((state) => state.typed);
  const drawings = useStore((state) => state.drawings[code]);
  const frame = useRef<HTMLDivElement>(null);
  const chart = useRef<PriceChartHandle>(null);
  const feed = useMemo<Feed | null>(() => (ready ? createFeed(floor.market, past, index, interval) : null), [ready, index, interval]);

  useBeat(() => {
    if (feed?.pull()) link?.pulled();
  }, { every: alone || active ? 80 : 160, heavy: true, within: frame });
  useEffect(() => feed?.look(looking), [feed, looking]);
  useEffect(() => link?.anew(at), [interval, link]);
  // Only what has a line has to know the price for its label.
  const quote = useSeen((): Quote => {
    const { account, draft, typed } = get();
    if (![...account.positions, ...account.orders, draft, typed].some((each) => each?.code === code)) return { last: 0, bid: 0, ask: 0 };
    const { bid, ask } = floor.market.laneAt(index);
    const price = (ticks: number) => tidy(instrument, ticks * instrument.tick);
    return { last: priceOf(code), bid: price(bid), ask: price(ask) };
  }, 500, [code, account, looking, typed]);
  const told = useSeen(() => floor.market.day.news.filter((item) => item.at <= floor.market.time).length, 400, [looking]);
  const marks = useMemo(() => marksOf({ code, account, day, news: floor.market.day.news, until: floor.market.time, interval }), [code, account.trips, day, told, looking, interval]);

  const [more, setMore] = useState(false);
  const [held, setHeld] = useState<{ id: string; price: number } | null>(null);
  const lines = useMemo(() => {
    if (looking === null) return linesOf({ code, account, alerts, draft: meant(account, draft), typed, now: quote, held });
    // What was held then, and nothing that was only asked for since.
    return linesOf({ code, account: { ...account, positions: heldAt(account, [day, looking]), orders: [] }, alerts: [], draft: { ...draft, code: "" }, now: quote });
  }, [code, account, alerts, draft, typed, quote, held, looking]);
  const move = (next: PriceLine[]) => {
    const moved = next.find((line, which) => line.price !== lines[which]?.price);
    if (moved) setHeld({ id: moved.id, price: tidy(instrument, moved.price) });
  };
  const drop = (line: PriceLine) => {
    setHeld(null);
    const [kind, id] = line.id.split(":");
    const to = tidy(instrument, line.price);
    if (kind === "draft") set((state) => ({ draft: { ...state.draft, [id]: to } }));
    else if (kind === "alert") set((state) => ({ alerts: state.alerts.map((alert) => (alert.id === id ? { ...alert, price: to } : alert)) }));
    else floor.broker?.amend(id, { [kind === "order" ? "price" : kind]: to });
  };
  useEffect(() => onFloor((happened) => {
    if (happened.kind === "fill" && happened.fill.code === code) hitLine(frame.current, `order:${happened.order.id}`, happened.fill.side);
  }), [code]);
  // News that's pointed at brings its bars into view, on the chart that has the keys.
  useEffect(() => (active ? showStretch.listen((from, to) => chart.current?.show(from, to)) : undefined), [active]);

  // One hairline for this and for the picture of its orders.
  useEffect(() => readAt.listen((from, of, moment, price) => {
    if (from === "depth" && of === code) chart.current?.point(moment, price);
  }), [code]);

  const wake = () => {
    if (!active) setBoard((board) => ({ ...board, active: at }));
    if (get().focus !== code) focus(code);
  };
  const lead = (
    <span className={cn("flex min-w-0 items-center gap-1", plain && "w-full *:first:flex-1")}>
      {!plain && <button type="button" onClick={() => { wake(); set({ open: "command" }); }} title="Another one" aria-label={`${code}: choose another`} className="focus-ring flex h-control-sm min-w-0 cursor-pointer items-center gap-1 rounded-control px-2 text-small font-semibold text-ink hover:bg-surface-3 touch:h-11">
        {code}<ChevronDown aria-hidden className="size-3.5 text-ink-3" />
      </button>}
      {alone && <Segmented size="sm" full={plain} className={plain ? "contango-lengths" : "@max-[40rem]:hidden"} label="How long a bar is" value={interval} onValueChange={(next) => setSlot(at, { interval: next })} options={intervals.map((each) => ({ value: each, label: each }))} />}
      {!plain && (
        <Menu label="How long a bar is" align="start" trigger={<button type="button" aria-label={`${interval}: how long a bar is`} className={cn(alone && "@min-[40rem]:hidden", "focus-ring flex h-control-sm cursor-pointer items-center gap-0.5 rounded-control px-1.5 text-small text-ink-2 tabular-nums hover:bg-surface-3 touch:h-11")}>{interval}<ChevronDown aria-hidden className="size-3.5 text-ink-3" /></button>}>
          {intervals.map((each) => <MenuItem key={each} checked={each === interval} onSelect={() => setSlot(at, { interval: each })}>{each}</MenuItem>)}
        </Menu>
      )}
      {plain && <IconButton label="How the chart is drawn" onClick={() => setMore(true)}><MoreHorizontal aria-hidden /></IconButton>}
      {extra?.()}
    </span>
  );
  return (
    <div ref={frame} data-chart={at} data-active={(active && !alone) || undefined} onPointerDownCapture={wake} onFocusCapture={wake} className={cn("contango-chart @container relative isolate h-full min-h-0 min-w-0 bg-surface px-2 pt-1", alone ? "pb-0.5" : "pb-1")}>
      <PriceChart
        key={code}
        ref={(handle) => {
          chart.current = handle;
          link?.join(at, handle, feed);
        }}
        label={name}
        height="fill"
        bars={feed?.bars ?? null}
        decimals={decimals}
        look={slot.look}
        onLookChange={(look) => setSlot(at, { look })}
        scale={slot.scale}
        onScaleChange={(scale) => setSlot(at, { scale })}
        indicators={slot.indicators}
        onIndicatorsChange={(indicators) => setSlot(at, { indicators })}
        marks={marks}
        lines={lines}
        onLinesChange={move}
        onLineCommit={drop}
        onView={(from, to) => link?.view(at, from, to)}
        onPoint={(moment, price) => {
          link?.point(at, moment, price);
          readAt("chart", code, moment, price);
        }}
        side={side}
        onSide={onSide && ((wide) => onSide(at, wide))}
        hours={interval === "1D" ? undefined : hours}
        live={looking === null ? now : false}
        // To go back on one chart is to go back everywhere. A bar that begins at that very moment hadn't happened yet.
        replay={looking === null ? null : momentOf(day, looking) - 1}
        onReplayChange={(until) => floor.look(until === null ? null : secondOf(day, until) + lengths[interval], interval === "10s" ? 10 : 60)}
        start={link ? () => link.start(at) ?? lastOf(feed, 90) : 150}
        onEarlier={() => feed?.earlier()}
        tools={!plain && alone}
        controls={!plain && alone}
        lead={lead}
        drawings={drawings ?? []}
        onDrawingsChange={(next) => set((state) => ({ drawings: { ...state.drawings, [code]: next } }))}
      />
      {more && <Suspense><ChartMore at={at} slot={slot} code={code} bars={feed?.bars ?? null} onClose={() => setMore(false)} /></Suspense>}
    </div>
  );
});
