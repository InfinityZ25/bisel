import { Button, Flip, cn } from "@bisel/react";
import { useState } from "react";

import { CardBack, CardFront, pack } from "../parts/cards.js";
import { WindowPicture } from "../parts/pictures.js";

/** Press it, or take it by an edge and turn it. Stop half way, turn it back, throw it and it spins. What's written on the back can't be reached until it faces you. */
export function Postcard() {
  return (
    <Flip
      className="aspect-3/2 w-full max-w-md"
      back={
        <div className="grid h-full grid-cols-[1.25fr_1fr] gap-3 p-4 sm:gap-4 sm:p-6">
          <p className="border-e border-line pe-3 text-small text-ink sm:pe-4 sm:text-title">The window seat is in. Come and see it before the oranges are over.<span className="mt-2 block text-ink-2">Noémie</span></p>
          <div className="flex min-w-0 flex-col justify-between">
            <span className="h-13 w-10 self-end overflow-clip rounded-mark sm:h-16 sm:w-13"><CardFront card={{ id: "stamp", suit: "sun", rank: 6 }} /></span>
            <address className="grid text-small text-ink-2 not-italic *:border-b *:border-line *:py-1 sm:*:py-1.5"><span>Maren Holt</span><span>The workshop</span><span>4 Quay Lane</span></address>
          </div>
        </div>
      }
    >
      <WindowPicture aria-label="A window seat over the harbour" />
    </Flip>
  );
}

const deal = [...pack.slice(0, 6), ...pack.slice(0, 6)].map((card, at) => ({ card, key: at })).sort((a, b) => ((a.key * 7) % 12) - ((b.key * 7) % 12));

/** Find the pairs. Each knows which side it's on, or is told: here the game turns back two that don't match. */
export function Pairs() {
  const [found, setFound] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const turn = (key: number) => {
    const now = open.length === 2 ? [key] : [...open, key];
    setOpen(now);
    const [one, other] = now.map((each) => deal.find((tile) => tile.key === each)!.card.id);
    if (one !== other) return;
    setFound([...found, one]);
    setOpen([]);
  };
  const done = found.length === deal.length / 2;
  return (
    <div className="grid w-full max-w-md justify-items-center gap-4">
      <div className="grid w-full grid-cols-4 gap-2.5 sm:gap-3">
        {deal.map(({ card, key }, at) => {
          const up = open.includes(key) || found.includes(card.id);
          return (
            <Flip key={key} label={up ? `${at + 1}, ${card.rank} of ${card.suit}` : `Turn over card ${at + 1}`} flipped={up} onFlippedChange={(flipped) => flipped && turn(key)} back={<CardFront card={card} />} className={cn("aspect-5/7", found.includes(card.id) && "pointer-events-none")}>
              <CardBack />
            </Flip>
          );
        })}
      </div>
      <Button size="sm" variant={done ? "primary" : "ghost"} onClick={() => { setFound([]); setOpen([]); }}>{done ? "All six. Again" : "Start again"}</Button>
    </div>
  );
}

const questions = [
  { ask: "What does a rebate do?", answer: "It’s a step cut along an edge, so that something sits in it: a pane, a back, a door." },
  { ask: "Why does a drawer stick in August?", answer: "Wood takes water from the air and swells across the grain, never along it." },
];

/** Turned over like a calendar on a wall, for what's read in lines. The colour of each side is yours. */
export function Questions() {
  return (
    <div className="grid w-full max-w-2xl gap-5 sm:grid-cols-2">
      {questions.map(({ ask, answer }) => (
        <Flip key={ask} axis="over" label={ask} className="min-h-40" back={<p className="grid h-full content-center bg-accent-soft p-6 text-body text-accent-ink">{answer}</p>}>
          <p className="grid h-full content-center p-6 text-heading font-semibold text-ink">{ask}</p>
        </Flip>
      ))}
    </div>
  );
}
