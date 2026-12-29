/* A creature at the edge of the light: the place it stands, and the plate over its head that says how it is and what it's about to do. */
import { HandTarget, Meter, Popover, cn } from "@bisel/react";
import type { CSSProperties, Ref } from "react";

import { beastOf, type BeastName } from "./art/beasts.js";
import { Sign, meansTo, type SignName } from "./glyphs.js";
import { creatures } from "./rules/creatures.js";
import { hardOf, type Foe } from "./rules/fight.js";
import type { Fate } from "./rules/foresee.js";
import { meansTo as sayMeansTo, standing } from "./rules/tell.js";

/** The bear is two drawings: one asleep and one that isn't. */
export const beastFor = ({ kind, angry, step }: Pick<Foe, "kind" | "angry" | "step">): BeastName => (kind === "bear" && (angry || step > 3) ? "awake" : kind);

type Mark = { sign: SignName; name: string; much: number; words: string };
const marksOf = (foe: Foe): Mark[] =>
  [
    { sign: "shell" as const, name: "Ice", much: foe.shell, words: "Hits have to get through it first. Burn doesn’t." },
    { sign: "burn" as const, name: "Burn", much: foe.burn, words: "Takes this much when its turn comes, and then burns 1 lower." },
    { sign: "smoke" as const, name: "Smoke", much: foe.smoke, words: "Every hit of its is this much weaker. Half of it clears each turn." },
    { sign: "might" as const, name: "Might", much: foe.might, words: "Every hit of its is this much harder." },
  ].filter((mark) => mark.much);

export function Chip({ sign, much, to, label, className }: { sign: SignName; much: number; /** What it would be. */ to?: number; label: string; className?: string }) {
  return (
    <span key={much} role="img" aria-label={`${label} ${much}`} data-sign={sign} className={cn("embers-chip", className)}>
      <Sign of={sign} />
      <span key={much} className="embers-chip-much">{much}</span>
      {to !== undefined && to !== much && <span className="embers-chip-to">{to}</span>}
    </span>
  );
}

function Plate({ foe, fate, no }: { foe: Foe; fate: Fate | undefined; no: string | undefined }) {
  const { name, words, habit, moves } = creatures[foe.kind];
  const move = moves[foe.move];
  const marks = marksOf(foe);
  const after = fate ? Math.max(0, fate.life) : foe.life;
  return (
    <Popover
      label={name}
      side="bottom"
      align="center"
      className="w-72"
      trigger={
        <button type="button" aria-label={`${standing(foe)}. ${sayMeansTo(foe)}`} className="embers-plate embers-above floating-surface press-wide focus-ring">
          <span key={`${foe.move} ${foe.step}`} className="embers-means">
            {meansTo(move, hardOf(foe)).map(({ sign, much }) => <span key={sign} className="embers-means-one" data-sign={sign}><Sign of={sign} />{much && <span key={much} className="embers-chip-much">{much}</span>}</span>)}
            <span className="embers-means-name">{move.name}</span>
          </span>
          <span className="embers-life">
            <Meter label={`${name}, life`} max={foe.most} parts={[{ label: "Left", value: after, tone: "highlight" }, { label: "Lost", value: foe.life - after, tone: "accent" }]} />
            <span className="embers-life-figure tabular-nums">{after < foe.life ? <><s>{foe.life}</s> {after}</> : foe.life}</span>
          </span>
          {(marks.length > 0 || fate || no) && (
            <span className="embers-chips">
              {no && <span className="embers-chip-no">{no}</span>}
              {marks.map(({ sign, name: called, much }) => <Chip key={sign} sign={sign} much={much} label={called} to={fate?.[sign as "burn"]} />)}
              {fate && (["burn", "smoke"] as const).map((sign) => !foe[sign] && fate[sign] > 0 && <span key={sign} className="embers-chip" data-new data-sign={sign}><Sign of={sign} />{fate[sign]}</span>)}
            </span>
          )}
        </button>
      }
    >
      <h3 className="text-title font-semibold">{name}</h3>
      <p className="mt-1 text-small text-pretty text-ink-2">{words}</p>
      <p className="mt-2 text-small text-pretty text-ink-2">{habit}</p>
      {marks.length > 0 && (
        <dl className="mt-3 grid gap-2 border-t border-line pt-3 text-small">
          {marks.map((mark) => (
            <div key={mark.sign} className="grid grid-cols-[1rem_1fr] gap-x-2.5">
              <Sign of={mark.sign} className="mt-0.5 text-ink-2" />
              <div><dt className="font-medium">{mark.name} {mark.much}</dt><dd className="text-pretty text-ink-2">{mark.words}</dd></div>
            </div>
          ))}
        </dl>
      )}
    </Popover>
  );
}

export function FoeSpot({ foe, fate, no, count, at, accepts, board }: { foe: Foe; /** What the card that's up would leave of it. */ fate: Fate | undefined; /** Why that card would be wasted on it. */ no: string | undefined; /** How many there are, and which of them it is. */ count: number; at: number; accepts: (card: string) => boolean; board: Ref<HTMLCanvasElement> }) {
  const beast = beastFor(foe);
  const { tall, crown, brow } = beastOf(beast);
  const { name } = creatures[foe.kind];
  const gone = foe.life <= 0;
  return (
    <li className="embers-foe" data-foe-at={count > 1 ? (at ? "end" : "start") : "alone"} data-gone={gone || undefined} style={{ "--beast": tall, "--crown": crown, "--brow": brow, "--at": count > 1 ? (at * 2 - (count - 1)) / (count - 1) : 0, "--share": count > 1 ? 0.8 : 1 } as CSSProperties}>
      <div data-foe={foe.id} className="embers-beast"><canvas ref={board} aria-hidden /></div>
      {!gone && (
        <>
          <HandTarget name={foe.id} label={name} accepts={accepts} bare className="embers-target embers-target-foe" />
          <Plate foe={foe} fate={fate} no={no} />
        </>
      )}
    </li>
  );
}
