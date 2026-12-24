import type { Label } from "./labels.js";
import { decimalsOf, ticksOf, type Scale } from "./scale.js";
import type { Clock } from "./time.js";

/** How wide a letter of an axis is, at 11 pixels. */
const LETTER = 6.4;
/** The two rows under a plot: the ticks, and the bigger unit they're in. */
export const TIME_ROWS = 38;

/**
 * The words under a chart over time, ready for createLabels: a row of ticks,
 * and under it the bigger unit, said once where it changes. The one that has
 * already begun stands at the edge, until the next pushes it out. `lines` says
 * where a hairline may go, and which of them begin a bigger unit.
 */
export function timeLabels(clock: Clock, x: Scale, { over = 14 }: { /** How far words may stick out past the plot, in pixels. */ over?: number } = {}): { labels: Label[]; lines: { x: number; big: boolean }[] } {
  const [left, right] = [Math.min(x.start, x.end), Math.max(x.start, x.end)];
  const turned = x.start > x.end;
  const { ticks, spans } = clock.ticks(x.from, x.to, right - left, LETTER);
  const labels: Label[] = [];
  const lines: { x: number; big: boolean }[] = [];
  const wide = (text: string) => text.length * LETTER;
  for (const { at, text } of ticks) {
    const px = x(at);
    lines.push({ x: px, big: spans.some((span) => span.at === at) });
    if (px - wide(text) / 2 >= left - over && px + wide(text) / 2 <= right + over) labels.push({ key: `t${at}`, text, x: px, y: 6, align: "middle", kind: "tick" });
  }
  // Counted from the end that time comes from, whichever side that is.
  const along = (at: number) => Math.abs(x(at) - x.start) * (at < x.from ? -1 : 1);
  spans.forEach(({ at, text, full }, index) => {
    const words = index ? text : full;
    const width = wide(words);
    const next = index < spans.length - 1 ? along(spans[index + 1].at) : Number.POSITIVE_INFINITY;
    const place = index ? along(at) : Math.min(Math.max(along(at), 0), next - width - 14);
    // Pushed out by the next, or with no room before the end: none is better than half of it.
    if (place < -over || place + width > right - left + over) return;
    labels.push({ key: `s${at}`, text: words, x: turned ? right - place : left + place, y: 22, align: turned ? "end" : "start", kind: "span" });
  });
  return { labels, lines };
}

/**
 * The figures of an upright scale, at most `most` of them, each at its height:
 * right against `x`, or over its line when they stand inside the plot.
 */
export function valueLabels(y: Scale, say: (value: number, decimals: number) => string, { most, x, inside = false }: { most: number; x: number; inside?: boolean }): { labels: Label[]; ticks: number[] } {
  let ticks = ticksOf(y, most);
  // One figure alone doesn't say how much a step is. Then they may stand closer, as long as they don't touch.
  for (let more = most + 1; ticks.length < 2 && more <= Math.abs(y.end - y.start) / 20; more += 1) ticks = ticksOf(y, more);
  const decimals = decimalsOf(ticks);
  return { ticks, labels: ticks.map((value) => ({ key: String(value), text: say(value, decimals), x, y: y(value) - (inside ? 15 : 8), align: inside ? "start" : "end", kind: inside ? "over" : "" })) };
}
