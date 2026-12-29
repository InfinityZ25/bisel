import { Button, Hand, HandTarget, NumberStepper, PlayedCard } from "@bisel/react";
import { ArrowDownWideNarrow, Shuffle } from "lucide-react";
import { useRef, useState } from "react";

import { CardBack, CardFront, nameOf, pack, suits, type PlayingCard } from "../parts/cards.js";

const first = pack[25];
const deal = () => ({ hand: pack.slice(0, 6), pile: pack.slice(6).filter((card) => card !== first), table: [first] });
const byId = new Map(pack.map((card) => [card.id, card]));

/** A small game: a card goes on one of its own suit or its own number, and when none does you draw. Point at a card, pull it out, and put it down or throw it. It lands with the speed it left with. */
export function FollowSuit() {
  const [{ hand, pile, table }, setGame] = useState(deal);
  const stock = useRef<HTMLDivElement>(null);
  const top = table[table.length - 1];
  const full = hand.length >= 12;
  const fits = (card: PlayingCard) => card.suit === top.suit || card.rank === top.rank;
  const draw = () => setGame((now) => ({ ...now, hand: [...now.hand, ...now.pile.slice(0, 1)], pile: now.pile.slice(1) }));
  return (
    <div className="grid w-full max-w-xl justify-items-center gap-2">
      <div className="flex items-center gap-8 pb-2">
        <button type="button" onClick={draw} disabled={!pile.length || full} className="press group relative w-26 cursor-pointer rounded-card outline-offset-4 outline-focus focus-visible:outline-2 disabled:cursor-default disabled:opacity-45" aria-label={full ? "Your hand is full" : `Draw a card, ${pile.length} left`}>
          <span className="absolute inset-0 translate-x-[5px] translate-y-[5px] rounded-card bg-[oklch(0.87_0.02_88)] shadow-card" /><span className="absolute inset-0 translate-x-[2.5px] translate-y-[2.5px] rounded-card bg-[oklch(0.92_0.018_88)] shadow-card" />
          <PlayedCard key={pile[0]?.id} ref={stock} id={pile[0]?.id ?? ""} down back={<CardBack />}>{null}</PlayedCard>
        </button>
        <HandTarget name="table" label="the table" accepts={(id) => fits(byId.get(id)!)} className="aspect-5/7 w-26">
          {table.slice(-3).map((card, at, shown) => <PlayedCard key={card.id} id={card.id} back={<CardBack />} className="absolute! inset-0" style={{ rotate: `${((card.rank * 7 + suits.indexOf(card.suit) * 5) % 15) - 7}deg`, zIndex: at === shown.length - 1 ? undefined : 0 }}><CardFront card={card} /></PlayedCard>)}
        </HandTarget>
      </div>
      <Hand
        label="Your cards"
        cards={hand}
        cardName={nameOf}
        renderCard={(card) => <CardFront card={card} />}
        back={<CardBack />}
        from={stock}
        targets={["table"]}
        playable={fits}
        onPlay={(card) => setGame((now) => ({ ...now, hand: now.hand.filter((each) => each !== card), table: [...now.table, card] }))}
        onReorder={(cards) => setGame((now) => ({ ...now, hand: cards }))}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" icon={<Shuffle />} onClick={() => setGame((now) => ({ ...now, hand: now.hand.map((card, at) => ({ card, by: (at * 5 + 3) % 7 })).sort((a, b) => a.by - b.by || a.card.rank - b.card.rank).map(({ card }) => card) }))}>Shuffle</Button>
        <Button size="sm" icon={<ArrowDownWideNarrow />} onClick={() => setGame((now) => ({ ...now, hand: [...now.hand].sort((a, b) => suits.indexOf(a.suit) - suits.indexOf(b.suit) || a.rank - b.rank) }))}>Sort</Button>
        <Button size="sm" variant="ghost" onClick={() => setGame(deal())}>Deal again</Button>
      </div>
    </div>
  );
}

const crops: PlayingCard[] = [{ id: "a", suit: "leaf", rank: 3 }, { id: "b", suit: "sun", rank: 8 }, { id: "c", suit: "tide", rank: 5 }, { id: "d", suit: "leaf", rank: 7 }, { id: "e", suit: "peak", rank: 4 }];
const beds = ["North bed", "Middle bed", "South bed"];

/** Several places to put them. The ones that would take a card say so while it's in the hand. Press a card instead of dragging it and it asks where. */
export function SeveralPlaces() {
  const [where, setWhere] = useState<Record<string, string>>({});
  return (
    <div className="grid w-full max-w-lg gap-4">
      <div className="grid grid-cols-3 gap-4 px-2 sm:gap-6">
        {beds.map((bed) => {
          const card = crops.find((each) => where[each.id] === bed);
          return (
            <HandTarget key={bed} name={bed} label={bed} accepts={() => !card} className="grid aspect-5/7 place-items-center">
              {({ aimed }) => (card ? <PlayedCard id={card.id} className="w-full"><CardFront card={card} /></PlayedCard> : <span className="px-2 text-center text-small text-ink-3">{aimed ? "Let go" : bed}</span>)}
            </HandTarget>
          );
        })}
      </div>
      <Hand label="Cards to place" cards={crops.filter((card) => !where[card.id])} cardName={nameOf} renderCard={(card) => <CardFront card={card} />} targets={beds} onPlay={(card, bed) => setWhere((now) => ({ ...now, [card.id]: bed! }))} />
      <Button size="sm" variant="ghost" className="justify-self-center" onClick={() => setWhere({})}>Take them back</Button>
    </div>
  );
}

/** From one card to twelve, in any width. Slide a finger along them to look, and up to take the one you're on. */
export function HowMany() {
  const [count, setCount] = useState(12);
  return (
    <div className="grid w-full max-w-2xl justify-items-center gap-3">
      <Hand label="A hand of any size" cards={pack.slice(10, 10 + count)} cardName={nameOf} renderCard={(card) => <CardFront card={card} />} targets={[]} />
      <NumberStepper aria-label="Cards" value={count} onValueChange={(next) => setCount(next ?? 1)} min={1} max={12} />
    </div>
  );
}
