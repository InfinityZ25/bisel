/* A fight on the table: what's there, the coal between you and it, and your hand. */
import { Hand, HandTarget, refuse, sound } from "@bisel/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { CardBack, CardFace, CardWords, sayCard } from "./card.js";
import css from "./css/fight.css?inline";
import small from "./css/fight-small.css?inline";
import tray from "./css/tray.css?inline";
import { FoeSpot, beastFor } from "./foe.js";
import { CoalSpot, useRoom } from "./room.js";
import { aimOf, figureOf, recipeOf, type Card } from "./rules/cards.js";
import { canPlay, costNow, idle, idleOn, type Fight, type Foe } from "./rules/fight.js";
import { coldAfter, coldNow, fates, figureNow } from "./rules/foresee.js";
import type { Run } from "./rules/run.js";
import { cutAhead } from "./picture.js";
import { makeShow } from "./show.js";
import { doing, getState, hurry, watch, type State } from "./store.js";
import { leaveIt, takeUp } from "./throw.js";
import { Ashes, EndTurn, Gauge, Habits, Hint, Pile, Warmth, useBurnt } from "./tray.js";

export default function FightView({ state, run, shown, fight }: { state: State; run: Run; shown: Run; fight: Fight }) {
  const { busy, theirs } = state;
  const stage = useRoom();
  const root = useRef<HTMLDivElement>(null);
  const air = useRef<HTMLDivElement>(null);
  const pile = useRef<HTMLButtonElement>(null);
  const boards = useRef(new Map<string, HTMLCanvasElement>());
  const [up, setUp] = useState<string | null>(null);
  const telling = useRef(0);
  const look = (id: string | null) => {
    clearTimeout(telling.current);
    telling.current = 0;
    setUp(id);
  };

  /* Who's there, in the room behind. */
  const cast = fight.foes.map((foe) => `${foe.id} ${beastFor(foe)}`).join();
  const settled = useRef(false);
  useLayoutEffect(() => {
    if (!stage) return;
    stage.cast(fight.foes.filter((foe) => foe.life > 0 || settled.current).flatMap((foe) => {
      const canvas = boards.current.get(foe.id);
      return canvas ? [{ id: foe.id, beast: beastFor(foe), canvas }] : [];
    }), settled.current ? false : shown.place.at === "fight" && fight.turn > 1);
    settled.current = true;
    // Who they are is all that matters here: how they are is the show's.
  }, [stage, cast]);
  useEffect(() => () => stage?.cast([], true), [stage]);
  useEffect(() => {
    if (!stage || !root.current) return;
    const screen = root.current.closest<HTMLElement>("[data-screen]")!;
    return watch(makeShow(screen, stage));
  }, [stage]);
  useEffect(() => cutAhead(run.deck.map((card) => card.kind)), []);
  // Somebody who caught up, or came back later, finds the fallen already gone.
  useEffect(() => {
    if (!busy) for (const foe of fight.foes) if (foe.life <= 0) stage?.leave(foe.id, true);
  }, [stage, busy, fight.foes]);

  /* The hand. What a card can do is asked of how things are, not of how they still look. */
  const truth = run.place.at === "fight" ? run.place.fight : fight;
  const cardOf = (id: string) => truth.hand.find((card) => card.id === id);
  const foeOf = (id: string) => truth.foes.find((foe) => foe.id === id);
  /** What a card is wasted on doesn't open for it. */
  const wasted = (card: Card, foe: Foe) => idleOn(run, truth, card, foe);
  const takes = useRef((_card: string, _where: string): boolean => false);
  takes.current = (id, where) => {
    const card = cardOf(id);
    if (!card) return false;
    const aim = truth.asks ? "coal" : aimOf(card.kind);
    const foe = foeOf(where);
    return aim === "one" ? !!foe && !wasted(card, foe) : where === (aim === "every" ? "room" : "coal");
  };
  const ids = truth.foes.map((foe) => foe.id).join();
  const accepts = useMemo(() => Object.fromEntries(["room", "coal", ...ids.split(",")].map((where) => [where, (card: string) => takes.current(card, where)])), [ids]);
  const figures = useCallback((card: Card) => (name: Parameters<typeof figureOf>[1]) => figureNow(run, fight, card, name), [run, fight]);
  // A card is only drawn again when something about it could be different.
  const mood = `${fight.kindling} ${fight.lit} ${fight.warmth} ${shown.coal * 2 < shown.most} ${shown.charms.length}`;
  const price = (card: Card) => (recipeOf(card.kind).cost === "all" ? null : costNow(shown, fight, card));
  const face = useMemo(() => (card: Card) => <CardFace card={card} short cost={price(card)} figure={figures(card)} />, [mood]);
  const burnt = useBurnt(fight.hand);

  /* What would come of the card that's up. */
  const raised = up ? cardOf(up) : undefined;
  const ready = raised && !busy && !truth.asks && canPlay(run, truth, raised);
  const living = truth.foes.filter((foe) => foe.life > 0);
  const fate = useMemo(() => {
    if (!ready || aimOf(raised.kind) === "coal") return {};
    if (aimOf(raised.kind) === "every") return fates(run, { do: "play", card: raised.id });
    return Object.fromEntries(living.flatMap((foe) => {
      const one = wasted(raised, foe) ? undefined : fates(run, { do: "play", card: raised.id, on: foe.id })[foe.id];
      return one ? [[foe.id, one]] : [];
    }));
  }, [run, raised, ready]);
  const cold = useMemo(() => coldNow(run), [run]);
  const then = useMemo(() => {
    if (!ready) return null;
    const aim = aimOf(raised.kind);
    return aim === "one" && living.length > 1 ? null : coldAfter(run, { do: "play", card: raised.id, ...(aim === "one" && { on: living[0]?.id }) });
  }, [run, raised, ready]);
  const no = (foe: Foe) => {
    const there = raised && !busy && !truth.asks && aimOf(raised.kind) === "one" && foeOf(foe.id);
    return there && wasted(raised, there) ? "Not burning" : undefined;
  };

  /* Let go of over something that won't have it, the reason stays long enough to be read. */
  const lately = useRef({ raised, busy });
  lately.current = { raised, busy };
  useEffect(() => {
    const letGo = ({ clientX: x, clientY: y }: globalThis.PointerEvent) => {
      const { raised: card, busy: going } = lately.current;
      if (!card || going || !root.current?.querySelector(".embers-hand [data-held]")) return;
      for (const place of root.current.querySelectorAll<HTMLElement>("[data-target]:not([data-open])")) {
        const box = place.getBoundingClientRect();
        if (x < box.left || x > box.right || y < box.top || y > box.bottom || !idleHere(card, place.dataset.target!)) continue;
        tell(card, place);
        return;
      }
    };
    addEventListener("pointerup", letGo, true);
    return () => {
      clearTimeout(telling.current);
      removeEventListener("pointerup", letGo, true);
    };
  }, []);
  const tell = (card: Card, place: HTMLElement) => {
    look(card.id);
    telling.current = window.setTimeout(look, 1600, null);
    refuse(place.parentElement!.querySelector(".embers-plate") ?? place);
    sound("bad", { volume: 0.35, kit: "wood" });
  };
  const idleHere = (card: Card, where: string) => {
    const now = getState().run;
    if (now?.place.at !== "fight" || now.place.fight.asks) return false;
    const foe = now.place.fight.foes.find((each) => each.id === where);
    return foe ? idleOn(now, now.place.fight, card, foe) : where === "coal" && aimOf(card.kind) === "coal" && idle(now, now.place.fight, card);
  };

  const play = (card: Card, target: string | null) => {
    if (!target) return;
    takeUp(air.current, card.id);
    burnt.add(card.id);
    const done = truth.asks ? doing({ do: "feed", card: card.id }) : doing({ do: "play", card: card.id, ...(target.startsWith("foe") && { on: target }) });
    if (!done || !getState().busy) leaveIt();
  };

  /* With a thumb, the card can be pressed and then what it's for. The hand only knows of pressing the card again. */
  const meant = useRef<{ card: Card; where: string; x: number; y: number } | null>(null);
  const point = (event: PointerEvent<HTMLElement>) => {
    meant.current = null;
    if (busy) return hurry();
    const place = event.pointerType === "touch" && raised ? (event.target as Element).closest<HTMLElement>("[data-target]:not([data-open])") : null;
    if (!place || !raised) return;
    const name = place.dataset.target!;
    const where = !truth.asks && aimOf(raised.kind) === "every" && name.startsWith("foe") ? "room" : name;
    if ((truth.asks || canPlay(run, truth, raised)) && takes.current(raised.id, where)) meant.current = { card: raised, where, x: event.clientX, y: event.clientY };
    // Once the hand has put it down again.
    else if (idleHere(raised, name)) setTimeout(tell, 0, raised, place);
  };
  const press = ({ clientX, clientY }: PointerEvent<HTMLElement>) => {
    const { card, where, x, y } = meant.current ?? {};
    meant.current = null;
    if (card && Math.hypot(clientX - x!, clientY - y!) < 12) play(card, where!);
  };

  return (
    <div ref={root} className="embers-fight" data-busy={busy || undefined} data-asks={fight.asks ? "" : undefined} data-over={living.length ? undefined : ""} style={{ "--foes": fight.foes.length } as CSSProperties} onPointerDown={point} onPointerUp={press}>
      <style dangerouslySetInnerHTML={{ __html: css + tray + small }} />
      <HandTarget name="room" label="everything there" accepts={accepts.room} bare className="embers-target embers-target-room" />
      <ul aria-label="What’s there" className="embers-foes">
        {fight.foes.map((foe, at) => (
          <FoeSpot
            key={foe.id}
            foe={foe}
            fate={fate[foe.id]}
            no={no(foe)}
            count={fight.foes.length}
            at={at}
            accepts={accepts[foe.id]}
            board={(element) => {
              if (element) boards.current.set(foe.id, element);
              return () => void boards.current.delete(foe.id);
            }}
          />
        ))}
      </ul>
      <HandTarget name="coal" label="the coal" accepts={accepts.coal} bare className="embers-target embers-hearth"><CoalSpot shelter={fight.shelter} kindling={fight.kindling} /></HandTarget>

      <div className="embers-reading" data-up={raised ? "" : undefined}>
        <Gauge shown={shown} fight={fight} loss={busy ? 0 : cold.coal} />
        <p className="embers-caption">
          {truth.asks ? <span>Give the coal a card. It’s gone for this fight.</span> : raised && <span><b>{recipeOf(raised.kind).name}.</b> <CardWords card={raised} figure={figures(raised)} /></span>}
        </p>
      </div>
      <div className="embers-tray">
        {!state.told && <Hint fight={fight} under={!!raised} />}
        <Pile ref={pile} cards={fight.pile.length} />
        <Warmth fight={fight} />
        <Hand
          label="Your hand"
          cards={fight.hand}
          renderCard={face}
          cardName={(card) => sayCard(card, { cost: price(card), figure: figures(card) })}
          back={<CardBack />}
          from={pile}
          playable={(card) => !!truth.asks || canPlay(run, truth, card)}
          onRaise={(card) => (card || !telling.current) && look(card?.id ?? null)}
          onPlay={play}
          cardWidth="var(--deal)"
          className="embers-hand"
        />
        <Ashes cards={fight.ashes} burnt={burnt} />
        <Habits habits={fight.habits} />
        <EndTurn cold={cold} then={then} quiet={busy} spent={!truth.asks && !theirs && !truth.hand.some((card) => canPlay(run, truth, card))} off={!living.length} />
      </div>
      <div ref={air} aria-hidden className="embers-leaps" />
    </div>
  );
}
