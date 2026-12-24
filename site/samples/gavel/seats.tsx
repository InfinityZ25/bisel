/* The room, from where the hammer is. You can see who's about to: they lean. */
import { bidders, type BidderId } from "./bidders.js";
import { PaddleSign, Portrait } from "./seat.js";
import type { SaleState } from "./sale.js";

/** Whoever is going to bid within this long is already on the edge of their chair. */
export function Seats({ state }: { state: SaleState }) {
  const { leader, out, bids, keen, phase } = state;
  const last = bids[0]?.by;
  const live = phase === "open" || phase === "once" || phase === "twice" || phase === "falling" || phase === "shown";
  const is = (who: BidderId) => (leader === who ? "leads" : !live ? "in" : out.includes(who) ? "out" : keen[who] !== undefined ? "keen" : "in");
  return (
    <ol className="gavel-seats" aria-label="In the room">
      {bidders.map((each) => (
        <li key={each.id} data-seat={each.id} data-is={is(each.id)} data-last={last === each.id || undefined}>
          <span className="sr-only">{each.name}, paddle {each.paddle}{is(each.id) === "leads" ? ", has it" : is(each.id) === "out" ? ", is out" : ""}</span>
          <span aria-hidden className="gavel-seat-in" data-hop={0.8}>
            <PaddleSign number={each.paddle} className="gavel-seat-sign" />
            <Portrait who={each.id} className="gavel-seat-face" />
          </span>
          <span aria-hidden className="gavel-seat-name">{each.name.replace(/^Somebody’s nephew$/, "The nephew").replace(/^The telephone$/, "Telephone").replace("Mrs Quillfeather", "Mrs Q.").replace("Colonel ", "Col. ").replace("Dame Isolde Crumb", "Dame Isolde")}</span>
        </li>
      ))}
    </ol>
  );
}
