import { type PropRef, words, yes } from "../kit/define.ts";
import { icon, row, text } from "../kit/el.ts";

export const amounts = ["60", "0", "20", "40", "80", "100"] as const;
export const tones = ["Accent", "Good", "Warn", "Bad"] as const;
export const properties = (label: string, total: string) => ({
  "Show label": yes(true, "Show the name and the reading together."),
  Label: words(label, "What this measures."),
  "Show total": yes(false, "Include the total alongside the percentage."),
  Value: words(total, "The full amount with its unit. Full sets the percentage."),
});
export function heading(p: Record<string, PropRef>, full: string, done = false) {
  return row({ name: "Reading", w: "fill", gap: 12, show: p["Show label"] },
    text(p.Label, { w: "fill", lines: 1, size: "small", color: "ink-2" }),
    row({ name: "Amount", gap: 4 }, done && icon("check", { color: "good", size: 14, strong: true }),
      text(done ? "Done" : full === "Unknown" ? "Loading" : full + "%", { name: "Share", figures: true, size: "small", weight: "control", color: done ? "good" : "ink" }),
      text(p.Value, { show: p["Show total"], size: "small", color: "ink-3", figures: true })));
}
