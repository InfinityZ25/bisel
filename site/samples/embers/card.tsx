/* A card, face up: its price and its suit, its picture, its name, and what it does with the figures it has right now. */
import { Tilt, cn } from "@bisel/react";
import { Fragment, useEffect, useState, type ReactNode } from "react";

import { Sign, type SignName } from "./glyphs.js";
import { Picture, leafOf } from "./picture.js";
import { costOf, figureOf, recipeOf, titleOf, wordsOf, type Card, type CardName, type Figure } from "./rules/cards.js";

type Face = Pick<Card, "kind" | "better">;
export type Figuring = (name: Figure) => number;

/** The words, with each figure standing out, and more so when it isn't what's printed. */
function Words({ card, figure }: { card: Face; figure?: Figuring }) {
  return recipeOf(card.kind).words.split(/\{(\w+)\}/).map((part, at): ReactNode => {
    if (at % 2 === 0) return <Fragment key={at}>{part}</Fragment>;
    const name = part as Figure;
    const [plain, now] = [figureOf(card, name), figure?.(name) ?? figureOf(card, name)];
    return <b key={at} data-more={now > plain || undefined}>{now}</b>;
  });
}

/** The same in signs, for a card too small for words. Only what's certain: the rest is for the caption. */
const brief: Figure[] = ["hit", "burn", "smoke", "shelter", "kindling", "coal", "warmth", "draw"];
const signOf = (name: Figure): SignName => (name === "times" || name === "more" ? "hit" : name);
const sorts: Record<ReturnType<typeof recipeOf>["sort"], SignName> = { fire: "burn", tend: "coal", habit: "habit", frost: "frost" };
const kinds = { fire: "Fire", tend: "Tending", habit: "Habit", frost: "Frost" };
function Brief({ card, figure }: { card: Face; figure?: Figuring }) {
  const recipe = recipeOf(card.kind);
  const now = (name: Figure) => figure?.(name) ?? figureOf(card, name);
  const all = brief.filter((name) => recipe[name]);
  // Two that say it all without a figure of their own.
  if (card.kind === "fan" || card.kind === "frost") return <span className="embers-face-brief"><span><Sign of={card.kind === "fan" ? "burn" : "coal"} />{card.kind === "fan" ? "×2" : "−1"}</span></span>;
  return (
    <span className="embers-face-brief">
      {all.slice(0, 2).map((name) => <span key={name} data-more={now(name) > figureOf(card, name) || undefined}><Sign of={signOf(name)} />{now(name)}{name === "hit" && recipe.times && <i>×{now("times")}</i>}</span>)}
    </span>
  );
}

/** Its price and its suit are in the corner, as on any playing card: that's the part that shows in a fan. */
export function CardFace({ card, cost = costOf(card), figure, short = false, className }: { card: Face; /** What it costs now, when that isn't what's printed. null is all there is. */ cost?: number | null; figure?: Figuring; /** Held with others: its words stay where the next one doesn't cover them. */ short?: boolean; className?: string }) {
  const { name, sort, rank } = recipeOf(card.kind);
  return (
    <span className={cn("embers-face", className)} data-sort={sort} data-rank={rank} data-better={card.better} data-short={short || undefined}>
      <span className="embers-face-print"><Picture kind="card" name={card.kind} /></span>
      <span className="embers-face-index" data-less={(costOf(card) ?? 9) > (cost ?? 9) || undefined}><b>{cost ?? "∗"}</b><Sign of={sorts[sort]} /></span>
      <span className="embers-face-text">
        <span className="embers-face-name">{name}</span>
        <span className="embers-face-words"><Words card={card} figure={figure} /></span>
        <Brief card={card} figure={figure} />
        {!short && sort !== "frost" && <span className="embers-face-sort">{kinds[sort]}{rank === "fine" ? ", fine" : rank === "rare" ? ", rare" : ""}</span>}
      </span>
      {short && <Sign of={sorts[sort]} className="embers-face-mark" />}
    </span>
  );
}
/** What's read aloud: all of it, in one go. */
export const sayCard = (card: Face, { cost = costOf(card), figure }: { cost?: number | null; figure?: Figuring } = {}) => `${titleOf(card)}, ${cost === null ? "all your warmth" : cost ? `${cost} warmth` : "free"}. ${wordsOf(card, figure)}`;
export const CardWords = Words;
export const CardBack = () => <Picture kind="back" name="back" className="size-full" />;

/** A card as an object by itself: on a pile, in a row to choose from, in the deck. */
export function PlainCard({ kind, better, className, children }: { kind: CardName; better?: boolean; className?: string; children?: ReactNode }) {
  return (
    <span className={cn("embers-card edge lifted", className)}>
      <CardFace card={{ kind, better }} />
      {children}
    </span>
  );
}

/** One to admire: it turns to the light, and on a rare one the lines are leaf. */
export function ShownCard({ kind, better, className, reach }: { kind: CardName; better?: boolean; className?: string; reach?: number }) {
  const rare = recipeOf(kind).rank === "rare";
  const [leaf, setLeaf] = useState<string>();
  useEffect(() => {
    if (!rare) return setLeaf(undefined);
    const soon = setTimeout(() => setLeaf(leafOf(kind)), 60);
    return () => clearTimeout(soon);
  }, [kind, rare]);
  return (
    <Tilt reach={reach} glare={0.35} foil={leaf ? "gold" : undefined} foilMask={leaf} picture={<span className="embers-paper"><CardFace card={{ kind, better }} /></span>} className={cn("embers-shown", className)} />
  );
}
