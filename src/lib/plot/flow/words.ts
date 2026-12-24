/*
 * Room for words beside things that stand close together. They never touch, and
 * when they can't all be there it's the lightest that go without.
 */

import { pooled } from "./layers.js";

export type Named = { /** Where the middle of what it names is, across. */ at: number; weight: number; /** How high it is in full, when that isn't two rows. */ tall?: number; /** How far from there it may be and still be read as its name. */ slack?: number };

/**
 * Names beside a column, one under another: in full (2) where there's room, in
 * one row where there isn't, and none (0) where there's not even that. They
 * make room for each other first, as far as each still stands beside its own.
 */
export function beside(all: readonly Named[], size: number, two = 30, one = 16): { rows: 0 | 1 | 2; at: number }[] {
  const order = all.map((_, index) => index).sort((a, b) => all[a].at - all[b].at || a - b);
  const rows = all.map(() => 2 as 0 | 1 | 2);
  const spots = all.map(({ at }) => at);
  const tall = (index: number) => (rows[index] === 2 ? (all[index].tall ?? two) : one);
  // More than there's room for at all can be told at once, without looking who's in whose way: first who says less, then who goes.
  const lightest = [...order].sort((a, b) => all[a].weight - all[b].weight);
  let much = order.reduce((sum, index) => sum + tall(index), 0);
  for (const say of [1, 0] as const)
    for (const index of lightest) {
      if (much <= size) break;
      much -= tall(index) - (say ? one : 0);
      rows[index] = say;
    }
  for (;;) {
    const here = order.filter((index) => rows[index]);
    if (!here.length) break;
    let sum = 0;
    const tops = here.map((index) => (sum += tall(index)) - tall(index));
    const places = pooled(here.length, tops, (each) => ({ sum: all[here[each]].at - tall(here[each]) / 2 - tops[each], count: 1 }), (a, b) => ({ sum: a.sum + b.sum, count: a.count + b.count }), (want) => want.sum / want.count, 0, size - sum);
    here.forEach((index, each) => (spots[index] = places[each] + tall(index) / 2));
    const far = here.filter((index) => Math.abs(spots[index] - all[index].at) > (all[index].slack ?? 7) + 1e-6);
    if (!far.length && sum <= size) break;
    // Of those that push each other about, the lightest says less, or nothing if none can say less.
    const crowd = new Set<number>();
    for (const index of far.length ? far : here) {
      const each = here.indexOf(index);
      let [first, last] = [each, each];
      while (first > 0 && places[first] - places[first - 1] - tall(here[first - 1]) < 0.01) first -= 1;
      while (last < here.length - 1 && places[last + 1] - places[last] - tall(here[last]) < 0.01) last += 1;
      for (let one = first; one <= last; one += 1) crowd.add(here[one]);
      if (first !== last) break;
    }
    const long = lightest.find((index) => crowd.has(index) && rows[index] === 2);
    if (long !== undefined) rows[long] = 1;
    else rows[lightest.find((index) => crowd.has(index))!] = 0;
  }
  return rows.map((row, index) => ({ rows: row, at: spots[index] }));
}

/** A name over two lines, or as many as three if it may, where it has spaces to break at that leave each of them short enough. As even as it can be. */
export function broken(name: string, wide: (text: string) => number, room: number, most = 2): string | null {
  const words = name.split(" ");
  if (words.length < 2) return null;
  const split = (from: number, lines: number): { lines: string[]; wide: number } | null => {
    if (lines === 1) {
      const line = words.slice(from).join(" ");
      return { lines: [line], wide: wide(line) };
    }
    let best: { lines: string[]; wide: number } | null = null;
    for (let to = from + 1; to <= words.length - lines + 1; to += 1) {
      const line = words.slice(from, to).join(" ");
      const rest = split(to, lines - 1);
      const widest = rest && Math.max(wide(line), rest.wide);
      if (widest !== null && (!best || widest < best.wide)) best = { lines: [line, ...rest!.lines], wide: widest };
    }
    return best;
  };
  for (let lines = 2; lines <= Math.min(most, words.length); lines += 1) {
    const found = split(0, lines);
    if (found && found.wide <= room) return found.lines.join("\n");
  }
  return null;
}

export type Step = { /** From where to where along the row the words go. */ from: number; to: number; /** How many steps down from what they name. */ lane: number; /** They end where it ends, instead of beginning where it begins. */ before: boolean; /** Where the line down to them is. */ stem: number };

/**
 * Names under a row of things that are narrower than their names: a staircase,
 * each a step further down than the next, so the line from a thing to its name
 * never goes through another name. Those near the end hang from their other
 * side. null for the ones left out. It's tried from either end and from the
 * largest down, and the way that says most is the one that's taken. Of a few,
 * when that leaves anybody out, it's looked into properly: a small one in the
 * wrong place would otherwise cost a large one its name.
 */
export function stairs(all: readonly { from: number; to: number; width: number; weight: number }[], size: number, lanes: number, gap = 8): (Step | null)[] {
  const heaviest = Math.max(1e-12, ...all.map(({ weight }) => weight));
  /** Everywhere each could stand, the nearest first. */
  const ways = all.map(({ from, to, width }) => {
    const middle = (from + to) / 2;
    const sides = [{ start: from, stem: from + 0.5, before: false }, { start: to - width, stem: to - 0.5, before: true }, { start: Math.max(0, Math.min(size - width, middle - width / 2)), stem: middle, before: false }].filter(({ start }) => start >= 0 && start + width <= size);
    return Array.from({ length: lanes }, (_, lane) => sides.map(({ start, stem, before }): Step => ({ from: start, to: start + width, lane, before, stem }))).flat();
  });
  const apart = (step: Step, other: Step) => {
    if (other.lane === step.lane) return step.from >= other.to + gap || step.to + gap <= other.from;
    // The line to the lower one passes beside the words of the upper.
    const [upper, lower] = other.lane < step.lane ? [other, step] : [step, other];
    return lower.stem < upper.from - 2 || lower.stem > upper.to + 2;
  };
  /** A large one is worth two or three of the smallest. */
  const worth = (index: number) => 0.25 + all[index].weight / heaviest;
  const attempt = (order: readonly number[]) => {
    const steps: (Step | null)[] = all.map(() => null);
    const placed: Step[] = [];
    let said = 0;
    for (const index of order) {
      const found = ways[index].find((step) => placed.every((other) => apart(step, other)));
      if (!found) continue;
      placed.push((steps[index] = found));
      said += worth(index);
    }
    return { steps, said };
  };
  const row = all.map((_, index) => index).sort((one, other) => all[one].from - all[other].from);
  const late = row.filter((index) => all[index].from + all[index].width > size);
  const orders = [[...late, ...row.filter((index) => !late.includes(index)).reverse()], row, row.toReversed(), row.toSorted((one, other) => all[other].weight - all[one].weight)];
  const best = orders.map(attempt).reduce((best, each) => (each.said > best.said + 1e-9 ? each : best)).steps;
  if (all.length > FEW || best.every(Boolean)) return best;
  // From one side to the other, with the ways of doing it that come to most so far. The larger, the nearer to its name.
  const said = (index: number, { lane }: Step) => worth(index) * (1 - lane * 0.03);
  let kept: { steps: (Step | null)[]; said: number }[] = [{ steps: [], said: 0 }];
  for (const index of row) {
    const next = kept.flatMap((one) => [
      { steps: [...one.steps, null], said: one.said },
      ...ways[index].filter((step) => one.steps.every((other) => !other || apart(step, other))).map((step) => ({ steps: [...one.steps, step], said: one.said + said(index, step) })),
    ]);
    kept = next.sort((one, other) => other.said - one.said).slice(0, WIDE);
  }
  if (kept[0].said <= best.reduce((sum, step, index) => sum + (step ? said(index, step) : 0), 0)) return best;
  const steps: (Step | null)[] = all.map(() => null);
  row.forEach((index, at) => (steps[index] = kept[0].steps[at]));
  return steps;
}
/** Up to so many are looked into properly, keeping so many ways of doing it. */
const [FEW, WIDE] = [14, 80];

/** A stretch of the paper that words take. */
export type Box = { left: number; right: number; top: number; bottom: number };
const over = (one: Box, other: Box, air = 0) => one.left < other.right + air && one.right > other.left - air && one.top < other.bottom + air && one.bottom > other.top - air;

/**
 * Words that may stand in one of a few places, the best first: each in the first
 * where it's over nothing, those that weigh most before the others. `stem` is
 * the line from it to what it names, which goes through nobody either. null for
 * those that find none. When that's anybody, it's tried from either end as well:
 * a staircase only comes about from one side to the other.
 */
export function placed<Way extends { box: Box; stem?: Box }>(all: readonly { weight: number; ways: readonly Way[] }[], taken: readonly Box[], paper: Box): (Way | null)[] {
  const heaviest = Math.max(1e-12, ...all.map(({ weight }) => weight));
  const attempt = (order: readonly number[]) => {
    const found: (Way | null)[] = all.map(() => null);
    const [words, lines] = [[...taken], [] as Box[]];
    let said = 0;
    for (const index of order) {
      const way = all[index].ways.find(({ box, stem }) => box.left >= paper.left && box.right <= paper.right && box.top >= paper.top && box.bottom <= paper.bottom && !words.some((other) => over(box, other, 1)) && !lines.some((other) => over(box, other, 1)) && !(stem && words.some((other) => over(stem, other))));
      if (!way) continue;
      found[index] = way;
      words.push(way.box);
      if (way.stem) lines.push(way.stem);
      said += 0.5 + all[index].weight / heaviest;
    }
    return { found, said };
  };
  const row = all.map((_, index) => index);
  const best = attempt(row.toSorted((one, other) => all[other].weight - all[one].weight || one - other));
  if (best.found.every(Boolean)) return best.found;
  return [attempt(row), attempt(row.toReversed())].reduce((one, other) => (other.said > one.said + 1e-9 ? other : one), best).found;
}

export type FreeSpot = {
  /** How large the card is, and the paper it may lie on. */
  wide: number;
  tall: number;
  paper: Box;
  /** What it's about. It stands beside that, as near as it can. */
  about: Box;
  /** What it may not cover: the answer itself, and the hand. */
  never: readonly Box[];
  /** What it had better not. */
  rather: readonly Box[];
  /** Where it is already. It stays unless somewhere else is a good deal better. */
  was?: { x: number; y: number } | null;
};
/** Where a card hides nothing that belongs to what it's about. null when there's no such place. */
export function freeSpot({ wide, tall, paper, about, never, rather, was }: FreeSpot): { x: number; y: number } | null {
  const [low, high] = [paper.top, paper.bottom - tall];
  if (paper.right - paper.left < wide || high < low) return null;
  const middle = (about.top + about.bottom - tall) / 2;
  const across = new Set([about.right + 14, about.left - 14 - wide, paper.left, paper.right - wide, (about.left + about.right - wide) / 2]);
  const down = new Set([middle, about.top, about.bottom - tall, about.bottom + 12, about.top - 12 - tall, low, high]);
  // Right beside a word that it may not cover is the first place that's free.
  for (const box of never) {
    across.add(box.right + 8).add(box.left - 8 - wide);
    down.add(box.bottom + 4).add(box.top - 4 - tall);
  }
  let [best, least] = [null as { x: number; y: number } | null, Number.POSITIVE_INFINITY];
  const look = (x: number, y: number, bonus = 0) => {
    if (x < paper.left - 0.5 || x > paper.right - wide + 0.5 || y < low - 0.5 || y > high + 0.5) return;
    const card = { left: x, right: x + wide, top: y, bottom: y + tall };
    const [aside, off] = [Math.max(about.left - card.right, card.left - about.right, 0), Math.max(about.top - card.bottom, card.top - about.bottom, 0)];
    let cost = Math.hypot(aside, off) + Math.abs(y - middle) * 0.12 - bonus;
    if (cost >= least) return;
    for (const box of never) if (over(card, box, 2)) return;
    for (const box of rather) if (over(card, box)) cost += 26;
    if (cost < least) [best, least] = [{ x, y }, cost];
  };
  if (was) look(was.x, was.y, 40);
  for (const x of across) for (const y of down) look(x, y);
  return best;
}

/** Where things to press stand when each has to be `least` from the next, middle to middle: moved from where they belong as little as they can be, all together. `at` goes upwards. */
export function spaced(at: readonly number[], least: number): number[] {
  // The ones that would touch become one run, which stands around the middle of where its own belong.
  const runs: { sum: number; count: number }[] = [];
  const middle = ({ sum, count }: { sum: number; count: number }) => sum / count;
  at.forEach((each, index) => {
    let run = { sum: each - index * least, count: 1 };
    while (runs.length && middle(runs.at(-1)!) > middle(run)) {
      const last = runs.pop()!;
      run = { sum: last.sum + run.sum, count: last.count + run.count };
    }
    runs.push(run);
  });
  let index = 0;
  return runs.flatMap((run) => Array.from({ length: run.count }, () => middle(run) + least * index++));
}
