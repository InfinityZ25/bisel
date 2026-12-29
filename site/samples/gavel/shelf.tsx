/* What's yours, on boards, in the same light. Anything on them can go back to the room. */
import { Badge, Button, ButtonLink, Dialog, NumberStepper, sound, toast } from "@bisel/react";
import { useState } from "react";

import css from "./after.css?inline";
import { bidderOf } from "./bidders.js";
import { opinion, printed, tonight, type House } from "./house.js";
import { change, hrefOf } from "./keep.js";
import { lotOf } from "./lots.js";
import { COMMISSION, capital, pounds, say, stepAt, under } from "./money.js";
import { Still } from "./still.js";

/** So many of yours in one sale. It isn't your house. */
const MOST = 2;

export default function Shelf({ house }: { house: House }) {
  const [open, setOpen] = useState<string | null>(null);
  const { shelf } = house;
  const gone = Object.entries(house.gone).filter(([, { to }]) => to && to !== "you").sort((one, other) => other[1].sale - one[1].sale);
  const paid = shelf.reduce((sum, each) => sum + each.paid, 0);
  return (
    <div className="gavel-home">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="text-display font-semibold">Your shelf</h1>
        {shelf.length > 0 && <p className="text-body text-ink-2">{capital(say(shelf.length))} {shelf.length === 1 ? "thing" : "things"}, for {pounds(paid)} all in. Nobody could say you needed {shelf.length === 1 ? "it" : "them"}.</p>}
      </header>
      {shelf.length ? (
        <ul className="gavel-boards" data-few={shelf.length < 4 || undefined}>
          {shelf.map(({ lot }) => (
            <li key={lot}>
              <button type="button" className="focus-ring-inset gavel-owned" onClick={() => setOpen(lot)}>
                <Still lot={lot} data-goes={lot} />
                <span className="gavel-owned-name">{lotOf(lot).title}</span>
                {house.offered[lot] && <Badge className="gavel-owned-tag">{whereIs(house, lot)}</Badge>}
              </button>
            </li>
          ))}
          <li className="gavel-vacant"><p>Room for one more mistake</p></li>
        </ul>
      ) : (
        <div className="gavel-bare">
          <Spider />
          <p className="text-title font-medium">Nothing but a spider</p>
          <p className="mb-4 max-w-[34ch] text-center text-body text-pretty text-ink-2">It came with the shelf and it isn’t for sale. Win something, and they can keep each other company.</p>
          <ButtonLink href={hrefOf("catalogue")}>See what’s coming</ButtonLink>
        </div>
      )}
      {gone.length > 0 && (
        <section aria-labelledby="gavel-gone">
          <h2 id="gavel-gone" className="mb-2 text-title font-semibold">And where the others went</h2>
          <ul className="gavel-gone">
            {gone.map(([lot, { to, price }]) => (
              <li key={lot}>
                <Still lot={lot} />
                <span className="min-w-0"><span className="block truncate text-body font-medium">{lotOf(lot).title}</span><span className="block truncate text-small text-ink-3">{capital(bidderOf(to as Exclude<typeof to, "you" | null>).called)}, for {pounds(price)}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Thing lot={open} house={house} onClose={() => setOpen(null)} />
    </div>
  );
}
/** Something you've sent back: which sale it's in, and how that went. */
const whereIs = (house: House, lot: string) => {
  const went = tonight(house, lot);
  return went ? (went.to ? `Sold for ${pounds(went.price)}` : "Not sold") : `${printed(house, lot) ? "Tonight" : house.open ? "In the next sale" : "Next sale"}, from ${pounds(house.offered[lot])}`;
};

function Thing({ lot: id, house, onClose }: { lot: string | null; house: House; onClose: () => void }) {
  const [lot, setLot] = useState(id);
  if (id && id !== lot) setLot(id);
  return <Dialog open={id !== null} onClose={onClose} title={lot ? lotOf(lot).title : ""} description={lot ? lotOf(lot).by : undefined} size="sm" sheet>{lot && <Offer key={lot} lot={lot} house={house} onClose={onClose} />}</Dialog>;
}

function Offer({ lot: id, house, onClose }: { lot: string; house: House; onClose: () => void }) {
  const lot = lotOf(id);
  const owned = house.shelf.find((each) => each.lot === id);
  const offered = house.offered[id];
  const listed = printed(house, id);
  const went = tonight(house, id);
  const full = !offered && Object.keys(house.offered).filter((each) => !printed(house, each)).length >= MOST;
  const mine = opinion(lot, house.seen[id]?.length ?? 0);
  const [least, setLeast] = useState(() => under(Math.max(5, lot.estimate[0] * 0.8)));
  const offer = () => {
    change((now) => ({ ...now, offered: { ...now.offered, [id]: least } }));
    sound("slide");
    onClose();
    toast(`${lot.title} is in the next sale.`, { description: house.open ? "Not this one: tonight’s list is printed." : "You’ll have to sit on your hands.", action: { label: "Take it back", onSelect: () => back() } });
  };
  const back = () => change((now) => ({ ...now, offered: Object.fromEntries(Object.entries(now.offered).filter(([each]) => each !== id)) }));
  return (
    <div className="grid gap-4">
      <div className="gavel-offer"><Still lot={id} room /></div>
      <p className="text-body text-pretty text-ink-2">{lot.story}</p>
      <p className="text-body">You paid <b className="font-semibold tabular-nums">{pounds(owned?.paid ?? 0)}</b> for it, all in.{mine && <> You’d say it’s worth {pounds(mine[0])}–{mine[1].toLocaleString("en-GB")}.</>}</p>
      {listed ? (
        <p className="border-t border-line pt-4 text-body text-pretty text-ink-2">{went ? (went.to ? `Sold tonight, for ${pounds(went.price)}, to ${went.to === "you" ? "you" : bidderOf(went.to).called}. You’re paid when the sale’s over, and that’s when they come for it.` : "Nobody went that high tonight. It comes home when the sale’s over.") : `It’s on tonight’s list, from ${pounds(offered)}. It’s too late to think again, and that’s what lists are for.`}</p>
      ) : offered ? (
        <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
          <p className="text-body text-ink-2">In the next sale, from {pounds(offered)}.</p>
          <Button onClick={() => (back(), onClose(), sound("drop"))}>Take it back</Button>
        </div>
      ) : (
        <div className="grid gap-3 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-4">
            <span id="gavel-least" className="text-body font-medium">Not for less than</span>
            <NumberStepper aria-labelledby="gavel-least" value={least} min={5} max={9000} step={stepAt(least)} format={pounds} onValueChange={setLeast} disabled={full} />
          </div>
          <p className="text-small text-pretty text-ink-3">{full ? "Two of yours are in the next sale already. The house would like to sell something of its own." : `The room bids, and the house keeps a tenth: at that price you’d get ${pounds(least - Math.round(least * COMMISSION))}.`}</p>
          <Button variant="primary" disabled={full} onClick={offer}>Send it back to the room</Button>
        </div>
      )}
    </div>
  );
}

/** Lives there. The web and what hangs from it are two drawings: one alone can swing without the page being laid out for it. */
const Spider = () => (
  <>
    <svg viewBox="0 0 200 150" aria-hidden className="gavel-spider">
      <path d="M150 0C146 34 118 62 60 74M150 0C132 22 96 34 66 32M150 0C152 40 150 70 142 92M150 0L98 72M150 0L128 84" fill="none" stroke="var(--bisel-line-strong)" strokeWidth="1" />
      <path d="M134 24Q120 26 116 40M142 36Q124 40 108 58M147 52Q134 56 117 78M121 26Q112 34 106 34" fill="none" stroke="var(--bisel-line-strong)" strokeWidth="1" />
    </svg>
    <svg viewBox="0 0 200 150" aria-hidden className="gavel-spider gavel-spider-hangs">
      <path d="M108 58V104" stroke="var(--bisel-line-field)" strokeWidth="1" />
      <path d="M108 112C98 100 92 104 88 114M108 112C98 108 92 112 90 124M108 112C118 100 124 104 128 114M108 112C118 108 124 112 126 124M106 114C100 116 98 122 98 130M110 114C116 116 118 122 118 130" fill="none" stroke="var(--legs)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="108" cy="115" r="7.5" fill="var(--body)" /><path d="M108 107.500A7.500 7.500 0 0 1 113 120A9 9 0 0 0 108 107.500Z" fill="var(--shine)" /><circle cx="108" cy="106" r="4" fill="var(--legs)" />
    </svg>
  </>
);
