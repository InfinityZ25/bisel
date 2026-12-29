import { Avatar, AvatarGroup, Button, Dialog, EmptyState, Field, FilterBar, FilterSelect, Input, Reveal, SearchInput, SwipeRow, Ticker, cn, type SwipeAction } from "@bisel/react";
import { FolderInput, PenLine, SearchX, Split as SplitIcon, X } from "lucide-react";
import { memo, useMemo, useRef, useState } from "react";

import { categories, category, monthOf, newestFirst, owedOn, yours, type CategoryId, type Payment } from "./data.js";
import { Found, finds } from "./found.js";
import { icons } from "./icons.js";
import { useDay, useMoney } from "./money.js";
import { Place } from "./place.js";

export type Filter = { text: string; category: CategoryId | ""; month: string };
export const everything: Filter = { text: "", category: "", month: "" };

type Acts = {
  onFile: (payment: Payment) => void;
  onSplit: (payment: Payment) => void;
  onNote: (id: string, note: string) => void;
  onCancel: (payment: Payment) => void;
};
export type DaysProps = Acts & {
  /** One account's. */
  payments: Payment[];
  filter: Filter;
  onFilter: (change: Partial<Filter>) => void;
  /** A payment on its way here: its place opens once it has landed. */
  landing: { id: string; landed: boolean } | null;
};

const PAGE = 24;

/** What happened, a day at a time. A line opens where it is. */
export function Days({ payments, filter, onFilter, landing, ...acts }: DaysProps) {
  const money = useMoney();
  const day = useDay();
  const [open, setOpen] = useState<string | null>(null);
  const [count, setCount] = useState(PAGE);
  const wanted = filter.text.trim();
  const narrowed = Boolean(wanted || filter.category || filter.month);
  const found = useMemo(
    () =>
      payments
        .filter((each) => (!filter.category || each.category === filter.category) && (!filter.month || (monthOf(each.date) === filter.month && !each.planned)) && (!wanted || finds(`${each.name} ${each.note ?? ""} ${each.lines?.map((line) => line.label).join(" ") ?? ""} ${category(each.category).name}`, wanted)))
        .sort(newestFirst),
    [payments, filter, wanted],
  );
  const planned = found.filter((each) => each.planned).reverse();
  const past = found.filter((each) => !each.planned);
  const groups: { date: string; list: Payment[] }[] = [];
  let shown = 0;
  for (const each of past) {
    const last = groups[groups.length - 1];
    if (last?.date === each.date) last.list.push(each);
    // Whole days only.
    else if (shown >= count) break;
    else groups.push({ date: each.date, list: [each] });
    shown += 1;
  }
  const more = past.length - shown;
  const spent = past.reduce((sum, each) => sum + yours(each), 0);
  const present = categories.filter((each) => payments.some((payment) => payment.category === each.id));
  const row = (each: Payment) => {
    const line = <Row key={each.id} payment={each} wanted={wanted} open={open === each.id} onOpen={setOpen} {...acts} />;
    return landing?.id === each.id ? <Reveal key={each.id} open={landing.landed}>{line}</Reveal> : line;
  };
  const clear = () => onFilter(everything);

  return (
    <section aria-labelledby="tern-payments">
      <h2 id="tern-payments" className="sr-only">Payments</h2>
      <FilterBar label="Payments" active={narrowed} onClear={clear}>
        <SearchInput value={filter.text} onValueChange={(text) => onFilter({ text })} placeholder="Search payments" shortcut="/" className="min-w-44 flex-1 sm:w-60 sm:flex-none" />
        <FilterSelect label="For" all="Anything" value={filter.category} onValueChange={(to) => onFilter({ category: to, month: "" })} options={present.map((each) => ({ value: each.id, label: each.name }))} />
        {filter.month && <Button key="month" size="md" onClick={() => onFilter({ month: "" })} className="pe-2.5 text-small text-accent-ink">{day.month(filter.month)}<X aria-label="Any month" className="size-3.5!" /></Button>}
      </FilterBar>
      <Reveal open={narrowed && found.length > 0}><p role="status" className="pt-4 text-small text-ink-2"><Ticker className="font-medium text-ink">{past.length}</Ticker> {past.length === 1 ? "payment" : "payments"}{spent > 0 && <>, <Ticker className="font-medium text-ink">{money(spent)}</Ticker> of yours</>}</p></Reveal>

      <div className="mt-3">
        {planned.length > 0 && <Group title="Coming up">{planned.map(row)}</Group>}
        {groups.map(({ date, list }) => {
          const sum = list.reduce((all, each) => all + (each.id === landing?.id && !landing.landed ? 0 : yours(each)), 0);
          return <Group key={date} title={day.near(date)} sum={sum > 0 ? money(sum) : undefined}>{list.map(row)}</Group>;
        })}
      </div>
      {!found.length && <EmptyState icon={<SearchX aria-hidden />} title={wanted ? `Nothing like “${wanted}”` : "Nothing here"} action={<Button onClick={clear}>Show everything</Button>}>{wanted ? "Search by who it went to, what was bought or what you wrote about it." : "No payments match in this account."}</EmptyState>}
      {more > 0 && <div className="mt-6 flex justify-center"><Button onClick={() => setCount(shown + PAGE)}>Show {Math.min(more, PAGE)} more</Button></div>}
    </section>
  );
}

function Group({ title, sum, children }: { title: string; sum?: string; children: React.ReactNode }) {
  return (
    <section className="tern-day">
      <header className="tern-day-head sticky top-0 z-2 -mx-4 flex items-baseline justify-between gap-4 px-4 pt-5 pe-12 pb-1.5 touch:pe-15 md:-me-12">
        <h3 className="min-w-0 truncate text-small font-semibold text-ink-2">{title}</h3>
        {sum && <span className="shrink-0 text-small text-ink-3 tabular-nums"><Ticker>{sum}</Ticker></span>}
      </header>
      {children}
    </section>
  );
}

type RowProps = Acts & { payment: Payment; wanted: string; open: boolean; onOpen: (id: string | null) => void };

const Row = memo(function Row({ payment, wanted, open, onOpen, onFile, onSplit, onNote, onCancel }: RowProps) {
  const money = useMoney();
  const day = useDay();
  const root = useRef<HTMLDivElement>(null);
  // What's inside is drawn the first time it's opened.
  const [ever, setEver] = useState(open);
  if (open && !ever) setEver(true);
  const kind = category(payment.category);
  const splits = kind.spent && payment.amount < -100 && !payment.planned;
  const owed = owedOn(payment);
  const noted = Boolean(wanted) && !finds(payment.name, wanted) ? [payment.note, ...(payment.lines?.map((line) => line.label) ?? [])].find((text) => text && finds(text, wanted)) : undefined;
  const write = () => {
    onOpen(payment.id);
    requestAnimationFrame(() => requestAnimationFrame(() => root.current?.querySelector<HTMLElement>("[data-note]")?.focus({ preventScroll: true })));
  };
  const actions: SwipeAction[] = payment.planned
    ? [{ label: "Cancel", icon: <X aria-hidden />, tone: "bad", away: true, onSelect: () => onCancel(payment) }]
    : [
        ...(splits ? [{ label: "Split", icon: <SplitIcon aria-hidden />, tone: "accent" as const, onSelect: () => onSplit(payment) }] : []),
        ...(kind.id !== "moved" ? [{ label: "File", icon: <FolderInput aria-hidden />, onSelect: () => onFile(payment) }] : []),
        ...(kind.id === "moved" ? [{ label: "Note", icon: <PenLine aria-hidden />, onSelect: write }] : []),
      ];
  return (
    <div ref={root} data-payment={payment.id} data-open={open || undefined} className="tern-row group/row rounded-card">
      <SwipeRow name={payment.name} actions={actions} className="rounded-card">
        <div className="flex items-center gap-3">
          {payment.person ? <Avatar name={payment.name} decorative className="size-9 text-caption" /> : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-2 [&_svg]:size-4.5">{icons[payment.category]}</span>}
          <button type="button" aria-expanded={open} onClick={() => onOpen(open ? null : payment.id)} className="min-w-0 flex-1 cursor-pointer text-start outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
            <span className="block truncate text-body font-medium text-ink"><Found wanted={wanted}>{payment.name}</Found></span>
            <span className="block truncate text-small text-ink-3">{noted ? <Found wanted={wanted}>{noted}</Found> : payment.planned ? day.near(payment.date) : payment.person && payment.note ? payment.note : wanted ? <Found wanted={wanted}>{kind.name}</Found> : kind.name}</span>
          </button>
          <span className="shrink-0 text-end">
            <span className={cn("block text-body font-medium tabular-nums", payment.planned ? "text-ink-2" : "text-ink")}>{payment.amount > 0 ? money.signed(payment.amount) : money(-payment.amount)}</span>
            {owed > 0 && <span className="bisel-appear block text-small text-ink-3 tabular-nums">yours {money(-payment.amount - owed)}</span>}
          </span>
        </div>
      </SwipeRow>
      <Reveal open={open}>{ever && <Details payment={payment} onFile={onFile} onSplit={splits ? onSplit : undefined} onNote={onNote} onCancel={onCancel} />}</Reveal>
    </div>
  );
});

function Details({ payment, onFile, onSplit, onNote, onCancel }: Omit<Acts, "onSplit"> & { payment: Payment; onSplit?: Acts["onSplit"] }) {
  const money = useMoney();
  const day = useDay();
  const kind = category(payment.category);
  // On a receipt what's bought counts up, whichever way the money went.
  const sign = payment.amount < 0 ? -1 : 1;
  return (
    <div className="grid gap-5 px-4 pt-1 pb-4 sm:ps-16 md:pe-12">
      <div className={cn("grid gap-x-6 gap-y-4", payment.place && "sm:grid-cols-[12.5rem_minmax(0,1fr)]")}>
        {payment.place && <div className="h-40 overflow-clip rounded-item sm:h-full sm:min-h-34"><Place kind={payment.place} name={payment.name} time={payment.time} /></div>}
        <div className="min-w-0">
          <p className="text-small text-ink-3">{payment.planned ? `Goes on ${day.long(payment.date)}` : `${day.long(payment.date)}, ${payment.time}`}{payment.where && <><br />{payment.where}</>}{payment.card && ", by card"}</p>
          {payment.lines && (
            <table className="mt-3 w-full text-body text-ink">
              <caption className="sr-only">Receipt from {payment.name}</caption>
              <thead className="sr-only"><tr><th scope="col">What</th><th scope="col">How much</th></tr></thead>
              <tbody>{payment.lines.map((line, index) => <tr key={index}><td className="py-0.5 pe-4 text-ink-2">{line.label}</td><td className="py-0.5 text-end align-top tabular-nums">{money(line.amount)}</td></tr>)}</tbody>
              {payment.lines.length > 1 && <tfoot><tr className="font-semibold"><td className="pt-1.5">Total</td><td className="pt-1.5 text-end tabular-nums">{money(sign * payment.amount)}</td></tr></tfoot>}
            </table>
          )}
          {payment.owed && (
            <div className="mt-3 flex items-center gap-2.5 text-small text-ink-2"><AvatarGroup size="sm" people={payment.owed} /><span className="min-w-0">{payment.owed.map((each) => `${each.name.split(" ")[0]} owes ${money(each.amount)}`).join(", ")}</span></div>
          )}
        </div>
      </div>
      <Field label="Note"><Input data-note defaultValue={payment.note ?? ""} key={payment.id} maxLength={80} placeholder="Something to remember it by" onBlur={(event) => event.target.value !== (payment.note ?? "") && onNote(payment.id, event.target.value.trim())} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} /></Field>
      <div className="flex flex-wrap gap-2">
        {payment.planned && <Button icon={<X aria-hidden />} className="text-bad" onClick={() => onCancel(payment)}>Cancel it</Button>}
        {onSplit && <Button icon={<SplitIcon aria-hidden />} onClick={() => onSplit(payment)}>{payment.owed ? "Change the split" : "Split it"}</Button>}
        {kind.id !== "moved" && <Button icon={<FolderInput aria-hidden />} onClick={() => onFile(payment)}>File it</Button>}
      </div>
    </div>
  );
}

/** Puts a payment under another name. The bars beside it move at once. */
export function FileUnder({ payment, onClose, onChoose }: { payment: Payment | null; onClose: () => void; onChoose: (payment: Payment, to: CategoryId) => void }) {
  const money = useMoney();
  const [last, setLast] = useState(payment);
  if (payment && payment !== last) setLast(payment);
  const shown = payment ?? last;
  if (!shown) return null;
  const choices = shown.amount > 0 ? categories.filter((each) => each.id === "in" || each.id === "people") : categories.filter((each) => each.spent);
  return (
    <Dialog sheet dismissible size="sm" open={payment !== null} onClose={onClose} title="What was it for?" description={`${shown.name}, ${money(Math.abs(shown.amount))}`}>
      <ul className="-mx-2 grid grid-cols-2 gap-1">
        {choices.map((each) => {
          const on = each.id === shown.category;
          return <li key={each.id}><button type="button" aria-pressed={on} onClick={() => onChoose(shown, each.id)} className={cn("press focus-ring-inset flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-control px-3 text-body font-medium [&>svg]:size-4.5", on ? "bg-accent-soft text-accent-ink" : "text-ink hover:bg-surface-3 [&>svg]:text-ink-3")}>{icons[each.id]}<span className="min-w-0 truncate">{each.name}</span></button></li>;
        })}
      </ul>
    </Dialog>
  );
}

