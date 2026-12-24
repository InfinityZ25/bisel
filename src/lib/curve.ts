/*
 * The arithmetic of a chart: a scale of round numbers, and a line that goes
 * through its points without inventing a peak or a dip between them.
 */

/** Round numbers that cover the data, zero always among them unless told otherwise. */
export function ticks(low: number, high: number, count = 4, zero = true): number[] {
  const bottom = zero ? Math.min(low, 0) : low;
  const top = zero ? Math.max(high, 0) : high;
  // Nothing yet: from nothing to one, without the quarters.
  if (top === 0 && bottom === 0) return [0, 1];
  const span = top - bottom || Math.abs(top);
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((each) => each * power).find((each) => each >= rough)!;
  const from = Math.floor(bottom / step + 1e-9);
  const to = Math.max(from + 1, Math.ceil(top / step - 1e-9));
  return Array.from({ length: to - from + 1 }, (_, index) => Number(((from + index) * step).toPrecision(12)));
}

export type Gap = number | null;

/** Stretches without a gap in them, each with where it starts. */
function runs(values: readonly Gap[]): { from: number; values: number[] }[] {
  const found: { from: number; values: number[] }[] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    const last = found[found.length - 1];
    if (last && last.from + last.values.length === index) last.values.push(value);
    else found.push({ from: index, values: [value] });
  });
  return found;
}

/** How steep the line is at each point: never so steep that it would pass a neighbour (Fritsch and Carlson). */
function slopes(values: number[]): number[] {
  const count = values.length;
  if (count < 2) return [0];
  const steps = values.slice(1).map((value, index) => value - values[index]);
  const inner = steps.slice(1).map((after, index) => {
    const before = steps[index];
    return before * after <= 0 ? 0 : Math.sign(after) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 4) * 2;
  });
  if (count === 2) return [steps[0], steps[0]];
  return [(3 * steps[0] - inner[0]) / 2, ...inner, (3 * steps[count - 2] - inner[count - 3]) / 2];
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The line through values evenly spaced from 0 to `width`, already in the
 * drawing's units. With `base`, closed down to it: the area under the line.
 */
export function linePath(values: readonly Gap[], width = 100, base?: number): string {
  const step = width / Math.max(1, values.length - 1);
  return runs(values)
    .map((run) => {
      const x = (index: number) => round((run.from + index) * step);
      const steep = slopes(run.values);
      // A point alone between two gaps makes no line. The chart draws it as a dot.
      if (run.values.length === 1) return "";
      const curve = run.values.slice(1).map((value, index) => `C${round((run.from + index + 1 / 3) * step)} ${round(run.values[index] + steep[index] / 3)} ${round((run.from + index + 2 / 3) * step)} ${round(value - steep[index + 1] / 3)} ${x(index + 1)} ${round(value)}`).join("");
      const line = `M${x(0)} ${round(run.values[0])}${curve}`;
      return base === undefined ? line : `${line}V${round(base)}H${x(0)}Z`;
    })
    .join("");
}

/** The same line read off at `count` places from its start to its end. NaN in a gap. */
export function sampleLine(values: readonly Gap[], count: number): number[] {
  const out = new Array<number>(count).fill(Number.NaN);
  const last = values.length - 1;
  for (const run of runs(values)) {
    const steep = slopes(run.values);
    const end = run.values.length - 1;
    for (let place = 0; place < count; place += 1) {
      const at = (last === 0 ? 0 : (place / (count - 1)) * last) - run.from;
      if (at < -1e-9 || at > end + 1e-9) continue;
      const index = Math.min(Math.max(0, Math.floor(at)), Math.max(0, end - 1));
      const t = Math.min(1, Math.max(0, at - index));
      if (end === 0) {
        out[place] = run.values[0];
        continue;
      }
      const [a, b, m, n] = [run.values[index], run.values[index + 1], steep[index], steep[index + 1]];
      out[place] = (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * m + (-2 * t ** 3 + 3 * t ** 2) * b + (t ** 3 - t ** 2) * n;
    }
  }
  return out;
}

/** Part of the way from one sampled line to another. Where only one of them has a value, it's that one's. */
export const mixLines = (from: readonly number[], to: readonly number[], share: number) =>
  to.map((end, index) => {
    const start = from[index];
    return Number.isNaN(end) ? Number.NaN : start === undefined || Number.isNaN(start) ? end : start + (end - start) * share;
  });

/** A sampled line as a path of short straight pieces, too short to see. */
export function samplePath(samples: readonly number[], width = 100, base?: number): string {
  const step = width / (samples.length - 1);
  let out = "";
  let open = -1;
  const close = () => {
    if (base !== undefined && open >= 0) out += `V${round(base)}H${round(open * step)}Z`;
    open = -1;
  };
  samples.forEach((value, index) => {
    if (Number.isNaN(value)) return close();
    out += `${open < 0 ? "M" : "L"}${round(index * step)} ${round(value)}`;
    if (open < 0) open = index;
  });
  close();
  return out;
}

/** Heights moved apart until no two are nearer than `gap`, each as little as it can, inside 0 to `size`. */
export function keepApart(heights: readonly number[], gap: number, size: number): number[] {
  const order = heights.map((height, index) => ({ height, index })).sort((a, b) => a.height - b.height);
  // Those that touch move as one, centred on where they all wanted to be.
  const groups: { sum: number; members: number[] }[] = [];
  const top = (group: { sum: number; members: number[] }) => Math.max(0, Math.min(group.sum / group.members.length - ((group.members.length - 1) * gap) / 2, size - (group.members.length - 1) * gap));
  for (const { height, index } of order) {
    groups.push({ sum: height, members: [index] });
    while (groups.length > 1) {
      const after = groups[groups.length - 1];
      const before = groups[groups.length - 2];
      if (top(before) + before.members.length * gap <= top(after)) break;
      groups.splice(-2, 2, { sum: before.sum + after.sum, members: [...before.members, ...after.members] });
    }
  }
  const out = [...heights];
  for (const group of groups) group.members.forEach((index, at) => (out[index] = top(group) + at * gap));
  return out;
}
