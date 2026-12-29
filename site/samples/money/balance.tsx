import { Carousel, LineChart, Segmented, Ticker } from "@bisel/react";
import { useMemo, useState, type ReactNode } from "react";

import { accounts, balanceOf, balancesOn, daysOf, periods, type AccountId, type Payment, type Period } from "./data.js";
import { useDay, useMoney } from "./money.js";

export type BalanceProps = {
  payments: Payment[];
  account: AccountId;
  onAccount: (account: AccountId) => void;
  /** Beside the figure: the one thing most people came to do. */
  action: ReactNode;
};

/**
 * What there is, and how it got there. The figure is what the line says at the
 * place being read, so there's no need for a second one beside the pointer.
 */
export function Balance({ payments, account, onAccount, action }: BalanceProps) {
  const money = useMoney();
  const day = useDay();
  const [period, setPeriod] = useState<Period>("month");
  const [reading, setReading] = useState<{ at: number; from: number | null } | null>(null);
  const at = accounts.findIndex((each) => each.id === account);
  const days = daysOf(period);
  const lines = useMemo(() => Object.fromEntries(accounts.map(({ id }) => [id, balancesOn(payments, id, daysOf(period))])) as Record<AccountId, number[]>, [payments, period]);
  const line = lines[account];
  const data = useMemo(() => days.map((date, index) => ({ label: day.short(date), values: [line[index] / 100] })), [line, day]);

  const words = (id: AccountId) => {
    const own = lines[id];
    if (id === account && reading) {
      const [from, to] = reading.from === null ? [reading.at, reading.at] : [Math.min(reading.from, reading.at), Math.max(reading.from, reading.at)];
      return from === to ? { figure: money(own[to]), note: day.near(days[to]) } : { figure: money.signed(own[to] - own[from]), note: `${day.short(days[from])} to ${day.short(days[to])}` };
    }
    const now = balanceOf(payments, id);
    const change = now - own[0];
    const { ago } = periods.find((each) => each.value === period)!;
    return { figure: money(now), note: change === 0 ? `The same as ${ago}` : `${money(Math.abs(change))} ${change > 0 ? "more" : "less"} than ${ago}` };
  };

  return (
    <section aria-labelledby="tern-balance">
      <h2 id="tern-balance" className="sr-only">Balance</h2>
      <div className="flex gap-4 max-sm:flex-col sm:items-center">
        <Carousel label="Accounts" value={at} onValueChange={(index) => onAccount(accounts[index].id)} width="100%" controls={false} className="tern-accounts min-w-0 flex-1">
          {accounts.map(({ id }) => {
            const { figure, note } = words(id);
            return (
              <div key={id} aria-hidden={id !== account || undefined} className="cursor-grab select-none">
                <p className="tern-figure font-semibold text-ink"><Ticker>{figure}</Ticker></p>
                <p className="truncate text-body text-ink-2 tabular-nums">{note}</p>
              </div>
            );
          })}
        </Carousel>
        <div className="shrink-0">{action}</div>
      </div>
      <LineChart
        label={`${accounts[at].name}, ${periods.find((each) => each.value === period)!.name.toLowerCase()}`}
        series={[{ name: "Balance" }]}
        data={data}
        height={200}
        format={(value) => money.short(Math.round(value * 100))}
        card={false}
        onRead={setReading}
        className="mt-6"
      />
      <Segmented label="How far back" size="sm" value={period} onValueChange={setPeriod} options={periods.map(({ value, label }) => ({ value, label }))} className="mt-4" />
    </section>
  );
}
