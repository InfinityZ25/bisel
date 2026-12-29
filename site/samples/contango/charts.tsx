import { IconButton, Popover, Segmented, Switch, cn, type PriceChartHandle } from "@bisel/react";
import { Grid2x2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { placeAt, timeAt } from "./canvas.js";
import { useBeat } from "./beat.js";
import { Chart, type Link } from "./chart.js";
import { lengths, type Feed } from "./model/feed.js";
import { boardNow, layoutNow, setBoard, setLayout, useStore, type Linked, type Many } from "./store.js";
import { useTall } from "./tall.js";

const links: { key: keyof Linked; name: string; text: string }[] = [
  { key: "code", name: "The same one", text: "Choose another, and all of them have it" },
  { key: "time", name: "The same stretch", text: "Drag one along, and the others go with it" },
  { key: "cross", name: "One crosshair", text: "Where the hand is on one, on the others too" },
];

type One = { chart: PriceChartHandle; feed: Feed | null };
/** The stretch one of them shows, for another. With longer bars the last of them isn't over yet and is as wide as the rest, so it's counted in bars from the left edge, and not to the moment at the right one. */
function asIn(lead: One, { feed }: One): readonly [from: number, to: number] | null {
  const shown = lead.chart.shown();
  if (!shown || !lead.feed || !feed || lead.feed.interval === feed.interval) return shown;
  const [from, to] = shown.map((moment) => placeAt(lead.feed!.bars, moment));
  return [shown[0], timeAt(feed.bars, placeAt(feed.bars, shown[0]) + (to - from) * (lengths[lead.feed.interval] / lengths[feed.interval]))];
}

/** One chart, two, or four, and what they share. Each number of them is remembered as it was left. */
export function Charts() {
  const many = useStore((state) => boardNow(state).many);
  const slots = useStore((state) => layoutNow(state).slots);
  const linked = useStore((state) => layoutNow(state).linked);
  const active = useStore((state) => boardNow(state).active);
  const all = useRef(new Map<number, One>());
  const latest = useRef({ linked, slots });
  useEffect(() => void (latest.current = { linked, slots }), [linked, slots]);
  /** Whose stretch it is that all of them show: the last one that somebody moved. */
  const leads = useRef(active);
  const align = useCallback(() => {
    if (!latest.current.linked.time) return;
    const lead = all.current.get(leads.current) ?? all.current.values().next().value;
    if (lead) all.current.forEach((other) => {
      const stretch = other !== lead && asIn(lead, other);
      if (stretch) other.chart.show(...stretch, { still: true });
    });
  }, []);
  useBeat(align, { every: 300 });
  // Whatever's different is drawn first, or there's nothing yet to be moved.
  const soon = useCallback(() => void requestAnimationFrame(() => requestAnimationFrame(align)), [align]);
  useEffect(() => {
    leads.current = active;
    align();
  }, [linked.time]);
  /** What one of them tells, done to the others. What they're asked to do they don't tell in turn, so it goes round once. */
  const link = useMemo((): Link => {
    const others = (at: number, tell: (one: One, other: number) => void) => all.current.forEach((one, other) => other !== at && tell(one, other));
    return {
      join: (at, chart, feed) => void (chart ? all.current.set(at, { chart, feed }) : all.current.delete(at)),
      start: (at) => {
        if (!latest.current.linked.time) return null;
        for (const [other, { chart }] of all.current) {
          const stretch = other !== at && chart.shown();
          if (stretch) return stretch;
        }
        return null;
      },
      anew: (at) => {
        if (leads.current === at) leads.current = [...all.current.keys()].find((other) => other !== at) ?? at;
        soon();
      },
      pulled: align,
      view: (at) => {
        leads.current = at;
        align();
      },
      // Another one has other prices, and only the moment is the same.
      point: (at, moment, price) => latest.current.linked.cross && others(at, ({ chart }, other) => chart.point(moment, latest.current.slots[other]?.code === latest.current.slots[at]?.code ? price : null)),
    };
  }, []);
  const lead = useCallback(() => <Layout />, []);
  // All of them have the same room for their figures, so that ten o'clock is over ten o'clock, and as far along beside it.
  const [sides, setSides] = useState<Record<number, number>>({});
  const onSide = useCallback((at: number, wide: number) => setSides((now) => (now[at] === wide ? now : { ...now, [at]: wide })), []);
  const side = many > 1 ? Math.max(0, ...slots.map((_, at) => sides[at] ?? 0)) : 0;
  const host = useRef<HTMLDivElement>(null);
  const wide = useTall(host, 0, "clientWidth");
  useEffect(soon, [side, wide]);
  return (
    <div ref={host} className={cn("grid h-full gap-px bg-line", many === 2 && "grid-cols-2", many === 4 && "grid-cols-2 grid-rows-2")}>
      {slots.map((slot, at) => <Chart key={at} at={at} slot={slot} active={many === 1 || at === active} alone={many === 1} extra={at === 0 ? lead : undefined} link={many > 1 ? link : undefined} side={side} onSide={onSide} />)}
    </div>
  );
}

function Layout() {
  const many = useStore((state) => boardNow(state).many);
  const linked = useStore((state) => layoutNow(state).linked);
  return (
    <Popover label="How many charts" align="start" className="w-72" trigger={<IconButton label="How many charts" size="sm"><Grid2x2 aria-hidden /></IconButton>}>
      <Segmented full size="sm" label="How many charts" value={String(many)} onValueChange={(value) => setBoard((board) => ({ ...board, many: Number(value) as Many, active: 0 }))} options={[{ value: "1", label: "One" }, { value: "2", label: "Two" }, { value: "4", label: "Four" }]} />
      <div className="mt-4 grid gap-3">
        {links.map(({ key, name, text }) => <Switch key={key} disabled={many === 1} checked={linked[key]} onCheckedChange={(on) => setLayout((layout) => ({ ...layout, linked: { ...layout.linked, [key]: on } }))} label={name} description={text} />)}
      </div>
    </Popover>
  );
}
