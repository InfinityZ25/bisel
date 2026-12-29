import { cn } from "@bisel/react";
import { AudioWaveform, Bed, Eraser, Flag, Flame, Gauge, Ghost, Glasses, Grid3x3, Guitar, Heart, Layers3, LibraryBig, Power, Ruler, ScrollText, Sofa, Sprout, Stamp, Store, Timer, Users, type LucideProps } from "lucide-react";
import type { ComponentType, CSSProperties } from "react";

import { PadSign } from "./front.js";
import { rarityOf, type Rarity, type Trophy } from "./things.js";

const signs: Record<string, ComponentType<LucideProps>> = { on: Power, clicks: PadSign, back: Glasses, loud: AudioWaveform, window: Store, sleep: Bed, company: Users, sheet: Grid3x3, ten: Layers3, straight: Ruler, fifty: Flame, clean: Guitar, roll: ScrollText, heart: Heart, first: Flag, sofa: Sofa, tidy: Sprout, nans: Timer, sealed: Stamp, spotless: Eraser, sixty: Gauge, shelf: LibraryBig, nobody: Ghost };

/** Something round with so many lobes, this deep, in a box of 100. */
function lobes(count: number, deep: number) {
  const all = Math.max(96, count * 12);
  const points = Array.from({ length: all }, (_, index) => {
    const angle = (index / all) * 2 * Math.PI - Math.PI / 2;
    const far = 49 - deep / 2 + (deep / 2) * Math.cos((angle + Math.PI / 2) * count);
    return `${(50 + far * Math.cos(angle)).toFixed(2)} ${(50 + far * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}
/** The fewer have it, the more there is to its edge. */
const cuts: Record<Rarity, string> = { common: lobes(1, 0), uncommon: lobes(6, 6), rare: lobes(12, 7), unheard: lobes(8, 17) };
export const foilOf = { common: undefined, uncommon: "silver", rare: "gold", unheard: "holo" } as const;
export const cutOf = (trophy: Trophy) => cuts[rarityOf(trophy)];

/** A trophy as a small sign, where there's no room for it to turn. */
export function Medal({ trophy, size, className }: { trophy: Trophy; size: number; className?: string }) {
  const Sign = signs[trophy.id];
  return (
    <span aria-hidden data-rarity={rarityOf(trophy)} className={cn("con-medal", className)} style={{ width: size, height: size } as CSSProperties}>
      <svg viewBox="0 0 100 100"><path d={cutOf(trophy)} className="medal-body" /></svg>
      <Sign strokeWidth={2.2} />
    </span>
  );
}
/** What's engraved in it: the same line twice, one of them the light on its lower edge. */
export function Engraved({ trophy }: { trophy: Trophy }) {
  const Sign = signs[trophy.id];
  return <span aria-hidden className="medal-sign"><Sign strokeWidth={1.75} /><Sign strokeWidth={1.75} /></span>;
}
