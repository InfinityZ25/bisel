import { Glide, cn, harmonies, harmonyOf, type Harmony, type Theme } from "@bisel/react";
import { useId, type ReactNode } from "react";

import { changeTheme } from "../theme.js";
import { WheelMark } from "./wheel.js";

export const rules: Record<Harmony, { name: string; turn: string; gives: string }> = {
  one: { name: "One colour", turn: "0°", gives: "The same hue, lighter and darker. You can’t get it wrong." },
  neighbours: { name: "Nearby", turn: "30° either side", gives: "The ones next to it. Calm: nothing argues." },
  accented: { name: "Accented", turn: "30° and 180°", gives: "A neighbour and the opposite. Calm, with one thing that stands out." },
  opposite: { name: "Opposite", turn: "180°", gives: "The colour across the wheel. The most contrast there is." },
  beside: { name: "Split", turn: "150° and 210°", gives: "The two beside the opposite. Nearly the contrast, and easier on the eye." },
  triangle: { name: "Triangle", turn: "120° and 240°", gives: "Three, evenly apart. Lively, and none is the odd one out." },
  rectangle: { name: "Rectangle", turn: "60° and 180°", gives: "Two pairs of opposites, close together. Rich, with one side leading." },
  square: { name: "Square", turn: "90° and 180°", gives: "Corners of a square. The most colours, and the hardest to keep quiet." },
};

/** For a segmented control in a narrow column: a long word has more of the room than a short one, so neither is cut. */
export const snug = "[&_button]:flex-auto [&_button]:px-1.5";

/** One of a few, each shown as what it is. Real radios, so arrows go through them. */
export function Tiles<T extends string>({ label, options, value, onChange, wide, className }: { label: string; options: { value: T; name: string; face: ReactNode }[]; value: T | null; onChange: (value: T) => void; /** The picture is as wide as its tile. */ wide?: boolean; className?: string }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("relative isolate grid gap-1.5 max-[22.5rem]:gap-1", className)}>
      {value && <Glide watch={value} className="z-1 rounded-item bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--bisel-accent)]" />}
      {options.map((option) => (
        <label key={option.value} data-selected={option.value === value || undefined} className={cn("group/tile relative flex min-w-0 flex-col items-center gap-1.5 rounded-item", wide ? "px-1.5 pt-1.5 pb-2" : "pt-2.5 pb-2", "text-caption font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus", option.value === value ? "text-accent-ink not-in-data-thumb:bg-accent-soft" : "cursor-pointer text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink")}>
          <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="absolute inset-0 z-3 size-full cursor-[inherit] appearance-none opacity-0" />
          <span className={cn("relative z-2", wide && "w-full")}>{option.face}</span>
          <span className="relative z-2 max-w-full text-center leading-tight wrap-anywhere hyphens-auto">{option.name}</span>
        </label>
      ))}
    </div>
  );
}

/** The rules of the wheel, to choose from, and what the chosen one is good for. */
export function HarmonyTiles({ theme, className }: { theme: Theme; className?: string }) {
  const rule = harmonyOf(theme);
  return (
    <div className={className}>
      <Tiles
        label="Harmony"
        className="grid-cols-4 max-[22.5rem]:grid-cols-3"
        value={rule}
        onChange={(name) => changeTheme({ highlight: harmonies[name][0], third: harmonies[name][1] }, { melt: true })}
        options={(Object.keys(rules) as Harmony[]).map((name) => ({ value: name, name: rules[name].name, face: <WheelMark turns={harmonies[name]} hue={theme.hue} /> }))}
      />
      <p className="mt-3 min-h-11 text-small text-pretty text-ink-2">{rule ? <><span className="font-medium text-ink">{rules[rule].turn}.</span> {rules[rule].gives}</> : "Your own angles. Choose a rule to go back to one."}</p>
    </div>
  );
}
