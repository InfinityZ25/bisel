import { Button, Segmented, Ticker } from "@bisel/react";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";

const money = (amount: number) => `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

/** Digits turn the way the number went: up when it grows, down when it shrinks. Press quickly and they never lose their place. */
export function Basic() {
  const [balance, setBalance] = useState(1240.5);
  return (
    <div className="grid justify-items-center gap-5">
      <Ticker className="text-[3rem] leading-none font-semibold tracking-[-0.035em] text-ink">{money(balance)}</Ticker>
      <div className="flex gap-2">
        <Button icon={<Minus aria-hidden />} onClick={() => setBalance((now) => Math.max(0, now - 385.25))}>Spend</Button>
        <Button icon={<Plus aria-hidden />} onClick={() => setBalance((now) => now + 1912.75)}>Get paid</Button>
      </div>
    </div>
  );
}

/** Any format works, because it takes the text you'd print. */
export function Formats() {
  const [period, setPeriod] = useState("week");
  const figures = { week: ["38 h 15 min", "€1.870,00", "4 of 9"], month: ["164 h 40 min", "€8.035,50", "17 of 32"], year: ["1,904 h 05 min", "€96.410,25", "212 of 340"] }[period]!;
  return (
    <div className="grid w-full max-w-lg gap-5">
      <Segmented label="Period" value={period} onValueChange={setPeriod} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} />
      <dl className="grid grid-cols-3 gap-4">
        {["At the bench", "Invoiced", "Delivered"].map((name, index) => (
          <div key={name}>
            <dt className="text-small text-ink-3">{name}</dt>
            <dd className="mt-0.5 text-title font-semibold text-ink"><Ticker>{figures[index]}</Ticker></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
