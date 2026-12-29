import { cn, toast } from "@bisel/react";
import { BellRing, CandlestickChart, FastForward, History, LayoutGrid, MessageCircleQuestion, PanelTop, Pause, Play, Receipt, Settings2, X } from "lucide-react";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentType, type ReactNode, type Ref } from "react";

import { useSeen } from "./beat.js";
import { Gain } from "./bits.js";
import { cancel, closedFor, out, place, protect, send } from "./deal.js";
import { resetDesk, reveal } from "./dock-bar.js";
import { floor, priceOf } from "./floor.js";
import { judge, nameOfOrder, outcomeOf, positionOf, sayCount, sayGain, sayMoney, sayShare, type Draft, type Judged } from "./model/account.js";
import { understand, type Said } from "./model/command.js";
import { sayTime } from "./model/day.js";
import { panels, titles } from "./model/desk.js";
import { instrumentOf, instruments, sayPrice, tidy, type Instrument } from "./model/names.js";
import { boardNow, focus, get, goDesk, set, setSlot, speeds } from "./store.js";

/*
 * What there is to say to what's being typed: an order read back with all it
 * comes to, one of the sixty with its day, a panel, a time. It's a list under
 * the field, and the market goes on behind it.
 */

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
export type Row = {
  id: string; label: string; detail?: string; icon?: Icon; shortcut?: string;
  /** One of the sixty: it has its price and its day. */
  code?: string;
  /** It can't be done like this, and says why. */
  no?: boolean;
  /** What it does. One that only asks something does nothing, and stays. */
  act?: () => void;
  /** It goes into the field, to be changed there. */
  fills?: string;
};
type Group = { name: string; order?: { draft: Draft; judged: Judged }; rows: Row[] };
const roll = () => Math.floor(performance.now() * 1000) % 1_000_000;

/** An order in a line: what it is, and what it puts at risk. What it comes to stands over it. */
function orderAs(draft: Draft, assumed: string[]): Group {
  const { decimals, index } = instrumentOf(draft.code);
  const judged = judge(get().account, floor.market.lanes[index], draft, priceOf);
  const shut = closedFor();
  const say = (value: number) => sayPrice(value, decimals);
  const extras = [draft.stop !== undefined && `stop ${say(draft.stop)}`, draft.target !== undefined && `target ${say(draft.target)}`].filter(Boolean).join(", ");
  const no = shut ?? judged.no;
  return {
    name: assumed.length ? `Understood, with ${assumed.join(" and ")} filled in` : "Understood",
    order: { draft, judged },
    rows: [
      { id: "said", label: `${nameOfOrder(draft)}${extras ? `, ${extras}` : ""}`, detail: no ?? (judged.risk === undefined ? judged.mind ?? (judged.waits ? "It waits there" : "At once") : `${sayMoney(Math.abs(judged.risk), false)} at risk`), no: Boolean(no), icon: Receipt, act: () => (no || get().ask ? send(draft) : void place(draft)) },
      { id: "ticket", label: "Read it over first", detail: `${sayMoney(judged.worth, false)}, and ${sayMoney(judged.fee)} to do it`, icon: LayoutGrid, act: () => send(draft) },
    ],
  };
}
const nearest = (speed: number) => speeds.reduce((best, each) => (Math.abs(each - speed) < Math.abs(best - speed) ? each : best));
function answerTo(said: Said): Group {
  const one = (label: string, detail: string, icon: Icon, act?: () => void, more: Partial<Row> = {}): Group => ({ name: "Understood", rows: [{ id: "said", label, detail, icon, act, ...more }] });
  switch (said.do) {
    case "order": return orderAs(said.draft, said.assumed);
    case "ask": return one(said.about, "Nothing’s sent", MessageCircleQuestion);
    case "show": return one(said.code, `${instrumentOf(said.code).name}${said.interval ? `, ${said.interval}` : ""}`, CandlestickChart, () => {
      focus(said.code);
      if (said.interval) setSlot(boardNow(get()).active, { interval: said.interval });
    }, { code: said.code });
    case "alert": return one(`Ring when ${said.code} gets to ${sayPrice(said.price, instrumentOf(said.code).decimals)}`, `It’s at ${sayPrice(priceOf(said.code), instrumentOf(said.code).decimals)}`, BellRing, () => ring(said.code, said.price));
    case "speed": return one(`${nearest(said.speed)}×`, "As fast as that", FastForward, () => floor.speed(nearest(said.speed)));
    case "look": return one(said.second === null ? "Back to now" : `Back to ${sayTime(said.second)}`, said.second !== null && said.second > floor.market.clock ? "It isn’t that late yet" : "Everything as it was then", History, said.second !== null && said.second > floor.market.clock ? undefined : () => floor.look(said.second));
    case "run": return one(said.running ? "Let it go on" : "Stop the market", "The clock, and everybody with it", said.running ? Play : Pause, () => floor.run(said.running));
    case "protect": {
      const { quantity, average } = positionOf(get().account, said.code)!;
      return one(`${said.closing === "stop" ? "Stop" : "Target"} for your ${said.code} at ${sayPrice(said.price, instrumentOf(said.code).decimals)}`, `${sayGain(outcomeOf(Math.sign(quantity), Math.abs(quantity), average, said.price), false)} if it gets there`, Receipt, () => protect(said.code, said.closing, said.price));
    }
    case "cancel": {
      const orders = get().account.orders.filter(({ code, closing }) => !closing && (!said.code || code === said.code));
      return one(orders.length ? `Take back ${orders.length === 1 ? nameOfOrder(orders[0]) : `${orders.length} orders`}` : "Nothing is waiting", said.code ?? "All of them", X, orders.length ? () => orders.forEach(({ id }) => cancel(id)) : undefined);
    }
    case "close": {
      const { positions } = get().account;
      const held = said.code ? positionOf(get().account, said.code) : undefined;
      if (said.code ? !held : !positions.length) return one(said.code ? `You hold no ${said.code}` : "You hold nothing", "There’s nothing to close", X);
      const shut = closedFor();
      if (!said.code || said.share >= 1) return one(said.code ? `Close ${said.code}` : "Close everything", shut ?? (said.code ? `${sayCount(Math.abs(held!.quantity))} of them, now` : `${positions.length} of them, now`), X, () => out(said.code ?? undefined), { no: shut !== null });
      return orderAs({ code: said.code, side: held!.quantity > 0 ? -1 : 1, kind: "market", quantity: Math.max(1, Math.round(Math.abs(held!.quantity) * said.share)) }, []);
    }
  }
}
export function ring(code: string, price: number) {
  const id = `a${roll()}`;
  set((now) => ({ alerts: [...now.alerts, { id, code, price }] }));
  toast(`It will ring when ${code} gets to ${sayPrice(price, instrumentOf(code).decimals)}`, { action: { label: "Undo", onSelect: () => set((now) => ({ alerts: now.alerts.filter((alert) => alert.id !== id) })) } });
}

const rowOf = ({ code, name }: Instrument): Row => ({ id: code, code, label: code, detail: name, act: () => focus(code) });
/** How well one of them answers to what's typed. */
function likeness({ code, name, about }: Instrument, asked: string): number {
  if (code.toLowerCase().startsWith(asked)) return 4;
  const words = name.toLowerCase();
  if (words.startsWith(asked)) return 3;
  if (words.split(/[\s&,-]+/).some((word) => word.startsWith(asked))) return 2;
  return asked.length > 2 && `${words} ${about.toLowerCase()}`.includes(asked) ? 1 : 0;
}
const bringing = (phone: boolean): Row[] => (phone ? [] : panels.map((panel): Row => ({ id: `panel-${panel}`, label: titles[panel], icon: PanelTop, act: () => reveal(panel) })));
/** What can be done here besides, by its name. */
function doing(phone: boolean): Row[] {
  const { desks, desk } = get();
  return [
    ...(phone ? [] : [
      ...Object.keys(desks).map((name, at): Row => ({ id: `desk-${name}`, label: `The ${name} desk`, detail: name === desk ? "This one" : undefined, icon: LayoutGrid, shortcut: at < 9 ? `⇧ ${at + 1}` : undefined, act: () => goDesk(name) })),
      { id: "reset", label: "This desk as it was drawn", icon: LayoutGrid, act: resetDesk },
      { id: "keys", label: "Keys", detail: "All of them on one sheet", shortcut: "?", icon: LayoutGrid, act: () => set({ open: "keys" }) },
    ] satisfies Row[]),
    { id: "settings", label: "Settings", icon: Settings2, act: () => set({ open: "settings" }) },
  ];
}
/** A few things to say, about what's on the screen now. */
function hints(): Row[] {
  const { focus: code, account, looking } = get();
  const instrument = instrumentOf(code);
  const near = (share: number) => sayPrice(tidy(instrument, priceOf(code) * (1 + share * instrument.wild)), instrument.decimals);
  const hint = (fills: string, detail: string, icon: Icon): Row => ({ id: fills, label: fills, detail, fills, icon });
  return [
    hint(`buy ${sayCount(instrument.lot)} ${code} at ${near(-0.1)} stop ${near(-0.6)}`, "Waits there, with a way out", Receipt),
    positionOf(account, code) ? hint(`close half ${code}`, "What you hold of it", X) : hint(`sell ¤5,000 of ${code}`, "As many as that buys", Receipt),
    looking !== null ? hint("now", "Back to it", History) : hint(`back to ${sayTime(Math.max(0, Math.floor(floor.market.clock / 1800 - 0.2)) * 1800)}`, "The whole desk as it was", History),
    hint(`ring ${code} ${near(0.4)}`, "When it gets there", BellRing),
  ];
}

function answers(text: string, phone: boolean): Group[] {
  const asked = text.trim().toLowerCase();
  if (!asked) {
    const { account, starred, focus: code } = get();
    const mine = [...new Set([...account.positions.map((each) => each.code), ...starred])].filter((each) => each !== code).slice(0, 5);
    return [{ name: "Say it like this", rows: hints() }, { name: "Yours", rows: mine.map((each) => rowOf(instrumentOf(each))) }, { name: "Desks, and the rest", rows: doing(phone) }, { name: "Bring to the front", rows: bringing(phone) }].filter(({ rows }) => rows.length);
  }
  const said = asked.length > 1 ? understand(text, { account: get().account, focus: get().focus, priceOf }) : null;
  const known = said && answerTo(said);
  // What's understood isn't there a second time as something that was only found.
  if (said && said.do !== "show" && said.do !== "ask") return [known!];
  const shown = said?.do === "show" ? said.code : null;
  const found = instruments.map((one) => ({ one, like: one.code === shown ? 0 : likeness(one, asked) })).filter(({ like }) => like).sort((one, other) => other.like - one.like).slice(0, 8).map(({ one }) => rowOf(one));
  const others = [...bringing(phone), ...doing(phone)].filter(({ label }) => label.toLowerCase().includes(asked)).slice(0, 6);
  const all = [...(known ? [known] : []), { name: shown ? "Others like it" : "What there is", rows: found }, { name: "On the desk", rows: others }].filter(({ rows }) => rows.length);
  return all.length ? all : [{ name: "Nothing goes by that name. Say it like this", rows: hints() }];
}

/** One day as a small line, against where it began. */
function Day({ index }: { index: number }) {
  const lane = floor.market.lanes[index];
  const slots = Math.floor(floor.market.time / 600);
  const now = floor.market.last(index);
  const values = [lane.before, ...Array.from({ length: slots }, (_, at) => lane.bars.close[(at + 1) * 60 - 1] || now), now];
  const [most, least] = [Math.max(...values), Math.min(...values)];
  const y = (value: number) => (most > least ? 17 - ((value - least) / (most - least)) * 14 : 10).toFixed(1);
  return (
    <svg aria-hidden viewBox="0 0 64 20" className="contango-word h-5 w-16 shrink-0" fill="none">
      <path d={`M0 ${y(lane.before)}H64`} className="stroke-line-strong" />
      <path d={values.map((value, at) => `${at ? "L" : "M"}${((at / 52) * 64).toFixed(1)} ${y(value)}`).join("")} stroke={`var(--bisel-${now >= lane.before ? "up" : "down"})`} strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}
const Fact = ({ name, children }: { name: string; children: ReactNode }) => <div className="min-w-0"><dt className="truncate text-caption text-ink-3">{name}</dt><dd className="truncate text-small">{children}</dd></div>;
/** What an order comes to, before anybody has said yes to it. */
function Costs({ draft, judged }: { draft: Draft; judged: Judged }) {
  const { index, tick, decimals } = instrumentOf(draft.code);
  const { bid, ask } = floor.market.laneAt(index);
  const say = (value: number) => sayPrice(value, decimals);
  return (
    <dl className="mx-1.5 mb-1.5 grid grid-cols-4 gap-x-4 gap-y-1.5 rounded-item bg-surface-2 px-3 py-2 tabular-nums">
      <Fact name="Bid">{say(bid * tick)}</Fact>
      <Fact name="Ask">{say(ask * tick)}</Fact>
      <Fact name={judged.waits ? "Comes to" : "About"}>{sayMoney(judged.worth, false)}</Fact>
      <Fact name="To do it">{sayMoney(judged.fee)}</Fact>
      {!judged.waits && judged.walk.average > 0 && <Fact name="Each">{say(judged.walk.average)}</Fact>}
      {judged.risk !== undefined && <Fact name="If stopped"><span className="text-(--bisel-down-ink)">−{sayMoney(Math.abs(judged.risk), false)}</span></Fact>}
      {judged.gain !== undefined && <Fact name="At target"><span className="text-(--bisel-up-ink)">+{sayMoney(Math.abs(judged.gain), false)}</span></Fact>}
      {judged.makes !== undefined && <Fact name="Makes"><span className={judged.makes < 0 ? "text-(--bisel-down-ink)" : "text-(--bisel-up-ink)"}>{sayGain(judged.makes, false)}</span></Fact>}
      <Fact name="You’d hold">{judged.after < 0 ? "−" : ""}{sayCount(Math.abs(judged.after))}</Fact>
    </dl>
  );
}

export type Answering = { /** A key that was meant for the list. Says whether it was. */ press: (key: string) => boolean };
type AnswersProps = { id: string; text: string; phone?: boolean; ref: Ref<Answering>; onActive: (id: string) => void; onFill: (text: string) => void; onDone: () => void };
export function Answers({ id, text, phone = false, ref, onActive, onFill, onDone }: AnswersProps) {
  // The market goes on, and so do the prices in here. Their order is by what's typed, so nothing moves under a hand.
  const clock = useSeen(() => Math.floor(floor.market.clock), 600);
  const groups = useMemo(() => answers(text, phone), [text, phone, clock]);
  const rows = useMemo(() => groups.flatMap((group) => group.rows), [groups]);
  const [{ at, of }, setAt] = useState({ at: 0, of: text });
  const chosen = of === text ? Math.min(at, rows.length - 1) : 0;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => onActive(`${id}-${rows[chosen]?.id}`), [rows[chosen]?.id]);
  const draft = groups[0]?.order?.draft;
  const drawn = draft && JSON.stringify(draft);
  // It's on the chart and the ladder as it's typed.
  useEffect(() => {
    set({ typed: draft ?? null });
    return () => set({ typed: null });
  }, [drawn]);
  const choose = (row: Row | undefined) => {
    if (row?.fills) return onFill(row.fills);
    if (!row?.act) return;
    onDone();
    row.act();
  };
  useImperativeHandle(ref, () => ({
    press(key) {
      const to = { ArrowDown: chosen + 1, ArrowUp: chosen - 1, PageDown: chosen + 6, PageUp: chosen - 6 }[key];
      if (key === "Enter") choose(rows[chosen]);
      else if (to === undefined) return false;
      else {
        const next = Math.abs(to - chosen) > 1 ? Math.max(0, Math.min(rows.length - 1, to)) : (to + rows.length) % rows.length;
        setAt({ at: next, of: text });
        list.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
      }
      return true;
    },
  }));
  return (
    <div ref={list} id={id} role="listbox" aria-label="What it could be" className="max-h-[min(30rem,62dvh)] overflow-y-auto overscroll-contain p-1.5 text-small">
      {groups.map(({ name, order, rows: some }) => (
        <div key={name} role="group" aria-label={name} className="pb-1 not-first:pt-1">
          <p aria-hidden className="px-2.5 py-1.5 text-caption text-ink-3">{name}</p>
          {order && <Costs {...order} />}
          {some.map((row) => {
            const { icon: Icon, code, no } = row;
            const active = rows[chosen]?.id === row.id;
            const one = code ? instrumentOf(code) : null;
            const change = one ? floor.market.change(one.index) : 0;
            return (
              <div
                key={row.id} id={`${id}-${row.id}`} role="option" aria-selected={active} aria-disabled={!row.act && !row.fills ? true : undefined}
                className={cn("flex min-h-9 cursor-pointer items-center gap-2.5 rounded-item px-2.5 py-1 touch:min-h-12", active && "bg-surface-3")}
                // The field keeps the keys.
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => !active && setAt({ at: rows.indexOf(row), of: text })}
                onClick={() => choose(row)}
              >
                {one ? <><span className="w-12 shrink-0 font-medium">{one.code}</span><span className="min-w-0 flex-1 truncate text-ink-2">{row.detail}</span><Day index={one.index} /><span className="w-16 shrink-0 text-end tabular-nums">{sayPrice(priceOf(one.code), one.decimals)}</span><Gain value={change} className="w-14 shrink-0 text-end">{sayShare(change)}</Gain></> : (
                  <>
                    {Icon && <Icon aria-hidden className="size-4 shrink-0 text-ink-3" />}
                    <span className={cn("min-w-0 flex-1 text-pretty", row.fills ? "text-ink-2" : "font-medium")}>{row.label}</span>
                    {row.detail && <span className={cn("max-w-3/5 text-end text-pretty tabular-nums", no ? "text-warn" : "text-ink-3")}>{row.detail}</span>}
                    {row.shortcut && <kbd className="shrink-0 text-caption text-ink-3">{row.shortcut}</kbd>}
                  </>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
