import { Button, NumberStepper, Segmented, Switch, cn } from "@bisel/react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useSeen } from "./beat.js";
import { askTicket } from "./board.js";
import { closedFor, place } from "./deal.js";
import { floor, priceOf } from "./floor.js";
import { beside, judge, meant, onlyOut, positionOf, sayCount, sayGain, sayMoney, sayShare, worthOf, type Draft, type Judged, type Kind, type Side } from "./model/account.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { get, set, useStore } from "./store.js";

/** A stop and a target to begin with: half an ordinary day away, and twice as far the other way. */
const bracketOf = ({ code, side, price, kind }: Draft): Pick<Draft, "stop" | "target"> => {
  const instrument = instrumentOf(code);
  const entry = kind === "market" || price === undefined ? priceOf(code) : price;
  return { stop: beside(instrument, entry, -side * instrument.wild * 0.45), target: beside(instrument, entry, side * instrument.wild * 0.9) };
};
const change = (part: Partial<Draft>) => set((now) => ({ draft: { ...now.draft, ...part } }));

/** What's about to be sent, and what it would mean. */
export function Ticket({ onSent }: { onSent?: () => void }) {
  const draft = useStore((state) => state.draft);
  const account = useStore((state) => state.account);
  const looking = useStore((state) => state.looking);
  // What only gets out has nothing for a stop to look after, and it's there again if that changes.
  const leaving = onlyOut(account, draft);
  const { code, side, kind, quantity, price, stop, target } = meant(account, draft);
  const instrument = instrumentOf(code);
  const { decimals, tick, lot, name, index } = instrument;
  const quantities = useRef<HTMLInputElement>(null);
  useEffect(() => askTicket.listen(() => {
    quantities.current?.focus();
    quantities.current?.select();
  }), []);
  const { judged, shut } = useSeen<{ judged: Judged; shut: string | null }>(() => ({ judged: judge(get().account, floor.market.lanes[index], meant(get().account, get().draft), priceOf), shut: closedFor() }), 400, [draft, account, looking]);
  const say = (value: number) => sayPrice(value, decimals);
  const verb = side > 0 ? "Buy" : "Sell";
  const equity = worthOf(account, priceOf);
  const held = positionOf(account, code);

  const turn = (next: Side) => {
    const bracket = draft.stop !== undefined || draft.target !== undefined;
    set((now) => {
      const turned: Draft = { ...now.draft, side: next, stop: undefined, target: undefined, price: now.draft.kind === "market" ? undefined : beside(instrument, priceOf(code), (now.draft.kind === "limit" ? -next : next) * instrument.wild * 0.12) };
      return { draft: bracket ? { ...turned, ...bracketOf(turned) } : turned };
    });
  };
  const as = (next: Kind) => change({ kind: next, price: next === "market" ? undefined : beside(instrument, priceOf(code), (next === "limit" ? -side : side) * instrument.wild * 0.12) });
  /** As many as lose one part in a hundred of everything if the stop is hit. */
  const size = () => {
    const entry = judged.walk.average || priceOf(code);
    if (stop === undefined || entry === stop) return;
    const most = (equity * 2) / entry;
    change({ quantity: Math.max(lot / 10, Math.floor(Math.min(most, (equity * 0.01) / Math.abs(entry - stop)) / (lot / 10)) * (lot / 10)) });
  };
  const send = () => {
    if (!place(meant(account, get().draft))) return;
    change({ kind: "market", price: undefined, stop: undefined, target: undefined });
    onSent?.();
  };
  const ratio = judged.risk && judged.gain && judged.risk > 0 && judged.gain > 0 ? judged.gain / judged.risk : null;
  return (
    <form
      aria-label={`${verb} ${name}`}
      className="contango-ticket flex h-full flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <div className="contango-asks min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented size="sm" label="Which way" value={String(side)} onValueChange={(next) => turn(Number(next) as Side)} options={[{ value: "1", label: "Buy" }, { value: "-1", label: "Sell" }]} />
          <Segmented size="sm" label="What kind" value={kind} onValueChange={as} options={[{ value: "market", label: "Now" }, { value: "limit", label: "At a price" }, { value: "stop", label: "Past one" }]} />
        </div>
        <Row name={`How many ${code}`} beside={stop !== undefined && <Button size="sm" variant="ghost" title="As many as lose 1% of everything if the stop is hit" onClick={size}>Risk 1%</Button>}>{(id) => <NumberStepper ref={quantities} id={id} size="sm" value={quantity} min={0} step={lot} onValueChange={(next) => change({ quantity: next })} />}</Row>
        {kind !== "market" && <Row name={kind === "limit" ? "Wait at" : "Go off at"}>{(id) => <NumberStepper id={id} size="sm" value={price} step={tick} format={say} onValueChange={(next) => change({ price: next })} />}</Row>}
        <Switch end label={leaving ? "No stop or target: this only gets out" : "A stop and a target"} disabled={leaving} checked={stop !== undefined || target !== undefined} onCheckedChange={(on) => change(on ? bracketOf(draft) : { stop: undefined, target: undefined })} className="text-small" />
        {(stop !== undefined || target !== undefined) && <div className="contango-pair">
          {stop !== undefined && <Row name="Stop" short>{(id) => <NumberStepper id={id} size="sm" value={stop} step={tick} format={say} onValueChange={(next) => change({ stop: next })} />}</Row>}
          {target !== undefined && <Row name="Target" short>{(id) => <NumberStepper id={id} size="sm" value={target} step={tick} format={say} onValueChange={(next) => change({ target: next })} />}</Row>}
        </div>}
      </div>
      <div className="contango-means shrink-0 border-t border-line bg-surface-2 p-3 pt-2.5">
        <dl className="contango-facts text-small tabular-nums">
          <Fact name={judged.waits ? "Comes to" : "About"}>{sayMoney(judged.worth)}{kind !== "limit" && !judged.waits && judged.walk.average > 0 && <span className="text-ink-3"> at {say(judged.walk.average)}</span>}</Fact>
          <Fact name="To do it">{sayMoney(judged.fee)}</Fact>
          {judged.risk !== undefined && <Fact name="If the stop is hit"><span className="text-(--bisel-down-ink)">−{sayMoney(Math.abs(judged.risk))}</span> <span className="text-ink-3">{sayShare(judged.risk / equity).replace("+", "")}</span></Fact>}
          {judged.gain !== undefined && <Fact name="If it gets there"><span className="text-(--bisel-up-ink)">+{sayMoney(Math.abs(judged.gain))}</span>{ratio && <span className="text-ink-3"> {ratio.toFixed(1)} to 1</span>}</Fact>}
          {judged.makes !== undefined && <Fact name="That makes"><span className={judged.makes < 0 ? "text-(--bisel-down-ink)" : "text-(--bisel-up-ink)"}>{sayGain(judged.makes)}</span></Fact>}
          {(held || judged.after !== side * quantity) && <Fact name="Then you hold">{judged.after < 0 ? "−" : ""}{sayCount(Math.abs(judged.after))}</Fact>}
        </dl>
        <p role="status" className={cn("mt-1.5 text-small text-pretty", judged.no || shut ? "text-warn" : "text-ink-2", !(judged.no || judged.mind || shut) && "hidden")}>{shut ?? judged.no ?? judged.mind}</p>
        <Button type="submit" variant="primary" className="mt-2.5 w-full" disabled={Boolean(judged.no || shut)}>{verb} {sayCount(quantity)} {code}{kind === "market" || price === undefined ? "" : ` ${kind === "limit" ? "at" : "past"} ${say(price)}`}</Button>
      </div>
    </form>
  );
}

/** `short` ones stand two and two where there's the room. */
function Row({ name, beside, short = false, children }: { name: string; beside?: ReactNode; short?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="flex min-w-0 items-center gap-2"><label htmlFor={id} className="min-w-0 flex-1 truncate text-small text-ink-2">{name}</label>{beside}<span className={cn("shrink-0 *:w-full", short ? "contango-short" : "w-36")}>{children(id)}</span></div>;
}
const Fact = ({ name, children }: { name: string; children: ReactNode }) => <><dt className="text-ink-3">{name}</dt><dd className="text-end">{children}</dd></>;
