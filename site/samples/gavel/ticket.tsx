/* The lot's ticket, on card. The figure is on it, and so is whatever the hammer leaves. Under it is the evening so far. */
import { Ticker, cn } from "@bisel/react";

import { bidderOf, type Who } from "./bidders.js";
import type { Room } from "./engine.js";
import { opinion, type House } from "./house.js";
import { pounds } from "./money.js";
import type { Result } from "./sale.js";
import { Portrait } from "./seat.js";
import { Stamp, crooked } from "./stamp.js";
import type { Swing } from "./throw.js";

const called = (who: Who) => (who === "you" ? "you" : bidderOf(who).called);
export const isYours = ({ to, own }: Result) => to === "you" && !own;

export function Ticket({ room, house, arm }: { room: Room; house: House; /** What your arm would bid if it came down now: the hand covers the paddle, so it's read here. */ arm: Swing | null }) {
  const { state } = room;
  const { lot, phase, price, leader, ask, bids, entry, index, results } = state;
  const sold = phase === "sold" || (phase === "over" && leader !== null);
  const mine = opinion(lot, house.seen[lot.id]?.length ?? 0);
  const figure = price ?? ask;
  return (
    <>
      {results.map((result, at) => at < index && <Filed key={result.lot} result={result} number={at + 1} ago={index - at} />)}
      <article key={index} className="gavel-ticket" data-goes="paper" data-with={leader === "you" && entry.reserve === undefined ? "you" : undefined} data-long={figure >= 1000 || undefined} data-sold={sold || undefined} data-hop="0.35">
        <header>
          <p className="gavel-ticket-lot">Lot {index + 1}{entry.reserve !== undefined && ", yours"}{entry.letter && ", with your letter"}</p>
          <h2 className="gavel-ticket-title">{lot.title}</h2>
          <p className="gavel-ticket-worth">House says {pounds(lot.estimate[0])}–{lot.estimate[1].toLocaleString("en-GB")}{mine && <span className="text-ink-2">. You say {pounds(mine[0])}–{mine[1].toLocaleString("en-GB")}</span>}</p>
        </header>
        <div className="gavel-ticket-now">
          <div className="min-w-0">
            <p className={cn("gavel-price", price === null && "text-ink-3")}><Ticker>{pounds(figure)}</Ticker></p>
            <p className="gavel-with">
              {leader && leader !== "you" && <span className="gavel-with-face"><Portrait who={leader} /></span>}
              {price === null ? (phase === "passed" ? "Nobody" : "to begin with") : sold ? `to ${called(leader!)}` : `with ${called(leader!)}`}
            </p>
          </div>
          <div data-block className="gavel-block">
            {/* The ink is wet before it's needed. The first stamp a browser draws takes it a while, and that would be at the blow. */}
            {(phase === "twice" || phase === "falling") && <span className="gavel-inked"><Stamp lot={lot.id} yours={leader === "you" && entry.reserve === undefined} /></span>}
            {sold ? (
              <span className="gavel-pressed" style={{ "--crooked": `${crooked(lot.id).angle}deg` } as React.CSSProperties}><Stamp lot={lot.id} yours={leader === "you" && entry.reserve === undefined} /></span>
            ) : arm ? (
              <p aria-hidden className="gavel-reach" data-way={arm.way}><span>You</span><b>{arm.amount === null ? "Nothing" : <Ticker>{pounds(arm.amount)}</Ticker>}</b></p>
            ) : (
              <ol aria-hidden className="gavel-past">
                {bids.slice(1, 4).map((bid) => <li key={bid.at}><span>{called(bid.by)}</span><span className="tabular-nums">{pounds(bid.amount)}</span></li>)}
              </ol>
            )}
          </div>
        </div>
      </article>
    </>
  );
}

/** One from before, underneath. Nobody has tidied them, and what was stamped on them is still there. */
function Filed({ result, number, ago }: { result: Result; number: number; ago: number }) {
  const lean = [1.5, -1.1, 0.9, -1.6, 1.2][number % 5];
  return (
    <div aria-hidden className="gavel-ticket-old" data-hop={ago < 3 ? 0.5 - ago * 0.12 : undefined} data-yours={isYours(result) || undefined} style={{ "--ago": Math.min(4, ago), "--lean": `${lean}deg`, "--aside": `${[5, -6, 3, -4, 7][number % 5]}px` } as React.CSSProperties}>
      <p className="gavel-filed">Lot {number}<b>{result.to ? pounds(result.price) : "Nobody"}</b></p>
      {result.to && <Stamp lot={result.lot} yours={isYours(result)} />}
    </div>
  );
}
