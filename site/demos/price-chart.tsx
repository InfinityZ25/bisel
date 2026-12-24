import { Button, Card, ChartHeader, PriceChart, Segmented, bars, type Bars, type Indicator, type PriceChartHandle, type PriceLine, type PriceLook, type PriceMark } from "bisel";
import { useEffect, useRef, useState } from "react";

import { daily, hourly, minutes, morning, others, part, tape, weekly } from "./data/market.js";

const MINUTE = 60_000;
const DAY = 86_400_000;

/** All it needs is the bars. Drag to go along, hold Ctrl or Cmd and scroll to get closer, and pull the figures at the side to stretch them. Press those twice and they fit again. */
export function Plain() {
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <PriceChart label="Quillmarsh Timber" bars={daily()} />
    </Card>
  );
}

const looks = [["candles", "Candles"], ["hollow", "Hollow"], ["averaged", "Heikin-Ashi"], ["bars", "Bars"], ["line", "Line"], ["area", "Area"], ["baseline", "Baseline"]] as const;

/** Seven ways to draw the same prices. Up is an outline with a little inside and down is solid, so nobody has to see green from red. */
export function Looks() {
  const [look, setLook] = useState<PriceLook>("candles");
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <Segmented label="Drawn as" value={look} onValueChange={setLook} options={looks.map(([value, label]) => ({ value, label }))} className="mb-4 max-w-full overflow-x-auto" />
      <PriceChart label="Vantry & Loom" bars={others()[1].bars} look={look} height={340} />
    </Card>
  );
}

const middle: Indicator = { name: "Middle of a month", over: true, kind: (all, index) => (index < 20 ? Number.NaN : (Math.max(...all.high.subarray(index - 20, index + 1)) + Math.min(...all.low.subarray(index - 20, index + 1))) / 2) };

/** Indicators are plain data, and one of your own is a function. Press a name to set it, pull the line between two parts, and move them up and down. */
export function Worked() {
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <PriceChart
        label="Ombrel Water"
        bars={others()[0].bars}
        height={600}
        defaultIndicators={[{ kind: "bollinger" }, { kind: "ema", length: 50 }, middle, { kind: "rsi" }, { kind: "macd" }]}
      />
    </Card>
  );
}

/** Prices that keep coming. The last bar moves with every trade, its tag counts down to the close, and the average is brought up to date without starting again. The order, the stop and the alert are dragged up and down, and the alert says when it’s been reached. */
export function Live() {
  const [live] = useState(() => {
    const source = morning();
    const last = source.close[source.length - 1];
    const now = { at: source.time[source.length - 1] + 3 * MINUTE };
    return { source, last, now, next: tape(source, 5 * MINUTE, { trades: 40, wild: 0.0035 }) };
  });
  const [lines, setLines] = useState<PriceLine[]>([
    { id: "sell", kind: "order", label: "Sell 400", price: Number((live.last * 1.022).toFixed(2)) },
    { id: "alert", kind: "alert", label: "Tell me", price: Number((live.last * 1.006).toFixed(2)) },
    { id: "stop", kind: "stop", label: "Stop", price: Number((live.last * 0.982).toFixed(2)) },
  ]);
  const [said, setSaid] = useState("Waiting for the price to get to the alert");
  const [running, setRunning] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting));
    seen.observe(frame.current!);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!running) return;
    const trade = setInterval(() => {
      const bar = live.next();
      live.now.at = Math.max(live.now.at + 700, bar.time);
      live.source.update(bar);
    }, 700);
    return () => clearInterval(trade);
  }, [running, live]);
  return (
    <Card ref={frame} flush className="w-full p-3 sm:p-5">
      <ChartHeader title="Tessaline Glass, five minutes" value={said} />
      <PriceChart
        label="Tessaline Glass"
        bars={live.source}
        live={() => live.now.at}
        hours={["08:30", "16:00"]}
        defaultIndicators={[{ kind: "vwap" }]}
        marks={[{ at: live.source.time[live.source.length - 27], kind: "buy", label: "Bought 400", price: live.source.low[live.source.length - 27] }]}
        lines={lines}
        onLinesChange={setLines}
        onCross={(line, price) => line.kind === "alert" && setSaid(`It got to ${line.price.toFixed(2)}, and is at ${price.toFixed(2)}`)}
      />
    </Card>
  );
}

/** What each has done since the left edge. Drag, and everything is counted again from there. */
export function Compared() {
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <PriceChart label="Quillmarsh Timber" bars={daily()} look="line" compare={others()} volume={false} height={360} start={[Date.UTC(2026, 0, 1), Date.UTC(2026, 11, 1)]} spans={[{ label: "3M", long: 91 * DAY }, { label: "1Y", long: 365 * DAY }, { label: "3Y", long: 1096 * DAY }, { label: "All", long: 2200 * DAY }]} />
    </Card>
  );
}

/** Half a million bars, a minute each. Only the last few thousand are here at first. The rest are fetched as you go back, and nothing under your hand moves. */
export function Long() {
  const [source, setSource] = useState<Bars | null>(null);
  const whole = useRef<ReturnType<typeof minutes> | null>(null);
  const from = useRef(0);
  const [here, setHere] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      whole.current = minutes();
      from.current = whole.current.close.length - 5000;
      setSource(bars(part(whole.current, from.current)));
      setHere(5000);
    }, 60);
    return () => clearTimeout(timer);
  }, []);
  const earlier = (count: number) => {
    if (!source || !whole.current || !from.current) return;
    const start = Math.max(0, from.current - count);
    source.prepend(part(whole.current, start, from.current));
    from.current = start;
    setHere(source.length);
  };
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <ChartHeader title="Vantry & Loom, by the minute" value={`${here.toLocaleString("en")} bars here`} actions={<Button size="sm" disabled={!source || here > 500_000} onClick={() => earlier(1e6)}>Fetch all of it</Button>} />
      <PriceChart label="Vantry & Loom" bars={source} onEarlier={() => new Promise<void>((done) => setTimeout(() => { earlier(20_000); done(); }, 300))} />
    </Card>
  );
}

/** Two charts that go together, by the day and by the hour, with one crosshair. Drag either of them: what a hand does to one, the other is asked to do as well. */
export function Linked() {
  const [days, hours] = [useRef<PriceChartHandle>(null), useRef<PriceChartHandle>(null)];
  // As much room for the figures in both, so a day is right under itself.
  const [side, setSide] = useState(0);
  const wider = (wide: number) => setSide((most) => Math.max(most, wide));
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <PriceChart ref={days} label="Quillmarsh Timber, daily" bars={daily()} height={260} volume={false} controls={false} start={64} side={side} onSide={wider} onView={(from, to) => hours.current?.show(from, to, { still: true })} onPoint={(at, price) => hours.current?.point(at, price)} />
      <PriceChart ref={hours} label="Quillmarsh Timber, hourly" bars={hourly()} height={260} look="area" volume={false} controls={false} className="mt-4" side={side} onSide={wider} start={() => days.current?.shown()} onView={(from, to) => days.current?.show(from, to, { still: true })} onPoint={(at, price) => days.current?.point(at, price)} />
    </Card>
  );
}

/** What it closed at that day. */
const paid = (at: number) => daily().close[daily().before(at)];
const happened: PriceMark[] = [
  { at: Date.UTC(2026, 6, 28), kind: "buy", label: "Bought 120", price: paid(Date.UTC(2026, 6, 28)) },
  { at: Date.UTC(2026, 7, 13), kind: "figures", label: "Second quarter", text: "Sold more board and less beam than anybody thought" },
  { at: Date.UTC(2026, 8, 9), kind: "news", label: "A second mill at Quillmarsh", text: "To be sawing by the spring" },
  { at: Date.UTC(2026, 9, 6), kind: "dividend", label: "0.42 a share" },
  { at: Date.UTC(2026, 9, 8), kind: "sell", label: "Sold 60", price: paid(Date.UTC(2026, 9, 8)) },
];
const each: Record<string, () => Bars> = { "1h": hourly, "1D": daily, "1W": weekly };

/** Everything at once. Draw with the tools at the side, or hold Alt and press T, H or F; choose what’s drawn to colour it, lock it or copy it, and Ctrl or Cmd Z takes it back. Add indicators, or go back to a day in August and play it again. What you draw stays at its price and its moment, from hours to weeks. */
export function Terminal() {
  const [step, setStep] = useState<string>("1D");
  return (
    <Card flush className="w-full p-3 sm:p-5">
      <PriceChart
        tools
        label="Quillmarsh Timber"
        bars={each[step]()}
        height={620}
        lead={<Segmented size="sm" label="How long a bar is" value={step} onValueChange={setStep} options={Object.keys(each).map((value) => ({ value, label: value }))} className="me-1" />}
        defaultIndicators={[{ kind: "ema", length: 20 }, { kind: "ema", length: 50 }, { kind: "rsi" }]}
        defaultDrawings={[
          { id: "rise", kind: "channel", color: 0, points: [{ at: Date.UTC(2026, 8, 2), price: 206 }, { at: Date.UTC(2026, 9, 7), price: 256 }, { at: Date.UTC(2026, 9, 7), price: 274 }] },
          { id: "floor", kind: "ray", color: 5, dash: true, points: [{ at: Date.UTC(2026, 9, 9), price: 240 }, { at: Date.UTC(2026, 9, 30), price: 240 }] },
        ]}
        defaultLines={[{ id: "stop", kind: "stop", label: "Stop", price: 205 }]}
        marks={happened}
        magnet
        spans={[{ label: "1M", long: 31 * DAY }, { label: "3M", long: 91 * DAY }, { label: "1Y", long: 365 * DAY }, { label: "5Y", long: 1826 * DAY }]}
      />
    </Card>
  );
}
