/* Your side of the table: what's left of the coal, the piles, the warmth, what goes on burning, and the end of the turn. */
import { Button, Meter, PlayedCard, Popover } from "@bisel/react";
import { useEffect, useRef, useState, type Ref } from "react";

import { openBook } from "./book-state.js";
import { CardBack, CardFace } from "./card.js";
import { Chip } from "./foe.js";
import { Sign } from "./glyphs.js";
import { recipeOf, wordsOf, type Card } from "./rules/cards.js";
import { WARMTH, type Fight } from "./rules/fight.js";
import type { Cold } from "./rules/foresee.js";
import type { Run } from "./rules/run.js";
import { endTurn, wasTold } from "./store.js";

/** The last few of a pile, so that those that have just come can be seen coming. */
const TOP = 6;

export function Pile({ cards, ref }: { cards: number; ref: Ref<HTMLButtonElement> }) {
  const thick = Math.min(3, Math.ceil(cards / 4));
  return (
    <button ref={ref} type="button" aria-label={`Pile, ${cards} cards. Look through them`} onClick={() => openBook("deck")} className="embers-heap focus-ring press" data-side="start">
      <span className="embers-pile" data-empty={!cards || undefined}>
        {Array.from({ length: thick }, (_, at) => <span key={at} className="embers-card edge lifted" style={{ translate: `${at * -1.5}px ${at * -1.5}px` }}>{at === thick - 1 && <CardBack />}</span>)}
      </span>
      <span className="embers-heap-count tabular-nums">{cards}</span>
    </button>
  );
}

/**
 * One that lies there. If it went through the fire it isn't the card that left
 * the hand, and doesn't fly from it: it has another name until that's forgotten.
 */
function Ash({ card, burnt }: { card: Card; burnt: boolean }) {
  const [own, setOwn] = useState(!burnt);
  useEffect(() => {
    if (own) return;
    const later = setTimeout(setOwn, 900, true);
    return () => clearTimeout(later);
  }, [own]);
  return <PlayedCard id={own ? card.id : `burnt-${card.id}`} back={<CardBack />} data-burnt={burnt || undefined}><span className="embers-laid"><CardFace card={card} short /></span></PlayedCard>;
}
export function Ashes({ cards, burnt }: { cards: Card[]; /** Those that were played, and not just let go of. */ burnt: Set<string> }) {
  return (
    <button type="button" aria-label={`Ashes, ${cards.length} cards. Look through them`} data-ashes="" onClick={() => openBook("deck")} className="embers-heap focus-ring press" data-side="end">
      <span className="embers-pile" data-empty={!cards.length || undefined}>{cards.slice(-TOP).map((card) => <Ash key={card.id} card={card} burnt={burnt.has(card.id)} />)}</span>
      <span className="embers-heap-count tabular-nums">{cards.length}</span>
    </button>
  );
}

export function Warmth({ fight }: { fight: Fight }) {
  const most = Math.max(WARMTH, fight.warmth);
  return (
    <span role="img" aria-label={`${fight.warmth} warmth`} className="embers-warmth">
      <span key={fight.warmth} className="embers-warmth-figure tabular-nums">{fight.warmth}</span>
      <span className="embers-matches">{Array.from({ length: Math.min(8, most) }, (_, at) => <span key={at} data-out={at >= fight.warmth || undefined}><Sign of="warmth" /></span>)}</span>
    </span>
  );
}

/** The coal, in figures, beside the coal. */
export function Gauge({ shown, fight, loss }: { shown: Run; fight: Fight; /** What's about to go. */ loss: number }) {
  const going = Math.min(shown.coal, loss);
  return (
    <div className="embers-gauge floating-surface">
      <span className="embers-gauge-coal">
        <Sign of="coal" />
        <span role="img" aria-label={`${shown.coal} of ${shown.most} coal`} className="tabular-nums"><b key={shown.coal} className="embers-chip-much">{shown.coal}</b><span className="embers-of">/{shown.most}</span></span>
        <Meter label="Coal" max={shown.most} parts={[{ label: "Left", value: shown.coal - going, tone: "accent" }, { label: "About to go", value: going, tone: "muted" }]} />
      </span>
      {fight.shelter > 0 && <Chip sign="shelter" much={fight.shelter} label="Shelter" />}
      {fight.kindling > 0 && <Chip sign="kindling" much={fight.kindling} label="Kindling" />}
    </div>
  );
}

/** What stays until the fight is over. By name where there's room, and in full for whoever presses it. */
export function Habits({ habits }: { habits: Fight["habits"] }) {
  if (!habits.length) return null;
  const names = habits.map(({ kind }) => recipeOf(kind).name);
  return (
    <Popover
      label="Habits"
      side="top"
      className="w-72"
      trigger={
        <button type="button" aria-label={`Habits: ${names.join(", ")}`} data-many={habits.length > 2 || undefined} className="embers-habits floating-surface press focus-ring">
          <Sign of="habit" />
          <span className="embers-habits-many tabular-nums">{habits.length}</span>
          {names.map((name, at) => <span key={habits[at].id} className="embers-habit">{name}</span>)}
        </button>
      }
    >
      <ul className="grid gap-3 text-small">
        {habits.map((habit) => <li key={habit.id}><b className="font-semibold">{recipeOf(habit.kind).name}</b><br /><span className="text-ink-2">{wordsOf(habit)}</span></li>)}
      </ul>
    </Popover>
  );
}

/** The end of the turn, and under it what that would cost: now, and with the card that's up. */
export function EndTurn({ cold, then, quiet, spent, off }: { cold: Cold; then: Cold | null; /** Something's going on: it isn't said. */ quiet: boolean; /** There's nothing else left to do. */ spent: boolean; off: boolean }) {
  const says = (to: Cold) => (to.out ? "It goes out" : to.coal ? `−${to.coal} coal` : to.stopped ? "Held off" : "Nothing comes");
  const [now, next] = [says(cold), then && says(then)];
  const sign = cold.out || cold.coal ? "coal" : cold.stopped ? "shelter" : null;
  return (
    <Button variant={spent ? "primary" : "secondary"} size="lg" onClick={endTurn} disabled={off} data-sound="none" aria-label="End turn" aria-description={quiet ? undefined : now} className="embers-end">
      <span className="embers-end-words">
        <span>End turn</span>
        <span className="embers-forecast tabular-nums" data-out={(cold.out && !(then && !then.out)) || undefined} data-quiet={quiet || undefined}>
          {sign && <Sign of={sign} />}
          {next && next !== now ? <><s>{cold.out ? "Out" : cold.coal ? `−${cold.coal}` : "0"}</s><span>{then!.out ? "Out" : then!.coal ? `−${then!.coal}` : "0"} coal</span></> : <span>{now}</span>}
        </span>
      </span>
    </Button>
  );
}

/** What somebody is told in their first fight, a turn at a time. */
/** Said in the first fight there ever is. What's in italics is left out where there's only room for a line. */
export function Hint({ fight, under }: { fight: Fight; under: boolean }) {
  const { turn, played } = fight;
  useEffect(() => {
    if (turn > 2) wasTold();
    // Whoever is through a fight knows how it goes.
    if (turn === 2) return wasTold;
  }, [turn]);
  if (turn > 2 || fight.asks) return null;
  return (
    <p data-under={under || undefined} className="embers-hint floating-surface">
      {turn === 2 ? <><i>That’s all there is to it. </i>What the words mean is under <b>More</b>.</>
        : played ? <><i>You get three a turn. </i>When the warmth is spent, <b>end the turn</b><i>, and it’s theirs</i>.</>
          : <><b>Drag a card</b> onto what it’s for, or <span className="embers-by-mouse">just press it</span><span className="embers-by-thumb">press both</span>.<i> By every head is what it’s about to do.</i></>}
    </p>
  );
}

/** Keeps in mind which cards went through the fire. One that's in the hand again hasn't. */
export function useBurnt(hand: Card[]) {
  const burnt = useRef(new Set<string>());
  for (const card of hand) burnt.current.delete(card.id);
  return burnt.current;
}
