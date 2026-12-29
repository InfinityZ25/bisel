import { EmptyState, IconButton, Meter, Rearrange, Swap, Ticker, cn } from "@bisel/react";
import { ChevronLeft, ChevronRight, Leaf } from "lucide-react";
import { useState } from "react";

import { TODAY, categories, monthOf, yours, type CategoryId, type Payment } from "./data.js";
import { icons } from "./icons.js";
import { useDay, useMoney } from "./money.js";

const months = Array.from({ length: 12 }, (_, index) => {
  const at = Number(TODAY.slice(0, 4)) * 12 + Number(TODAY.slice(5, 7)) - 1 - (11 - index);
  return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`;
});

export type SpendingProps = {
  /** One account's. */
  payments: Payment[];
  chosen: { category: CategoryId | ""; month: string };
  onChoose: (category: CategoryId | "", month: string) => void;
};

/** Where a month went, largest first. Pressing one shows its payments. */
export function Spending({ payments, chosen, onChoose }: SpendingProps) {
  const money = useMoney();
  const day = useDay();
  const [{ at, way }, setAt] = useState<{ at: number; way: 1 | 0 | -1 }>({ at: months.length - 1, way: 0 });
  const month = months[at];
  const own = payments.filter((each) => monthOf(each.date) === month);
  const rows = categories.filter((each) => each.spent).map(({ id, name }) => ({ id, name, amount: own.filter((each) => each.category === id).reduce((sum, each) => sum + yours(each), 0) })).filter((row) => row.amount > 0).sort((a, b) => b.amount - a.amount);
  const most = rows[0]?.amount ?? 1;
  const go = (by: 1 | -1) => {
    const next = Math.max(0, Math.min(months.length - 1, at + by));
    setAt({ at: next, way: by });
    if (chosen.month) onChoose(chosen.category, months[next]);
  };
  return (
    <div>
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <p className="text-heading font-semibold text-ink tabular-nums"><Ticker>{money(rows.reduce((sum, row) => sum + row.amount, 0))}</Ticker></p>
          <p className="text-small text-ink-3"><Swap as="span" id={month} direction={way}>{at === months.length - 1 ? `${day.month(month)} so far` : day.month(month)}</Swap></p>
        </div>
        <IconButton label="The month before" tip={false} disabled={at === 0} onClick={() => go(-1)}><ChevronLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
        <IconButton label="The month after" tip={false} disabled={at === months.length - 1} onClick={() => go(1)} className="-me-2"><ChevronRight aria-hidden className="rtl:-scale-x-100" /></IconButton>
      </div>
      <Rearrange as="ul" className="-mx-2 mt-2">
        {rows.map((row) => {
          const on = chosen.category === row.id && chosen.month === month;
          return (
            <li key={row.id}>
              <button type="button" aria-pressed={on} aria-label={`${row.name}, ${money(row.amount)}`} onClick={() => (on ? onChoose("", "") : onChoose(row.id, month))} className={cn("press-wide focus-ring-inset grid w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-item px-2 py-2 text-start", on ? "bg-accent-soft" : "hover:bg-surface-3/60")}>
                <span className={cn("[&_svg]:size-4.5", on ? "text-accent-ink" : "text-ink-3")}>{icons[row.id]}</span>
                <span className="flex min-w-0 items-baseline justify-between gap-3 text-body"><span className={cn("min-w-0 truncate", on ? "font-medium text-accent-ink" : "text-ink")}>{row.name}</span><span className="font-medium text-ink tabular-nums"><Ticker>{money(row.amount)}</Ticker></span></span>
                <Meter label={row.name} value={row.amount} max={most} tone={chosen.category && !on ? "muted" : "accent"} format={money} className="col-start-2" />
              </button>
            </li>
          );
        })}
      </Rearrange>
      {!rows.length && <EmptyState size="sm" icon={<Leaf aria-hidden />} title="Nothing spent">{payments.some((each) => each.pot) ? "Savings only move between the pots and your other accounts." : "What you pay for shows here, by what it was for."}</EmptyState>}
    </div>
  );
}
