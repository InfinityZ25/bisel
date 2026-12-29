/* The catalogue: a spread for every lot, and at the back where everything went. */
import { Button, IconButton, Reveal, cn, sound, toast } from "@bisel/react";
import { ChevronLeft, ChevronRight, Mail } from "lucide-react";
import { Suspense, useEffect, useState } from "react";

import { Book, type Side } from "./book.js";
import css from "./book.css?inline";
import { bidderOf } from "./bidders.js";
import { Envelope } from "./envelope.js";
import { coming, opinion, tonight as wentTonight, type House } from "./house.js";
import { change, go, hrefOf } from "./keep.js";
import { lotOf } from "./lots.js";
import { Plate } from "./loupe.js";
import { pounds } from "./money.js";
import { Stamp, Wax } from "./stamp.js";
import { Still } from "./still.js";
import type { Entry } from "./sale.js";

type Leaf = { id: string; entry?: Entry; number?: number; /** What became of it. */ went?: string; /** Somebody has it: you, or another. */ to?: "you" | "them"; /** He has it in his hand. */ up?: boolean };

/** Tonight's first, and then what's gone, the latest first. */
function leavesOf(house: House): Leaf[] {
  const tonight = coming(house).entries.map((entry, index): Leaf => {
    const { lot: id } = entry;
    const now = wentTonight(house, id);
    const leaf: Leaf = { id, entry, number: index + 1, up: house.open?.results.length === index };
    if (!now) return leaf;
    if (!now.to) return { ...leaf, went: "Nobody wanted it tonight. It’s back in the cupboard" };
    return { ...leaf, to: now.to === "you" && !now.own ? "you" : "them", went: `To ${now.to === "you" ? "you" : bidderOf(now.to).called}, for ${pounds(now.price)}` };
  });
  const there = new Set(tonight.map((leaf) => leaf.id));
  const yours = house.shelf.filter(({ lot }) => !there.has(lot)).map(({ lot, paid }): Leaf => ({ id: lot, to: "you", went: `To you, for ${pounds(paid)} all in` }));
  const gone = Object.entries(house.gone).filter(([lot, { to }]) => to && to !== "you" && !there.has(lot)).sort((one, other) => other[1].sale - one[1].sale)
    .map(([lot, { to, price }]): Leaf => ({ id: lot, to: "them", went: `To ${bidderOf(to as Exclude<typeof to, "you" | null>).called}, for ${pounds(price)}` }));
  return [...tonight, ...yours, ...gone];
}

export default function Catalogue({ house, at }: { house: House; at: string }) {
  const sale = coming(house);
  const leaves = leavesOf(house);
  const index = Math.max(0, leaves.findIndex((leaf) => leaf.id === at));
  const [writing, setWriting] = useState<string | null>(null);
  const to = (next: number) => leaves[next] && go("catalogue", leaves[next].id, { quietly: true });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || event.altKey || event.metaKey || (event.target instanceof Element && event.target.closest("input, [role=slider], [role=dialog], [data-loupe], dialog"))) return;
      to(index + (event.key === "ArrowRight" ? 1 : -1));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  const find = (lot: string) => (mark: number) => change((now) => ({ ...now, seen: { ...now.seen, [lot]: [...new Set([...(now.seen[lot] ?? []), mark])] } }));
  const page = (which: number, side: Side, live: boolean) => {
    const leaf = leaves[which];
    if (!leaf) return null;
    const seen = house.seen[leaf.id] ?? [];
    return (
      <div className="gavel-page-in" inert={!live || undefined}>
        {side !== "text" && (
          <div className="gavel-page-plate">
            <Suspense><Plate key={leaf.id} lot={leaf.id} seen={seen} onFind={find(leaf.id)} live={live} /></Suspense>
            {leaf.to && <Stamp lot={leaf.id} yours={leaf.to === "you"} className="gavel-plate-stamp" />}
          </div>
        )}
        {side !== "plate" && <Words leaf={leaf} seen={seen} letter={house.letters[leaf.id]} onWrite={() => setWriting(leaf.id)} />}
      </div>
    );
  };
  return (
    <div className="gavel-catalogue">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <h1 className="sr-only">The catalogue: {sale.name}</h1>
      <div className="gavel-spread">
        <IconButton label="Page before" variant="secondary" disabled={index === 0} onClick={() => to(index - 1)} className="gavel-turner"><ChevronLeft aria-hidden /></IconButton>
        <Book at={index} count={leaves.length} label={`${lotOf(leaves[index].id).title}, page ${index + 1} of ${leaves.length}`} onTurn={to} page={page} />
        <IconButton label="Next page" variant="secondary" disabled={index === leaves.length - 1} onClick={() => to(index + 1)} className="gavel-turner"><ChevronRight aria-hidden /></IconButton>
      </div>
      <nav aria-label="Lots" className="gavel-thumbs">
        <ol>
          {leaves.map((leaf, each) => (
            <li key={leaf.id} data-first={!leaf.entry && Boolean(leaves[each - 1]?.entry) || undefined}>
              <a href={hrefOf("catalogue", leaf.id)} aria-label={`${lotOf(leaf.id).title}${leaf.went ? ", sold" : ""}`} aria-current={each === index ? "page" : undefined} onClick={(event) => { event.preventDefault(); to(each); }} className={cn("focus-ring gavel-thumb", leaf.went && "gavel-thumb-gone")}>
                <Still lot={leaf.id} />
                {house.letters[leaf.id] && <Mail aria-hidden className="absolute end-1 top-1 size-3.5 text-accent-ink" />}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <Envelope lot={writing} house={house} onClose={() => setWriting(null)} />
    </div>
  );
}

function Words({ leaf, seen, letter, onWrite }: { leaf: Leaf; seen: number[]; letter?: number; onWrite: () => void }) {
  const lot = lotOf(leaf.id);
  const { entry, went } = leaf;
  const tear = () => {
    change((now) => ({ ...now, letters: Object.fromEntries(Object.entries(now.letters).filter(([id]) => id !== lot.id)) }));
    sound("drop", { pitch: 6 });
    toast("Torn up, and put in the fire.", { action: { label: "Fish it out", onSelect: () => change((now) => ({ ...now, letters: { ...now.letters, [lot.id]: letter! } })) } });
  };
  return (
    <div className="gavel-words">
      <div className="gavel-read">
        <p className="text-small text-ink-3 tabular-nums">{leaf.number ? `Lot ${leaf.number}${went ? ", tonight" : entry?.reserve !== undefined ? ", and it’s yours" : leaf.up ? ", and it’s up now" : ""}` : "Gone"}</p>
        <h2 className="gavel-words-title">{lot.title}</h2>
        <p className="text-body text-ink-2">{lot.by}</p>
        <p className="gavel-story">{lot.story}</p>
        <p className="mt-2 text-body text-ink-2">Condition: {lot.condition.charAt(0).toLowerCase() + lot.condition.slice(1)}</p>
        <ol className="gavel-marks" aria-label="Under the loupe" aria-live="polite">
          {lot.marks.map((mark, index) => {
            const found = seen.includes(index);
            return (
              <li key={mark.name} data-found={found || undefined}>
                <span aria-hidden className="gavel-mark-dot" data-tells={found ? mark.tells : undefined} />
                <Reveal open={found}><p className="text-body text-pretty"><b className="font-semibold">{mark.name}.</b> {mark.note}</p></Reveal>
                {!found && <p className="text-small text-ink-3">{["Something the light hasn’t reached yet", "Something else, for whoever looks", "And one the house would rather you didn’t"][index]}</p>}
              </li>
            );
          })}
        </ol>
        <Worth lot={lot.id} seen={seen.length} />
      </div>
      <div className="gavel-act">
        {went ? <p className="text-body font-medium">{went}.</p>
          : entry?.reserve !== undefined ? <p className="text-body text-ink-2">It won’t go for less than {pounds(entry.reserve)}.</p>
          : letter ? (
            <div className="flex items-center gap-3">
              <Wax className="size-11 shrink-0" />
              <p className="min-w-0 flex-1 text-body text-pretty">Sealed, up to <b className="font-semibold tabular-nums">{pounds(letter)}</b>. He’ll open it tonight.</p>
              <Button size="sm" onClick={tear}>Tear it up</Button>
            </div>
          ) : <Button icon={<Mail aria-hidden />} onClick={onWrite}>Leave a sealed bid</Button>}
      </div>
    </div>
  );
}

/** What the house says, and what you'd say, on one line. It gets shorter the longer you look. */
function Worth({ lot: id, seen }: { lot: string; seen: number }) {
  const lot = lotOf(id);
  const mine = opinion(lot, seen);
  const most = Math.max(lot.estimate[1], lot.worth) * 1.45;
  const bar = ([low, high]: readonly [number, number]) => ({ insetInlineStart: `${(low / most) * 100}%`, width: `${((high - low) / most) * 100}%` });
  const row = (who: string, range: readonly [number, number] | null, kind: string) => (
    <div className="gavel-worth-row">
      <dt className="text-small text-ink-3">{who}</dt>
      <dd className="gavel-worth-bar" aria-hidden>{range && <span data-kind={kind} style={bar(range)} />}</dd>
      <dd className="text-end text-small font-medium tabular-nums">{range ? `${pounds(range[0])}–${range[1].toLocaleString("en-GB")}` : "Not looked yet"}</dd>
    </div>
  );
  return <dl className="gavel-worth">{row("The house", lot.estimate, "house")}{row("You", mine, "you")}</dl>;
}
