import { Button, Dialog, Segmented, Switch, type Bars, type Indicator, type PriceLook } from "@bisel/react";
import { ChevronLeft, Table2 } from "lucide-react";
import { useState } from "react";

import { PlotTable } from "./canvas.js";
import { sayCount } from "./model/account.js";
import type { Interval } from "./model/feed.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { setSlot, type Slot } from "./store.js";

const looks: { value: PriceLook; label: string }[] = [{ value: "candles", label: "Candles" }, { value: "bars", label: "Bars" }, { value: "line", label: "Line" }, { value: "area", label: "Area" }];
/** What's worked out from the prices, and what it's good for. */
const studies: { name: string; about: string; one: Indicator }[] = [
  { name: "The day’s average", about: "What was paid on average since eight, by how much was traded", one: { kind: "vwap", width: 0 } },
  { name: "Average of 50 bars", about: "Where it’s heading, without the jitter", one: { kind: "ema", length: 50 } },
  { name: "How far is usual", about: "Two spreads round an average of 20", one: { kind: "bollinger" } },
  { name: "Traded at each price", about: "Where most of it changed hands", one: { kind: "profile" } },
  { name: "How hard it’s pushed", about: "RSI, in a part of its own under the prices", one: { kind: "rsi" } },
  { name: "Two averages apart", about: "MACD, in a part of its own", one: { kind: "macd" } },
];

/** On a phone, what's round the chart at a desk: how it's drawn, on what scale, what's worked out, and all its figures. */
export default function ChartMore({ at, slot, code, bars, onClose }: { at: number; slot: Slot; code: string; bars: Bars | null; onClose: () => void }) {
  const [figures, setFigures] = useState(false);
  const { name, decimals } = instrumentOf(code);
  const { indicators, look, scale, interval } = slot;
  const put = (one: Indicator, on: boolean) => setSlot(at, { indicators: on ? [...indicators, one] : indicators.filter(({ kind }) => kind !== one.kind) });
  if (figures && bars) return (
    <Dialog open sheet title={`${name}, bar by bar`} description="The newest first." onClose={onClose} actions={<><Button onClick={() => setFigures(false)}><ChevronLeft aria-hidden />Back</Button><Button variant="primary" onClick={onClose}>Done</Button></>}>
      <PlotTable
        label={`${name}, ${interval}`}
        columns={["When", "Open", "High", "Low", "Close", "Traded"]}
        count={bars.length}
        height={380}
        row={(row) => {
          const which = bars.length - 1 - row;
          const say = (value: number) => sayPrice(value, decimals);
          return [whenOf(bars.time[which], interval), say(bars.open[which]), say(bars.high[which]), say(bars.low[which]), say(bars.close[which]), sayCount(bars.volume[which])];
        }}
      />
    </Dialog>
  );
  return (
    <Dialog open sheet title="The chart" onClose={onClose} actions={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <div className="grid gap-5">
        <Segmented full label="How it’s drawn" value={look} onValueChange={(next) => setSlot(at, { look: next })} options={looks} />
        <Segmented full label="On what scale" value={scale} onValueChange={(next) => setSlot(at, { scale: next })} options={[{ value: "linear", label: "Prices" }, { value: "percent", label: "Per cents" }, { value: "log", label: "Log" }]} />
        <div className="grid gap-4">
          {studies.map(({ name, about, one }) => <Switch key={name} end label={name} description={about} checked={indicators.some(({ kind }) => kind === one.kind)} onCheckedChange={(on) => put(one, on)} />)}
        </div>
        <Button disabled={!bars} onClick={() => setFigures(true)}><Table2 aria-hidden />Figures</Button>
      </div>
    </Dialog>
  );
}
const dates = { day: "numeric", month: "short", timeZone: "UTC" } as const;
const whens = {
  day: new Intl.DateTimeFormat("en-GB", { ...dates, year: "numeric" }),
  minute: new Intl.DateTimeFormat("en-GB", { ...dates, hour: "2-digit", minute: "2-digit" }),
  second: new Intl.DateTimeFormat("en-GB", { ...dates, hour: "2-digit", minute: "2-digit", second: "2-digit" }),
};
const whenOf = (moment: number, interval: Interval) => whens[interval === "1D" ? "day" : interval === "10s" ? "second" : "minute"].format(moment);
