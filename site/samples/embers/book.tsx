/* Everything that can be looked up without leaving the table. */
import { Button, CopyButton, Dialog, EmptyState, FeelSettings, Kbd, Tabs, cn, toast } from "@bisel/react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { beastOf, type BeastName } from "./art/beasts.js";
import { getInks, onInks } from "./art/inks.js";
import { drawBeast, engravingOf } from "./art/beast-print.js";
import { openBook, type Page } from "./book-state.js";
import { CardBack, PlainCard, ShownCard } from "./card.js";
import css from "./css/book.css?inline";
import { Sign, StopSign, type SignName } from "./glyphs.js";
import { Picture } from "./picture.js";
import { sorted } from "./places.js";
import { cardNames, recipeOf, type Card } from "./rules/cards.js";
import { charmNames, charms } from "./rules/charms.js";
import { creatureNames, creatures, type CreatureName } from "./rules/creatures.js";
import { winters, type Run } from "./rules/run.js";
import { NIGHTS, type StopKind } from "./rules/way.js";
import { addressOf } from "./sent.js";
import { forget, setOut, type State } from "./store.js";
import { WayMap, stopNames } from "./way-map.js";

/* ---- Cards you have ---- */

const order = { fire: 0, tend: 1, habit: 2, frost: 3 };
function Cards({ cards, none }: { cards: Card[]; none: string }) {
  if (!cards.length) return <p className="embers-none">{none}</p>;
  const inOrder = [...cards].sort((a, b) => order[recipeOf(a.kind).sort] - order[recipeOf(b.kind).sort] || a.kind.localeCompare(b.kind));
  return (
    <ul className="embers-cards">
      {sorted(inOrder).map(({ card, many }) => (
        <li key={card.id} className="relative">
          {recipeOf(card.kind).rank === "rare" ? <ShownCard kind={card.kind} better={card.better} /> : <PlainCard kind={card.kind} better={card.better} />}
          {many > 1 && <span className="embers-many tabular-nums">×{many}</span>}
        </li>
      ))}
    </ul>
  );
}
function Deck({ run }: { run: Run }) {
  if (run.place.at !== "fight") return <Cards cards={run.deck} none="Not a card to your name." />;
  const { pile, ashes, gone, hand } = run.place.fight;
  return (
    <Tabs
      label="Where they are"
      slide={false}
      items={[
        { value: "pile", label: "Pile", count: pile.length, content: <>{pile.length > 0 && <p className="embers-none">In no order you should know about.</p>}<Cards cards={pile} none="Empty. When you next draw, the ashes are shuffled into a new one." /></> },
        { value: "ashes", label: "Ashes", count: ashes.length, content: <Cards cards={ashes} none="Nothing yet." /> },
        ...(gone.length ? [{ value: "gone", label: "Burnt up", count: gone.length, content: <><p className="embers-none">Back when the fight is over, except for Frost.</p><Cards cards={gone} none="" /></> }] : []),
        { value: "all", label: "All of it", count: run.deck.length, content: <Cards cards={[...hand, ...pile, ...ashes, ...gone].filter((card) => run.deck.some((own) => own.id === card.id)).concat(run.deck.filter((own) => run.place.at === "fight" && run.place.fight.habits.some((habit) => habit.id === own.id)))} none="" /> },
      ]}
    />
  );
}

/* ---- The almanac ---- */

function BeastPicture({ name }: { name: BeastName }) {
  const board = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = board.current!;
    const print = () => {
      const width = Math.round(element.clientWidth * Math.min(2, devicePixelRatio || 1));
      if (!width) return;
      [element.width, element.height] = [width, width];
      const pen = element.getContext("2d")!;
      pen.scale(width / 400, width / 400);
      drawBeast(pen, beastOf(name), engravingOf(name), getInks(), { x: 200, y: 390, strength: 0.95 });
    };
    const soon = requestAnimationFrame(print);
    const quiet = onInks(print);
    return () => {
      cancelAnimationFrame(soon);
      quiet();
    };
  }, [name]);
  return <canvas ref={board} aria-hidden className="embers-beast-print" />;
}
const Unknown = ({ children }: { children: ReactNode }) => <span className="embers-unknown">{children}</span>;
const ranks: Record<(typeof creatures)[CreatureName]["rank"], string> = { easy: "The first nights", common: "Further in", hard: "Large eyes", last: "The last night" };

function Almanac({ state }: { state: State }) {
  const known = cardNames.filter((kind) => state.cards.includes(kind));
  return (
    <Tabs
      label="What it’s about"
      slide={false}
      items={[
        {
          value: "cards", label: "Cards", count: `${known.length}/${cardNames.length}`,
          content: (
            <ul className="embers-cards">
              {cardNames.map((kind) => (
                <li key={kind}>{state.cards.includes(kind) ? recipeOf(kind).rank === "rare" ? <ShownCard kind={kind} /> : <PlainCard kind={kind} /> : <span role="img" aria-label="A card you haven’t seen" className="embers-card embers-card-unseen edge lifted"><CardBack /></span>}</li>
              ))}
            </ul>
          ),
        },
        {
          value: "charms", label: "Charms", count: `${state.charms.length}/${charmNames.length}`,
          content: (
            <ul className="embers-entries">
              {charmNames.map((charm) => {
                const seen = state.charms.includes(charm);
                return <li key={charm} data-unseen={!seen || undefined}><span className="embers-charm">{seen ? <Picture kind="charm" name={charm} /> : <Unknown>?</Unknown>}</span><span><b>{seen ? charms[charm].name : "Not seen yet"}</b><span>{seen ? charms[charm].words : "It’s hanging somewhere."}</span></span></li>;
              })}
            </ul>
          ),
        },
        {
          value: "creatures", label: "Creatures", count: `${state.creatures.length}/${creatureNames.length}`,
          content: (
            <ul className="embers-bestiary">
              {creatureNames.map((kind) => {
                const { name, words, habit, life, rank } = creatures[kind];
                const seen = state.creatures.includes(kind);
                return (
                  <li key={kind} data-unseen={!seen || undefined} className="well">
                    {seen ? <BeastPicture name={kind === "bear" ? "awake" : kind} /> : <span className="embers-beast-print"><Unknown><StopSign of="fight" /></Unknown></span>}
                    <div>
                      <h3>{seen ? name : "Only its eyes, so far"}</h3>
                      <p>{seen ? words : ranks[rank]}</p>
                      {seen && <><p>{habit}</p><p className="embers-bestiary-life"><Sign of="hit" />{life[0] === life[1] ? life[0] : `${life[0]} to ${life[1]}`} life</p></>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ),
        },
      ]}
    />
  );
}

/* ---- Those who carried it before ---- */

function Keepers({ state }: { state: State }) {
  if (!state.past.length) return <EmptyState icon={<Sign of="coal" className="size-6" />} title="Nobody yet">Whoever carries the coal is remembered here, however far they got with it.</EmptyState>;
  return (
    <ol className="embers-keepers">
      {state.past.map((past, at) => (
        <li key={state.past.length - at} data-won={past.won || undefined}>
          <span className="embers-keepers-card">{past.last ? past.won ? <ShownCard kind={past.last} /> : <PlainCard kind={past.last} /> : null}</span>
          <span className="embers-keepers-words">
            <b>{past.keeper}</b>
            <span>{past.won ? `Got through${past.winter ? `, ${winters[past.winter].name.toLowerCase()}` : ""}` : `As far as night ${past.nights} of ${NIGHTS}`}{past.last && past.won ? `, with ${recipeOf(past.last).name}` : ""}</span>
            <span className="text-caption text-ink-3">{past.turns} turns, {new Date(past.when).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, {past.seed}</span>
          </span>
          <span className="flex">
            <CopyButton size="sm" value={addressOf(past.seed, past.winter)} label={`Copy a link to ${past.keeper}’s winter`} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---- How it goes ---- */

const words: [SignName, string, string][] = [
  ["warmth", "Warmth", "What cards cost. Three a turn, and what’s left over is gone."],
  ["coal", "Coal", "Yours. When it’s out, so are you."],
  ["shelter", "Shelter", "Stops that much. It’s down again when your next turn starts."],
  ["kindling", "Kindling", "Goes on the next Fire card that hits: that much more, with every hit."],
  ["burn", "Burn", "Bites at the start of their turn, ice or no ice, and then burns 1 lower."],
  ["smoke", "Smoke", "They can’t see what they’re hitting: every hit is that much weaker. Half of it clears each turn."],
  ["shell", "Ice", "Hits have to get through it. It’s gone when their turn comes."],
  ["might", "Might", "Every hit of theirs is that much harder, for good."],
  ["frost", "Frost", "A card nobody wants. Burn it up, or it costs you coal."],
];
const keys: [string[], string][] = [
  [["1", "9"], "Lift a card. Again to play it, or choose what’s on offer"], [["←", "→"], "Along the hand, or from one creature to the other"], [["↵"], "Play the card that’s up, or on whoever’s chosen"], [["E"], "End the turn"], [["Z"], "Take it back"],
  [["D"], "Your deck"], [["M"], "The map"], [["A"], "The almanac"], [["?"], "This"], [["Esc"], "Put it down"],
];
function Help() {
  return (
    <div className="grid gap-6">
      <p className="text-pretty text-ink-2">Get the coal through nine nights. Drag a card onto what it’s for: fire goes at whatever is out there, and what’s tended goes on the coal. By every head is what it’s about to do, so nothing that hurts is a surprise.</p>
      <dl className="embers-glossary">{words.map(([sign, name, means]) => <div key={name}><dt><Sign of={sign} />{name}</dt><dd>{means}</dd></div>)}</dl>
      <dl className="embers-glossary">{(["fight", "hard", "fire", "trader", "find", "last"] as StopKind[]).map((stop) => <div key={stop}><dt><StopSign of={stop} />{stopNames[stop].name}</dt><dd>{stopNames[stop].words}.</dd></div>)}</dl>
      <dl className="embers-keys">{keys.map(([caps, does]) => <div key={does}><dt>{caps.map((cap, at) => <span key={cap} className="contents">{at > 0 && caps[0] === "1" && <span>to</span>}<Kbd listen>{cap}</Kbd></span>)}</dt><dd>{does}</dd></div>)}</dl>
    </div>
  );
}

function Settings({ state }: { state: State }) {
  const something = state.past.length > 0 || state.cards.length > 0 || state.run;
  return (
    <div className="grid gap-6">
      <FeelSettings />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-64 text-small text-pretty text-ink-2">Everything is kept in this browser, and nowhere else.</p>
        <Button icon={<Trash2 aria-hidden />} disabled={!something} onClick={() => {
          const back = forget();
          openBook(null);
          toast("Forgotten. Every winter of it", { action: { label: "Remember it", onSelect: back } });
        }}>Forget it all</Button>
      </div>
    </div>
  );
}

const titles: Record<Page, string> = { deck: "Your deck", map: "The way so far", almanac: "Almanac", keepers: "Keepers before you", settings: "Settings", keys: "How it goes" };
export default function Book({ page, open, state }: { page: Page; open: boolean; state: State }) {
  const { run } = state;
  const large = page === "deck" || page === "map" || page === "almanac";
  return (
    <>
    <style dangerouslySetInnerHTML={{ __html: css }} />
    <Dialog
      open={open}
      onClose={() => openBook(null)}
      title={titles[page]}
      size={large ? "lg" : "md"}
      sheet
      dismissible
      className={cn("embers-book", large && "embers-book-large")}
      actions={page === "map" && run ? <span className="me-auto flex items-center gap-1 text-small text-ink-2">{run.keeper}, {winters[run.winter].name.toLowerCase()}, {run.seed}<CopyButton size="sm" value={addressOf(run.seed, run.winter)} label="Copy a link to this winter" /></span> : page === "keepers" && state.past[0] && !run ? <Button icon={<RotateCcw aria-hidden />} onClick={() => { openBook(null); setOut(state.past[0].seed, state.past[0].winter); }}>{state.past[0].keeper}’s winter again</Button> : undefined}
    >
      {page === "deck" && run && <Deck run={run} />}
      {page === "map" && run && <WayMap run={run} still className="embers-book-map" />}
      {page === "almanac" && <Almanac state={state} />}
      {page === "keepers" && <Keepers state={state} />}
      {page === "settings" && <Settings state={state} />}
      {page === "keys" && <Help />}
    </Dialog>
    </>
  );
}
