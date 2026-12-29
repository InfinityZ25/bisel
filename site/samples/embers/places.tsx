/* Where you stop: the shelf by the door, what's left after a fight, a fire, a trader, and what's lying in the snow. */
import { Button, burst, cn, refuse, sound } from "@bisel/react";
import { useEffect, useRef, type ReactNode } from "react";

import type { SceneName } from "./art/scenes.js";
import { CardFace, ShownCard, sayCard } from "./card.js";
import { Sign } from "./glyphs.js";
import { Picture } from "./picture.js";
import { CoalSpot } from "./room.js";
import { recipeOf, type Card, type CardName } from "./rules/cards.js";
import { charms, type CharmName } from "./rules/charms.js";
import { findOf } from "./rules/finds.js";
import { canSeason } from "./rules/loot.js";
import { LEFT, restOf, type Good, type Place, type Run } from "./rules/run.js";
import { doing } from "./store.js";

type At<Where extends Place["at"]> = { run: Run; place: Extract<Place, { at: Where }> };

/** Straight onto the table, where the coal lights it. */
function Table({ title, words, children, actions }: { title: ReactNode; words?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="embers-place embers-spread">
      <div className="embers-spread-head embers-above floating-surface"><h2>{title}</h2>{words && <p>{words}</p>}</div>
      {children}
      {actions && <div className="embers-spread-foot">{actions}</div>}
      <CoalSpot className="embers-spread-coal" />
    </div>
  );
}
/** Somewhere with a picture of it. */
function Stop({ scene, title, words, children, actions, wide }: { scene: SceneName; title: ReactNode; words?: ReactNode; children?: ReactNode; actions?: ReactNode; wide?: boolean }) {
  return (
    <div className="embers-place embers-stopped">
      <CoalSpot className="embers-stopped-coal" />
      <section data-wide={wide || undefined} className="embers-panel edge lifted">
        <div className="embers-panel-print"><Picture kind="scene" name={scene} /></div>
        <div className="embers-panel-body">
          <h2 className="text-heading font-semibold text-balance">{title}</h2>
          {words && <p className="embers-panel-words">{words}</p>}
          {children}
        </div>
        {actions && <div className="embers-panel-foot">{actions}</div>}
      </section>
    </div>
  );
}

/** One of a few things to do, as a button that says what comes of it. */
export function Choice({ icon, says, gives, onClick, disabled, className }: { icon?: ReactNode; says: ReactNode; gives?: ReactNode; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" data-choice aria-disabled={disabled || undefined} onClick={(event) => (disabled ? refuse(event.currentTarget) : onClick())} className={cn("embers-choice raised press-wide focus-ring", className)}>
      {icon && <span className="embers-choice-icon">{icon}</span>}
      <span><b>{says}</b>{gives && <span>{gives}</span>}</span>
    </button>
  );
}

/** The same card twice is one to look at, and a number. */
export function sorted(cards: Card[]): { card: Card; many: number }[] {
  const all = new Map<string, { card: Card; many: number }>();
  for (const card of cards) {
    const key = `${card.kind} ${card.better ?? false}`;
    const known = all.get(key);
    if (known) known.many++;
    else all.set(key, { card, many: 1 });
  }
  return [...all.values()];
}
/** The deck, laid out to choose one from. With `better`, each as it would be. */
export function PickCard({ cards, label, better, onPick }: { cards: Card[]; label: string; better?: boolean; onPick: (card: Card) => void }) {
  return (
    <ul aria-label={label} className="embers-cards">
      {sorted(cards).map(({ card, many }) => (
        <li key={card.id} className="relative">
          <button type="button" data-choice aria-label={`${sayCard({ kind: card.kind, better: better || card.better })}${many > 1 ? ` You have ${many}.` : ""}`} onClick={() => onPick(card)} className="embers-card embers-pick edge lifted press focus-ring"><CardFace card={{ kind: card.kind, better: better || card.better }} /></button>
          {many > 1 && <span aria-hidden className="embers-many tabular-nums">×{many}</span>}
        </li>
      ))}
    </ul>
  );
}

export function CharmTile({ charm }: { charm: CharmName }) {
  return (
    <span className="embers-tile">
      <span className="embers-tile-print"><Picture kind="charm" name={charm} /></span>
      <b>{charms[charm].name}</b>
      <span>{charms[charm].words}</span>
    </span>
  );
}

export function Shelf({ place }: At<"shelf">) {
  return (
    <Table title="Take one thing off the shelf" words="Whoever had the coal before you left it here.">
      <ul className="embers-offers embers-above">
        {place.charms.map((charm, at) => (
          <li key={charm} style={{ animationDelay: `${at * 70}ms` }}>
            <button type="button" data-choice aria-label={`${charms[charm].name}. ${charms[charm].words}`} onClick={() => doing({ do: "charm", charm })} className="embers-offer-charm edge lifted press focus-ring"><CharmTile charm={charm} /></button>
          </li>
        ))}
      </ul>
    </Table>
  );
}

/** What's been taken goes where it's kept. */
function send(from: Element, to: string) {
  const goal = document.querySelector(to)?.getBoundingClientRect();
  const box = from.getBoundingClientRect();
  if (!goal || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ghost = from.cloneNode(true) as HTMLElement;
  // A clone of a canvas is an empty one.
  const boards = from.querySelectorAll("canvas");
  ghost.querySelectorAll("canvas").forEach((board, at) => board.getContext("2d")?.drawImage(boards[at], 0, 0));
  ghost.inert = true;
  Object.assign(ghost.style, { position: "fixed", zIndex: "90", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: "0", pointerEvents: "none" });
  from.closest(".embers-room")!.append(ghost);
  const [x, y] = [goal.left + goal.width / 2 - box.left - box.width / 2, goal.top + goal.height / 2 - box.top - box.height / 2];
  const flown = ghost.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x * 0.25}px, ${y * 0.25 + 30}px) rotate(-5deg) scale(.82)`, opacity: 1, offset: 0.35, easing: "ease-in" }, { transform: `translate(${x}px, ${y}px) rotate(8deg) scale(.08)`, opacity: 0.4 }], { duration: 460, easing: "ease-out" });
  flown.onfinish = flown.oncancel = () => ghost.remove();
}

export function Spoils({ place }: At<"spoils">) {
  const heap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const purse = document.querySelector(".embers-purse");
    if (heap.current && purse) burst(heap.current, { kind: "coins", count: 9, power: 0.5, to: purse, onArrive: () => sound("coin", { volume: 0.25, kit: "wood" }) });
  }, []);
  const take = (event: { currentTarget: Element }, card: CardName) => {
    const from = event.currentTarget;
    send(from, ".embers-bar-end");
    sound("coin", { volume: 0.5, pitch: recipeOf(card).rank === "rare" ? 7 : 0, kit: "wood" });
    doing({ do: "take", card });
  };
  return (
    <Table
      title="It’s gone, and the coal’s still lit"
      words={<><span ref={heap} className="embers-won"><Sign of="button" />{place.buttons} buttons</span>{place.charm && <span className="embers-won"><span className="embers-won-charm"><Picture kind="charm" name={place.charm} /></span><span><b>{charms[place.charm].name}.</b> {charms[place.charm].words}</span></span>}</>}
      actions={<Button size="lg" data-choice onClick={() => doing({ do: "take", card: null })} icon={<Sign of="button" />}>Leave them all, for {LEFT} buttons</Button>}
    >
      <ul className="embers-offers embers-above" data-many={place.cards.length > 3 || undefined}>
        {place.cards.map((kind, at) => (
          <li key={kind} style={{ animationDelay: `${at * 80}ms` }}>
            <button type="button" data-choice aria-label={`Take ${sayCard({ kind })}`} onClick={(event) => take(event, kind)} className="embers-offer-card press focus-ring"><ShownCard kind={kind} reach={60} /></button>
          </li>
        ))}
      </ul>
    </Table>
  );
}

export function Fire({ run, place }: At<"fire">) {
  const rest = restOf(run);
  const more = Math.min(run.most, run.coal + rest) - run.coal;
  const leave = <Button size="lg" variant={place.done ? "primary" : "ghost"} data-choice onClick={() => doing({ do: "leave" })}>{place.done ? "Go on" : "Neither. Go on"}</Button>;
  if (place.done) return <Stop scene="fire" title={place.done === "rest" ? "Warmer now" : "The better for it"} words={place.done === "rest" ? `${run.coal} of ${run.most} coal. You don’t remember falling asleep.` : "Dried by the fire, and turned twice. It’ll catch at once."} actions={leave} />;
  return (
    <Stop scene="fire" wide title="A fire that somebody left burning" words="There’s time for one thing before it goes out." actions={leave}>
      <Choice icon={<Sign of="coal" />} says="Lay the coal in it" gives={rest ? (more ? `${more} coal back` : "It’s as hot as it gets") : "The cracked bell won’t let you near it"} disabled={!more} onClick={() => { sound("good", { volume: 0.5, kit: "wood" }); doing({ do: "rest" }); }} />
      <h3 className="embers-panel-or">Or season a card for good. This is what each would be</h3>
      <PickCard better label="Cards that can be seasoned" cards={run.deck.filter(canSeason)} onPick={(card) => { sound("sparkle", { volume: 0.5, kit: "wood" }); doing({ do: "season", card: card.id }); }} />
    </Stop>
  );
}

function Goods({ run, good, at }: { run: Run; good: Good; at: number }) {
  const poor = good.price > run.buttons;
  const no = good.what === "post" && run.deck.length <= 5;
  const buy = (event: { currentTarget: HTMLElement }) => {
    if (good.sold) return;
    if (poor || no) return refuse(event.currentTarget);
    if (good.what === "card") send(event.currentTarget, ".embers-bar-end");
    sound("coin", { volume: 0.5, kit: "wood" });
    doing({ do: "buy", good: at });
  };
  const price = <span className="embers-price" data-poor={poor || undefined}>{good.sold ? "Yours" : <><Sign of="button" />{good.price}</>}</span>;
  const shared = { type: "button", "data-choice": "", "data-sold": good.sold || undefined, "aria-disabled": good.sold || poor || no || undefined, onClick: buy } as const;
  const cost = good.sold ? "Yours already" : `${good.price} buttons${poor ? ", which you haven’t got" : ""}`;
  if (good.what === "card") return <button {...shared} aria-label={`${sayCard({ kind: good.kind })} ${cost}`} className="embers-good press focus-ring"><span className="embers-card edge lifted"><CardFace card={{ kind: good.kind }} /></span>{price}</button>;
  const [icon, name, words] = good.what === "charm" ? [<Picture key="" kind="charm" name={good.charm} />, charms[good.charm].name, charms[good.charm].words] : good.what === "coal" ? [<Sign key="" of="coal" />, "A lump of coal", `${good.much} coal back`] : [<Sign key="" of="steal" />, "Leave a card", no ? "Five is as few as you can go on with" : "One card fewer to draw"];
  return <button {...shared} className="embers-ware raised press-wide focus-ring" data-charm-ware={good.what === "charm" || undefined}><span className="embers-ware-icon">{icon}</span><span className="embers-ware-words"><b>{name}</b><span>{words}</span></span>{price}</button>;
}
export function Trader({ run, place }: At<"trader">) {
  if (place.asks) return (
    <Stop scene="trader" wide title="Which one stays here?" words="He’ll hang it with the others. Nobody has ever come back for one." actions={<Button size="lg" variant="ghost" data-choice onClick={() => doing({ do: "leave" })}>Keep them all</Button>}>
      <PickCard label="Your deck" cards={run.deck} onPick={(card) => { sound("release", { volume: 0.5, kit: "wood" }); doing({ do: "hang", card: card.id }); }} />
    </Stop>
  );
  const goods = place.goods.map((good, at) => <li key={at}><Goods run={run} good={good} at={at} /></li>);
  return (
    <Stop scene="trader" wide title="He takes buttons" words="Don’t ask what for. He’ll tell you." actions={<Button size="lg" data-choice onClick={() => doing({ do: "leave" })}>Go on</Button>}>
      <ul aria-label="Cards" className="embers-goods">{goods.slice(0, 4)}</ul>
      <ul aria-label="Everything else" className="embers-wares">{goods.slice(4)}</ul>
    </Stop>
  );
}

const sceneOf = { sledge: "sledge", hut: "hut", fire: "guest", ice: "ice", post: "post" } as const;
export function Find({ run, place }: At<"find">) {
  const { name, words, choices } = findOf(place.find);
  const scene = sceneOf[place.find];
  if (place.asks) return (
    <Stop scene={scene} wide title={place.asks === "season" ? "Which one?" : "Which one stays here?"} words={place.asks === "season" ? "This is what each would be." : undefined} actions={<Button size="lg" variant="ghost" data-choice onClick={() => doing({ do: "leave" })}>Something else after all</Button>}>
      <PickCard label="Your deck" better={place.asks === "season"} cards={place.asks === "season" ? run.deck.filter(canSeason) : run.deck} onPick={(card) => doing({ do: place.asks === "season" ? "season" : "hang", card: card.id })} />
    </Stop>
  );
  if (place.said) return <Stop scene={scene} title={name} words={place.said} actions={<Button size="lg" variant="primary" data-choice onClick={() => doing({ do: "leave" })}>Go on</Button>} />;
  return (
    <Stop scene={scene} title={name} words={words}>
      <div className="embers-choices">{choices.map((choice, at) => <Choice key={choice.says} says={choice.says} gives={choice.gives} disabled={choice.open?.(run) === false} onClick={() => doing({ do: "choose", choice: at })} />)}</div>
    </Stop>
  );
}
