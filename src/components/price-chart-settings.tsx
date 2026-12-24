"use client";

import { cn } from "../lib/cn.js";
import { color as colorWord, colorKind, fieldName, hideIt, moveDown, moveUp, remove, showIt } from "../lib/say.js";
import { ArrowUp, Eye, EyeOff, Trash2 } from "../lib/icons.js";
import { KINDS, kindToken } from "../lib/plot/ink.js";
import type { Indicator, Known } from "../lib/plot/market/kinds.js";

import { IconButton } from "./button.js";
import { ColorSwatches } from "./color-picker.js";
import { Select } from "./input.js";
import { useWords } from "./provider.js";
import { NumberStepper } from "./stepper.js";

/** The eight colours, by their numbers. */
export const useColors = () => {
  const t = useWords({ colorKind });
  return Array.from({ length: KINDS }, (_, index) => ({ value: String(index), label: t.colorKind(index + 1), color: `var(--bisel-${kindToken(index)})` }));
};

/** Everything that can be set about an indicator. The chart follows as it's set. */
export function IndicatorSettings({ given, known, acts, close }: {
  given: Indicator;
  known: Known;
  acts: { set: (next: Indicator) => void; hide: () => void; remove: () => void; up?: () => void; down?: () => void };
  close: () => void;
}) {
  const t = useWords({ color: colorWord, fieldName, hideIt, moveDown, moveUp, remove, showIt });
  const colors = useColors();
  const set = (key: string, value: number | string) => acts.set({ ...given, [key]: value } as Indicator);
  return (
    <div className="grid gap-2.5 text-small">
      {known.fields.map(({ key, min, max, step, choices }) => (
        <label key={key} className="flex items-center justify-between gap-3">
          <span className="min-w-0 text-ink-2">{t.fieldName(key)}</span>
          {choices ? (
            <Select size="sm" value={known.settings[key]} onChange={(event) => set(key, event.target.value)} className="shrink-0 over:w-32">
              {choices.map((choice) => <option key={choice} value={choice}>{t.fieldName(choice)}</option>)}
            </Select>
          ) : <NumberStepper size="sm" value={Number(known.settings[key])} min={min} max={max} step={step} onValueChange={(value) => set(key, value)} className="w-32 shrink-0" />}
        </label>
      ))}
      <ColorSwatches label={t.color} size="sm" options={colors} value={String(given.color)} onValueChange={(value) => acts.set({ ...given, color: Number(value) })} className={cn("justify-items-center over:grid over:gap-1 over:grid-cols-8 over:touch:grid-cols-4 over:touch:gap-3", known.fields.length > 0 && "pt-1")} />
      <div className="-mx-1 -mb-1 flex items-center border-t border-line pt-2">
        <IconButton size="sm" label={given.hidden ? t.showIt(known.name) : t.hideIt(known.name)} onClick={acts.hide}>{given.hidden ? <EyeOff /> : <Eye />}</IconButton>
        {acts.up && <IconButton size="sm" label={t.moveUp(known.name)} onClick={acts.up}><ArrowUp /></IconButton>}
        {acts.down && <IconButton size="sm" label={t.moveDown(known.name)} onClick={acts.down}><ArrowUp className="rotate-180" /></IconButton>}
        <IconButton size="sm" label={t.remove(known.name)} className="ms-auto over:hover:text-bad" onClick={() => {
          close();
          acts.remove();
        }}><Trash2 /></IconButton>
      </div>
    </div>
  );
}
