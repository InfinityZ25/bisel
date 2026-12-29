import { BiselProvider, Button, MobileNav, TabLinks, cn, toast, useSettings } from "@bisel/react";
import { ArrowUpRight, ChartNoAxesColumn, CreditCard, Landmark, PiggyBank } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { centsOf } from "./amount.js";
import { Balance } from "./balance.js";
import { CardSection } from "./card.js";
import { TODAY, accounts, balanceOf, category, inAccount, newestFirst, payments, pots, type AccountId, type CategoryId, type Payment, type PotId } from "./data.js";
import { Days, FileUnder, everything, type Filter } from "./days.js";
import { Grow, type Home } from "./grow.js";
import { Bird } from "./icons.js";
import css from "./money.css?inline";
import { useMoney } from "./money.js";
import { Pots } from "./pots.js";
import { Send, blank, type Draft } from "./send.js";
import { Spending } from "./spending.js";
import { Split } from "./split.js";

const useHash = () => useSyncExternalStore((changed) => (addEventListener("hashchange", changed), () => removeEventListener("hashchange", changed)), () => location.hash.slice(1), () => "");
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const pages = ["card", "pots", "spending"] as const;
type Page = "money" | (typeof pages)[number];

/** In English, dates are written the way they are here: Monday 22 February. */
export default function Tern() {
  const { locale, Link } = useSettings();
  return <BiselProvider locale={/^en/.test(locale) ? "en-GB" : locale} link={Link}><Bank /></BiselProvider>;
}

function Bank() {
  const money = useMoney();
  const hash = useHash();
  const [list, setList] = useState(payments);
  const [account, setAccount] = useState<AccountId>("everyday");
  const [page, setPage] = useState<Page>("money");
  const [filter, setFilter] = useState<Filter>(everything);
  const [draft, setDraft] = useState<Draft>(blank);
  const [landing, setLanding] = useState<{ id: string; landed: boolean } | null>(null);
  const [filing, setFiling] = useState<Payment | null>(null);
  const [splitting, setSplitting] = useState<Payment | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [limit, setLimit] = useState(400_00);

  // Where you are is in the address. Sending is somewhere too, over wherever you were.
  const sending = hash === "send";
  const [seen, setSeen] = useState("");
  if (seen !== hash) {
    setSeen(hash);
    const place = pages.find((each) => each === hash);
    if (!sending) setPage(place ?? "money");
    const to = hash ? accounts.find((each) => each.id === hash)?.id : accounts[0].id;
    if (to && to !== account) {
      setAccount(to);
      setFilter(everything);
    }
  }
  const main = useRef<HTMLElement>(null);
  const tops = useRef<Partial<Record<Page, number>>>({});
  useBrowserLayout(() => {
    main.current?.scrollTo(0, tops.current[page] ?? 0);
  }, [page]);

  const own = useMemo(() => inAccount(list, account), [list, account]);
  // Savings don't pay anybody: that comes from Everyday.
  const from = account === "savings" ? "everyday" : account;
  const balance = balanceOf(list, from);

  const button = useRef<HTMLButtonElement>(null);
  const came = useRef(false);
  const openSend = () => {
    came.current = true;
    location.hash = "send";
  };
  const closeSend = useCallback(() => {
    if (location.hash !== "#send") return;
    if (came.current) history.back();
    else location.replace(`#${accounts[0].id}`);
    came.current = false;
  }, []);
  const [away, setAway] = useState(false);
  if (sending && !away) setAway(true);
  const pending = useRef<string | null>(null);
  /** The button it came from, or the line that was just written, while either is on the screen. */
  const home = (): Home | null => {
    const inView = (box?: DOMRect) => (box && box.width && box.top > 44 && box.bottom < innerHeight ? box : null);
    const line = pending.current && main.current?.querySelector(`[data-payment="${CSS.escape(pending.current)}"]`);
    const slot = line && line.getBoundingClientRect();
    if (slot && slot.top > 44 && slot.top < innerHeight - 60) return { box: new DOMRect(slot.x, slot.top, slot.width, 60), kind: "place" };
    const box = inView(button.current?.getBoundingClientRect());
    return box && { box, kind: "button" };
  };

  const change = (id: string, to: Partial<Payment>) => setList((now) => now.map((each) => (each.id === id ? { ...each, ...to } : each)));
  const add = (...added: Payment[]) => setList((now) => [...added, ...now].sort(newestFirst));
  const count = useRef(0);
  const idFor = (date: string) => `${date}-new-${(count.current += 1)}`;

  const send = () => {
    const later = draft.when === "later";
    const id = idFor(TODAY);
    pending.current = id;
    setFilter(everything);
    setLanding({ id, landed: false });
    setDraft((now) => ({ ...now, step: "sent" }));
    add({ id, account: from, date: later ? draft.date : TODAY, time: later ? "09:00" : "12:40", name: draft.to, person: true, category: "people", amount: -centsOf(draft.text), note: draft.note.trim() || undefined, planned: later || undefined });
  };
  // It waits for the last of the money to arrive, and then goes to where it's written down.
  useEffect(() => {
    if (draft.step !== "sent") return;
    const timer = setTimeout(closeSend, 1700);
    return () => clearTimeout(timer);
  }, [draft.step, closeSend]);
  if (!sending && landing && !landing.landed) {
    setLanding({ ...landing, landed: true });
    setAway(false);
  }
  const gone = () => {
    pending.current = null;
    setAway(false);
    // Opened from its address, there was nothing to go back to.
    if (document.activeElement === document.body) button.current?.focus({ preventScroll: true });
    setDraft((now) => (now.step === "sent" ? blank : now));
  };

  const file = useCallback((payment: Payment, to: CategoryId) => {
    setFiling(null);
    if (payment.category === to) return;
    change(payment.id, { category: to });
    toast.good(`${payment.name} is under ${category(to).name}`, { action: { label: "Undo", onSelect: () => change(payment.id, { category: payment.category }) } });
  }, []);
  const split = (payment: Payment, owed: { name: string; amount: number }[]) => {
    setSplitting(null);
    change(payment.id, { owed });
    const names = owed.map((each) => each.name.split(" ")[0]);
    toast.good(`Asked ${names.length > 2 ? `${names.length} people` : names.join(" and ")} for ${money(owed.reduce((sum, each) => sum + each.amount, 0))}`, { action: { label: "Undo", onSelect: () => change(payment.id, { owed: payment.owed }) } });
  };
  const cancel = useCallback((payment: Payment) => {
    setList((now) => now.filter((each) => each.id !== payment.id));
    toast(`${payment.name} won’t be paid`, { action: { label: "Undo", onSelect: () => add(payment) } });
  }, []);
  const note = useCallback((id: string, text: string) => change(id, { note: text || undefined }), []);
  const move = (out: PotId, into: PotId, amount: number) => {
    const named = (pot: PotId) => pots.find((each) => each.id === pot)!.name;
    const pair: Payment[] = [
      { id: idFor(TODAY), account: "savings", date: TODAY, time: "12:40", name: `To ${named(into)}`, category: "moved", pot: out, amount: -amount, note: `From ${named(out)}` },
      { id: idFor(TODAY), account: "savings", date: TODAY, time: "12:40", name: `From ${named(out)}`, category: "moved", pot: into, amount, note: `To ${named(into)}` },
    ];
    add(...pair);
    toast.good(`${money.short(amount)} moved to ${named(into)}`, { action: { label: "Undo", onSelect: () => setList((now) => now.filter((each) => !pair.some((one) => one.id === each.id))) } });
  };
  const choose = (chosen: CategoryId | "", month: string) => {
    setFilter({ text: "", category: chosen, month });
    if (!chosen) return;
    // On a phone the payments are on another page.
    if (page === "spending" && matchMedia("(width < 64rem)").matches) location.hash = account;
    else requestAnimationFrame(() => {
      const days = main.current?.querySelector<HTMLElement>("[data-days]");
      if (days && main.current && days.getBoundingClientRect().top > innerHeight * 0.6) main.current.scrollTo({ top: days.offsetTop - 24, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  };

  const beside = (id: Page, title: string, children: ReactNode) => (
    <section aria-labelledby={`tern-${id}`} className={cn("max-lg:mx-auto max-lg:w-full", page !== id && "max-lg:hidden", id === "spending" ? "max-lg:max-w-140" : "max-lg:max-w-88")}>
      <h2 id={`tern-${id}`} className="mb-3 text-title font-semibold text-ink max-lg:mb-5 max-lg:text-display">{title}</h2>
      {children}
    </section>
  );

  return (
    <SampleFrame slug="money" app>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main ref={main} id="bisel-main" tabIndex={-1} onScroll={(event) => (tops.current[page] = event.currentTarget.scrollTop)} className="relative h-full overflow-x-clip overflow-y-auto overscroll-y-contain outline-none max-lg:pb-28">
        <div className="mx-auto grid max-w-[72rem] grid-cols-[minmax(0,1fr)] gap-x-16 px-4 pt-6 pb-16 max-lg:max-w-[46rem] sm:px-8 lg:grid-cols-[minmax(0,44rem)_20rem] lg:grid-rows-[auto_1fr] lg:pt-9">
          <header className={cn("mb-6 flex min-w-0 items-end gap-5 lg:col-start-1", page !== "money" && "max-lg:mb-4")}>
            <h1 className="flex h-10 shrink-0 items-center gap-2 text-title font-semibold text-ink"><Bird className="size-6 text-accent-ink" />Tern</h1>
            <TabLinks label="Accounts" current={`#${account}`} items={accounts.map(({ id, name }) => ({ href: `#${id}`, label: name }))} className={cn("min-w-0 flex-1", page !== "money" && "max-lg:hidden")} />
          </header>
          <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8 lg:col-start-1", page !== "money" && "max-lg:hidden")}>
            <Balance
              payments={list}
              account={account}
              onAccount={(to) => (location.hash = to)}
              action={<Button ref={button} variant="primary" icon={<ArrowUpRight aria-hidden />} onClick={openSend} className={cn("max-sm:w-full", away ? "opacity-0" : landing && "bisel-appear")}>Send money</Button>}
            />
            <div data-days><Days key={account} payments={own} filter={filter} onFilter={(to) => setFilter((now) => ({ ...now, ...to }))} landing={landing} onFile={setFiling} onSplit={setSplitting} onNote={note} onCancel={cancel} /></div>
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-2">
            {beside("card", "Your card", <CardSection payments={list} frozen={frozen} onFrozen={setFrozen} limit={limit} onLimit={setLimit} />)}
            {beside("pots", "Pots", <Pots payments={list} onMove={move} />)}
            {beside("spending", "Spending", <Spending key={account} payments={own} chosen={filter} onChoose={choose} />)}
          </div>
        </div>
      </main>
      <MobileNav label="Tern" items={[{ href: `#${account}`, label: "Money", icon: <Landmark aria-hidden />, current: page === "money" }, { href: "#card", label: "Card", icon: <CreditCard aria-hidden />, current: page === "card" }, { href: "#pots", label: "Pots", icon: <PiggyBank aria-hidden />, current: page === "pots" }, { href: "#spending", label: "Spending", icon: <ChartNoAxesColumn aria-hidden />, current: page === "spending" }]} />
      <Grow open={sending} onClose={closeSend} onGone={gone} label="Send money" home={home} face={<span className="flex items-center gap-1.5 text-body font-medium text-on-accent"><ArrowUpRight aria-hidden className="size-4" />Send money</span>}>
        <Send draft={draft} onDraft={(to) => setDraft((now) => ({ ...now, ...to }))} from={accounts.find((each) => each.id === from)!.name} balance={draft.step === "sent" ? balance + (draft.when === "later" ? 0 : centsOf(draft.text)) : balance} payments={list} onSend={send} onClose={closeSend} />
      </Grow>
      <Split payment={splitting} onClose={() => setSplitting(null)} onSplit={split} />
      <FileUnder payment={filing} onClose={() => setFiling(null)} onChoose={file} />
    </SampleFrame>
  );
}
