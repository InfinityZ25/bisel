/* The morning after: what it cost, what they thought of you, and where you'll sit next time. */
import { Button, ButtonLink, EmptyState, Meter, Ticker, land, prefersReducedMotion, sound } from "@bisel/react";
import { ReceiptText } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import css from "./after.css?inline";
import { bidderOf } from "./bidders.js";
import { chairs, coming, nextChair, type Bill, type House } from "./house.js";
import { Invitation } from "./invitation.js";
import { go, hrefOf } from "./keep.js";
import { lotOf } from "./lots.js";
import { COMMISSION, pounds } from "./money.js";
import { Stamp } from "./stamp.js";
import { Still } from "./still.js";

const aunts = ["“Buy a coat.”", "“This is for a coat.”", "“How is the coat?”", "“I saw the coat. It has two spouts.”", "“Forget the coat.”"];

export default function BillView({ house }: { house: House }) {
  const { bill } = house;
  if (!bill)
    return (
      <EmptyState className="h-full justify-center" icon={<ReceiptText aria-hidden />} title="Nothing to pay" action={<ButtonLink href={hrefOf("ledger")}>Open the ledger</ButtonLink>}>
        The last bill has been paid and filed. The ledger remembers it better than you do.
      </EmptyState>
    );
  return <Paid bill={bill} house={house} />;
}

/** The last one that was added up in front of you. Once is enough. */
let added = "";
function Paid({ bill, house }: { bill: Bill; house: House }) {
  const name = `${house.seed}/${bill.number}`;
  const up = bill.to > bill.from;
  const before = house.standing - bill.points.reduce((sum, { many }) => sum + many, 0);
  // It's added up in front of you, a line at a time.
  const [lines, setLines] = useState(() => (added === name ? bill.points.length + 1 : 0));
  const [fresh] = useState(lines === 0);
  const paid = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (lines > bill.points.length) return void (added = name);
    const timer = setTimeout(() => {
      setLines(lines + 1);
      if (lines && lines <= bill.points.length) sound("count", { pitch: lines * 2 - 2, volume: 0.4 });
      if (lines === bill.points.length && up) sound("level", { volume: 0.7 });
    }, prefersReducedMotion() ? 0 : lines ? 360 : 700);
    return () => clearTimeout(timer);
  }, [lines, bill, up, name]);
  const done = lines > bill.points.length;
  // And when it's all been added up, somebody stamps it.
  useEffect(() => {
    const at = paid.current?.getBoundingClientRect();
    if (!fresh || !done || !at) return;
    const timer = setTimeout(() => {
      land({ x: at.x + at.width / 2, y: at.y + at.height / 2 }, 0.3);
      sound("thud", { pitch: 7, volume: 0.6, from: paid.current });
    }, 320);
    return () => clearTimeout(timer);
  }, [done, fresh]);
  const counted = before + bill.points.slice(0, Math.max(0, lines - 1)).reduce((sum, { many }) => sum + many, 0);
  const next = nextChair(counted) ?? { at: counted, from: 0, name: "", more: 0 };
  const row = (what: React.ReactNode, amount: number, kind?: string) => <div data-kind={kind}><dt>{what}</dt><dd>{amount > 0 && kind === "in" ? "+" : ""}{pounds(amount)}</dd></div>;
  return (
    <div className="gavel-after">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <section className="gavel-receipt" data-goes="paper" aria-labelledby="gavel-bill">
        {bill.bought.length > 0 && done && <span ref={paid} className="gavel-paid" data-fresh={fresh || undefined}><Stamp lot={name} word="Paid" yours /></span>}
        <h1 id="gavel-bill" className="text-heading font-semibold">The bill</h1>
        <p className="mb-4 pe-28 text-small opacity-75">Sale {bill.number}, {bill.name}. <span className="inline-block">Paddle {chairs[bill.from].paddle}.</span></p>
        <dl>
          {bill.bought.map(({ lot, price }) => <div key={lot}><dt>{lotOf(lot).title}</dt><dd>{pounds(price)}</dd></div>)}
          {!bill.bought.length && <div><dt className="text-pretty">Nothing bought. The house thanks you for the use of your ears.</dt><dd>{pounds(0)}</dd></div>}
          {bill.bought.length > 0 && <>{row("The house’s fifth", bill.premium)}{row(`String, ${bill.bought.length} at £3`, bill.string)}{row("To pay", bill.total, "sum")}</>}
          {bill.sold.map(({ lot, price, to }) => <div key={lot} data-kind="in"><dt>{lotOf(lot).title}, to {to === "you" ? "you" : bidderOf(to).called}, less a tenth</dt><dd>+{pounds(price - Math.round(price * COMMISSION))}</dd></div>)}
          {bill.back.map((lot) => <div key={lot}><dt>{lotOf(lot).title}</dt><dd>came home</dd></div>)}
          {row(<>From your aunt. <span className="opacity-75">{aunts[Math.min(bill.number, aunts.length) - 1]}</span></>, bill.aunt, "in")}
          {row("In the purse now", house.purse, "sum")}
        </dl>
        <p className="mt-4 text-body text-pretty">{bill.kept ? (bill.promise ? `You said ${pounds(bill.promise)}, and you meant it. We’ve written that down.` : "You said you’d only look, and you only looked. Remarkable.") : `You said ${pounds(bill.promise)}. We won’t bring it up. We’ve written it down, though.`}</p>
      </section>

      <div className="grid content-start gap-6">
        {bill.bought.length > 0 && (
          <section aria-label="What you won" className="gavel-won" style={{ "--many": Math.max(2, bill.bought.length) } as React.CSSProperties}>
            {bill.bought.map(({ lot }) => <Still key={lot} lot={lot} label={lotOf(lot).title} data-goes={lot} />)}
          </section>
        )}
        <section aria-labelledby="gavel-thought">
          <h2 id="gavel-thought" className="text-title font-semibold">What they thought of you</h2>
          <ul className="gavel-points">
            {bill.points.map(({ why, many }, index) => <li key={why} data-shown={lines > index + 1 || done || undefined}><span>{why}</span><span className="font-medium tabular-nums">{many > 0 ? "+" : "−"}{Math.abs(many)}</span></li>)}
          </ul>
          <div className="flex items-center gap-4">
            <span className="gavel-sum w-14"><Ticker>{counted}</Ticker></span>
            <div className="min-w-0 flex-1"><Meter label="Until a better chair" value={Math.max(0, counted - next.from)} max={Math.max(1, next.at - next.from)} format={() => `${counted} of ${next.at}`} /></div>
          </div>
          <p className="mt-2 text-body text-ink-2" aria-live="polite">{!done ? " " : up ? `They’ve found you something better: ${lower(chairs[bill.to].name)}. You’re number ${chairs[bill.to].paddle} now.` : bill.to < bill.from ? `Your chair has been moved back: ${lower(chairs[bill.to].name)}.` : nextChair(house.standing) ? `${nextChair(house.standing)!.more} more and there’s a better chair in it.` : "Nobody sits better than you."}</p>
        </section>
        {up && <div className="gavel-promoted" data-shown={done || undefined}><Invitation house={house} sale={coming(house)} /></div>}
        <div className="gavel-go">
          <ButtonLink variant="primary" size="lg" className="gavel-first" href={hrefOf("desk")}>The next sale</ButtonLink>
          {bill.bought.length > 0 && <Button size="lg" onClick={() => go("shelf", undefined, { carry: bill.bought.map(({ lot }) => lot) })}>Put {bill.bought.length === 1 ? "it" : "them"} on the shelf</Button>}
        </div>
      </div>
    </div>
  );
}
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
