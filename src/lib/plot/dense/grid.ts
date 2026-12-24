import { still } from "../../flip.js";
import { onSize } from "../../size.js";
import { between } from "../../steps.js";
import { TIME_ROWS, timeLabels } from "../axis.js";
import { createCard } from "../card.js";
import { hairline, words as write } from "../draw.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { rampTable } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp, linear, type Scale } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { Clock } from "../time.js";
import type { View } from "../view.js";
import { fitted, widthOf } from "../widths.js";

import { cursorOf, fade, grip, takeHold, waysAt, type Band, type Hold } from "./brush.js";
import { edgesOf, placesOf, runsOf, STEPS, stepped, strideFor, taken, type Part, type Year } from "./cells.js";
import type { Crossfilter, Tally } from "./cross.js";
import { byLikeness, type Alike } from "./likeness.js";
import { clearOf, createGlide, lastDown, NARROW, RIM, roofOver, teller, type Parts, type Works } from "./stand.js";

/*
 * The works of a heatmap: a matrix of up to a million figures as colours. They
 * are looked up in a list of 256 and put down as a picture, so its size hardly
 * matters; where there's room each is a tile of its own.
 */

export type Order = "given" | "name" | "size" | "likeness";
export type Picked = { rows: number[] | null; columns: number[] | null };
export type GridOf = {
  source: { values: ArrayLike<number | null>; counts: ArrayLike<number> | null } | { from: Crossfilter; rows: string; columns: string; values: string | null };
  rows: readonly string[];
  /** Names, or moments evenly apart. */
  columns: readonly string[] | { start: number; step: number; count: number };
  year: (Year & { month: (index: number) => string; /** Whether it's folded into strips, by how many weeks a stylesheet says there's room for. */ folds: boolean }) | null;
  /** What the rows are, and the columns: said once at the corner of each axis. */
  rowsName: string;
  columnsName: string;
  order: Order;
  /** Whether the columns are put in order as well. */
  both: boolean;
  compare: (one: string, other: string) => number;
  /** What's neither much nor little: then there are two colours, away from it. */
  middle: number | null;
  domain: readonly [number, number] | null;
  edges: boolean;
  clock: Clock;
  say: (value: number) => string;
  /** The same at an end of the scale, where there may be more beyond it. */
  sayEnd: (value: number, beyond: "under" | "over" | null) => string;
  /** Both ends of a part of it in one, where there's no room for two. */
  sayPart: (from: number, to: number) => string;
  picked: Picked | null;
  onPick: (picked: Picked | null) => void;
  onPass: () => void;
};
export type GridFacts = {
  kind: "cell" | "box";
  /** By their places in what was given, and one of each for a cell. */
  rows: number[];
  columns: number[];
  /** Its figure, or the average of a box. NaN where there's none. */
  value: number;
  count: number;
  /** What the whole row and the whole column come to. */
  row: number;
  column: number;
  /** Of a box, what all the others come to. NaN when there are none, or when they're only counted. */
  rest: number;
  /** When it's one of the groups: which, and in what it's furthest from the others. */
  group: { of: Way; index: number; apart: { index: number; mine: number; rest: number }[] } | null;
};
export type Way = "rows" | "columns";
/** The groups there are and where they stand, while they're at rest and all in view. */
export type GridGroups = { left: number; top: number; width: number; height: number; rows: Bunch[]; columns: Bunch[] };
type Bunch = { from: number; to: number; count: number };
export type GridWorks = Works<GridFacts> & {
  readonly keyed: boolean;
  leave: () => void;
  /** What's picked comes to this, for as long as it's picked. */
  chosen: Pick<Works<GridFacts>, "facts" | "subscribe">;
  groups: { readonly facts: GridGroups | null; subscribe: (listener: () => void) => () => void };
  /** Picks a group, or lets go of it. */
  take: (of: Way, index: number) => void;
  /** Shows which one it is. */
  light: (group: { of: Way; index: number } | null) => void; /** The figures as they are now, and the order they're in. */ figures: () => { values: ArrayLike<number | null>; counts: ArrayLike<number> | null; rows: ArrayLike<number>; columns: ArrayLike<number> } };
export type GridParts = Parts & { legend: HTMLElement | null };

const BARS = 26;
const GAP = 6;
/** Room between two groups, and between the strips of a year that's folded: that one has the names of its months in it. */
const APART = 6;
const MONTHS = 20;
/** How far apart names have to be to lean beside each other. */
const LEAN = 11;
/** Of a box shorter than this a grip would cover too much, and in one narrower than that two of them would meet. */
const GRIPS = { along: 60, inside: 24 };
/** How long rows take to their new places, and when it's the columns' turn. */
const EACH = 0.62;
const TURN = 0.7;
/** Of so many rows or columns nobody needs to come closer. */
export const NEAR = { rows: 40, columns: 48 };
/** From the least to the most, or without the few that are far away from all the others. */
function mostOf(values: ArrayLike<number | null>, low: number, high: number): [number, number] {
  const bins = new Uint32Array(2000);
  const per = 1999 / (high - low);
  let count = 0;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index] as number;
    if (value === null || value !== value) continue;
    bins[Math.floor((value - low) * per)] += 1;
    count += 1;
  }
  const after = (share: number) => {
    let bin = 0;
    for (let sum = bins[0]; sum < count * share && bin < 1999; ) sum += bins[(bin += 1)];
    return bin;
  };
  const [near, far] = [after(0.004), after(0.996) + 1];
  const main = far - near;
  const tidy = (value: number) => Number(value.toPrecision(2));
  return [near > main * 0.5 ? tidy(low + near / per) : low, 2000 - far > main * 0.5 ? tidy(low + far / per) : high];
}
const [MINUTE, DAY] = [60_000, 86_400_000];
const isClocked = (columns: GridOf["columns"]): columns is { start: number; step: number; count: number } => "step" in columns;
/** A moment beside the axis that says its day: where all of it is one day, only the hour. */
export const briefly = (clock: Clock, { start, step, count }: { start: number; step: number; count: number }, column: number) =>
  (step >= MINUTE && step < DAY && start + (count - 1) * step < clock.next(start, "day") ? clock.word(start + column * step, "minute") : clock.moment(start + column * step, step));
const upTo = (count: number) => Array.from({ length: count }, (_, index) => index);
/** A sheet of sums for boxes, as soon as there's so much that going through it takes longer than a frame has. */
const SHEET = 20_000;
type Cut = { /** The places where another group begins. */ cuts: readonly number[]; /** For each row or column, how many of those are before it. */ of: Uint16Array };
const uncut = (count: number): Cut => ({ cuts: [], of: new Uint16Array(count) });
const cutInto = (order: readonly number[], cuts: readonly number[]): Cut => {
  const of = new Uint16Array(order.length);
  order.forEach((one, place) => (of[one] = cuts.filter((cut) => cut <= place).length));
  return { cuts, of };
};
const soft = (share: number) => (share < 0.5 ? 4 * share ** 3 : 1 - (-2 * share + 2) ** 3 / 2);

export function createGrid(parts: GridParts, latest: () => GridOf, across: View, up: View): GridWorks {
  const { root, picture, frame, legend } = parts;
  const me = {};
  const facts = teller<GridFacts>();
  const chosen = teller<GridFacts>();
  const bunches = teller<GridGroups>();
  const words = createLabels(parts.words);
  // What's read is said over the names, in an element that needn't be drawn with them.
  const front = parts.words.appendChild(Object.assign(document.createElement("div"), { className: "absolute inset-0 z-1" }));
  const marks = createLabels(front);
  const card = createCard(parts.card);
  const down = lastDown(root);

  let quick = true;
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let tilt = 0;
  let begunAt = false;

  // The figures.
  let values: ArrayLike<number | null> = [];
  let counts: ArrayLike<number> | null = null;
  let [rows, columns] = [0, 0];
  let edition = 0;
  let steps: Uint8Array = new Uint8Array(0);
  let edges: ReturnType<typeof edgesOf> = { rows: new Float64Array(0), columns: new Float64Array(0), inRows: new Float64Array(0), inColumns: new Float64Array(0) };
  let [low, high] = [0, 1];
  /** Whether there's any that's past an end of the scale. */
  let beyond = [false, false];
  /** All of them have the same figure: there's no scale to that. */
  let flat = false;
  let known: { values: unknown; counts: unknown; domain: string } | null = null;
  let most = 1;
  const tones = createGlide(0.07);
  const sizes = createGlide(0.07);

  // The order, and the way to another.
  let order: { rows: number[]; columns: number[]; key: string } = { rows: [], columns: [], key: "" };
  let places: { rows: Float64Array; columns: Float64Array } = { rows: new Float64Array(0), columns: new Float64Array(0) };
  let way: { rows: [Float64Array, Float64Array] | null; columns: [Float64Array, Float64Array] | null; gone: number } | null = null;
  // Groups, once they stand by likeness: a gap opens between them when everybody has arrived, and shuts before anybody leaves.
  let groups: Record<Way, Cut> = { rows: uncut(0), columns: uncut(0) };
  let coming: Record<Way, Cut> | null = null;
  const gaps = createGlide(0.09);
  gaps.aim([0], true);
  /** The gap in places, and how much smaller a place is for it. */
  let spread = { rows: { gap: 0, by: 1 }, columns: { gap: 0, by: 1 } };
  let lit: { of: Way; index: number } | null = null;
  // The strips of a year that's folded: how many weeks go into each, and from one to the next in pixels.
  let fold = { strips: 1, per: 1, pitch: 0 };
  let weeks = 0;

  // The part of the scale that's looked at, in shares of it.
  let part: [number, number] | null = null;

  let reading: { row: number; column: number } | null = null;
  let keyed = false;
  let hand: Spot | null = null;
  let hold: Hold | null = null;
  let begun: { row: number; column: number } | null = null;
  let doing = false;

  let tally: { of: object; key: string; tally: Tally; edition: number; /** The least and the most there is before anything is filtered. */ ends: [number, number] } | null = null;
  const source = () => {
    const { source } = latest();
    return "from" in source ? source : null;
  };
  const keyOf = (from: { rows: string; columns: string; values: string | null }) => `${from.rows}|${from.columns}|${from.values}`;
  /** Averages out of counts and sums, and the counts with them. */
  const counted = (told: GridOf, from: { from: Crossfilter; rows: string; columns: string; values: string | null }) => {
    const { from: things } = from;
    const key = keyOf(from);
    const size = rows * columns;
    if (tally?.of !== things || tally.key !== key) {
      tally?.tally.stop();
      const [one, other] = [things.column(from.rows).values, things.column(from.columns).values];
      const spots = new Uint16Array(things.count);
      for (let index = 0; index < spots.length; index += 1) {
        const spot = one[index] * columns + other[index];
        spots[index] = spot >= 0 && spot < size ? spot : size;
      }
      tally = { of: things, key, tally: things.tally({ places: spots, size, ignoring: [from.rows, from.columns], sum: from.values ?? undefined }), edition: -1, ends: [0, 1] };
      const { whole } = tally.tally;
      if (from.values !== null) {
        const enough = whole.counts.reduce((top, count) => Math.max(top, count), 0) * 0.02;
        const all = Array.from({ length: size }, (_, index) => (whole.counts[index] > enough ? whole.sums[index] / whole.counts[index] : Number.NaN)).filter((value) => value === value);
        const [least, top] = all.length ? [Math.min(...all), Math.max(...all)] : [0, 1];
        tally.ends = [least > 0 && least < top * 0.4 ? 0 : least, top];
      }
    }
    // Asked each time: whoever has the scale may set it anew while the same things are counted.
    if (from.values !== null) [low, high] = told.domain ?? tally.ends;
    const now = tally.tally.counts;
    tally.edition = tally.tally.edition;
    counts = now.slice(0, size);
    most = 1;
    for (let index = 0; index < size; index += 1) if (now[index] > most) most = now[index];
    if (from.values === null) {
      values = counts;
      [low, high] = [0, most];
    } else {
      const { sums } = tally.tally;
      values = Float64Array.from({ length: size }, (_, index) => (now[index] ? sums[index] / now[index] : Number.NaN));
    }
    if (told.middle !== null) spanMiddle(told.middle);
  };
  const spanMiddle = (middle: number) => {
    const reach = Math.max(high - middle, middle - low) || 1;
    [low, high] = [middle - reach, middle + reach];
  };
  /** Brings the figures up to date. Gives back whether they're others. */
  const gather = (told: GridOf) => {
    rows = told.rows.length;
    columns = isClocked(told.columns) ? told.columns.count : told.columns.length;
    const domain = `${told.domain}|${told.middle}|${rows}|${columns}`;
    flat = false;
    if ("from" in told.source) {
      // Its own filters change nothing in it but what's drawn over it.
      if (tally?.of === told.source.from && tally.key === keyOf(told.source) && tally.edition === tally.tally.edition && known?.domain === domain) return;
      counted(told, told.source);
    } else {
      if (known?.values === told.source.values && known.counts === told.source.counts && known.domain === domain) return;
      tally?.tally.stop();
      tally = null;
      ({ values, counts } = told.source);
      [low, high] = [Infinity, -Infinity];
      for (let index = 0; index < values.length; index += 1) {
        const value = values[index] as number;
        if (value === null) continue;
        if (value < low) low = value;
        if (value > high) high = value;
      }
      if (!(low <= high)) [low, high] = [0, 1];
      flat = low === high && !told.domain && told.middle === null;
      // One that's far beyond the others would leave them all the same colour. It has the last one, and the scale says so.
      if (!told.domain && told.middle === null && low < high) [low, high] = mostOf(values, low, high);
      if (told.domain) [low, high] = told.domain;
      else if (told.middle !== null) spanMiddle(told.middle);
      // A scale that all but begins at nothing begins there.
      else if (low > 0 && low < high * 0.4) low = 0;
      most = 1;
      if (counts) for (let index = 0; index < counts.length; index += 1) if (counts[index] > most) most = counts[index];
    }
    known = { values, counts, domain };
    beyond = [false, false];
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index] as number;
      if (value === null) continue;
      if (value < low) beyond[0] = true;
      if (value > high) beyond[1] = true;
    }
    edition += 1;
    steps = flat ? Uint8Array.from({ length: values.length }, (_, index) => ((values[index] ?? Number.NaN) === low ? 1 + STEPS / 2 : 0)) : stepped(values, low, high);
    edges = edgesOf(values, counts, rows, columns);
    if (counts) {
      const jump = quick || tally?.of !== undefined && (tally.of as Crossfilter).held;
      tones.aim(steps, jump || undefined);
      sizes.aim(Float64Array.from({ length: rows * columns }, (_, index) => Math.sqrt(counts![index] / most)), jump || undefined);
    }
    legendStage?.redraw();
  };

  const orderBy = (told: GridOf) => {
    // What's filtered moves the figures, and not the rows: nobody could follow both.
    const key = `${told.order}|${told.both}|${rows}|${columns}|${told.order === "given" ? "" : "from" in told.source ? "" : edition}`;
    if (key === order.key) return;
    const names = isClocked(told.columns) ? null : told.columns;
    const by = (count: number, names: readonly string[] | null, come: Float64Array, alike: () => Alike): Alike => {
      const all = upTo(count);
      if (told.order === "likeness") return alike();
      if (told.order === "name" && names) all.sort((one, other) => told.compare(names[one], names[other]));
      if (told.order === "size") all.sort((one, other) => (come[other] || -Infinity) - (come[one] || -Infinity) || one - other);
      return { order: all, cuts: [] };
    };
    const at = (row: number, column: number) => (values[row * columns + column] ?? Number.NaN) as number;
    const down = by(rows, told.rows, counts ? edges.inRows : edges.rows, () => byLikeness(rows, columns, at));
    const along = told.both ? by(columns, names, counts ? edges.inColumns : edges.columns, () => byLikeness(columns, rows, (column, row) => at(row, column))) : { order: upTo(columns), cuts: [] };
    const next = { rows: down.order, columns: along.order, key };
    const cut = { rows: cutInto(down.order, down.cuts), columns: cutInto(along.order, along.cuts) };
    lit = null;
    const goal = { rows: placesOf(next.rows), columns: placesOf(next.columns) };
    const jump = quick || still() || !order.key || places.rows.length !== rows || places.columns.length !== columns;
    order = next;
    reading = null;
    if (jump) {
      places = goal;
      way = null;
      groups = cut;
      coming = null;
      gaps.aim([1], true);
      return;
    }
    coming = cut;
    gaps.aim([0]);
    const other = (one: Float64Array, two: Float64Array): [Float64Array, Float64Array] | null => (one.some((place, index) => Math.abs(place - two[index]) > 0.01) ? [one.slice(), two] : null);
    way = { rows: other(places.rows, goal.rows), columns: other(places.columns, goal.columns), gone: 0 };
  };
  /** Rows first and then columns: two things at once can't be followed. */
  const walk = (elapsed: number) => {
    if (!way) return false;
    way.gone += elapsed;
    const { rows: down, columns: along, gone } = way;
    const move = (pair: [Float64Array, Float64Array] | null, since: number) => {
      if (!pair) return null;
      const share = soft(between(since / EACH, 0, 1));
      return pair[0].map((from, index) => from + (pair[1][index] - from) * share);
    };
    const late = down ? TURN : 0;
    places = { rows: move(down, gone) ?? places.rows, columns: move(along, gone - late) ?? places.columns };
    if (gone < (along ? late : 0) + EACH) return true;
    places = { rows: placesOf(order.rows), columns: placesOf(order.columns) };
    way = null;
    if (coming) {
      groups = coming;
      coming = null;
      gaps.aim([0], true);
      gaps.aim([1]);
    }
    return false;
  };

  // Its colours, as one number for each step.
  let table: { key: string; numbers: Uint32Array; styles: string[]; dark: boolean[] } | null = null;
  const colours = ({ ink }: Layer, split: boolean) => {
    const surface = ink.rgb("surface");
    const key = `${ink("ramp-1")}${ink("ramp-7")}${ink("split-1")}${surface}|${split}|${part}`;
    if (table?.key === key) return table;
    const ramp = rampTable(ink, split ? "split" : "ramp");
    const numbers = new Uint32Array(256);
    const styles = [""];
    const dark = [false];
    const back = surface[0] * 0.3 + surface[1] * 0.59 + surface[2] * 0.11;
    for (let step = 1; step < 256; step += 1) {
      const share = (step - 1) / STEPS;
      const inside = !part || (share >= part[0] - 1e-6 && share <= part[1] + 1e-6);
      const at = Math.round(share * 255) * 3;
      // Those outside the part that's looked at stay as a trace, so one still knows where one is.
      const [red, green, blue] = [0, 1, 2].map((index) => Math.round(inside ? ramp[at + index] : surface[index] + (ramp[at + index] - surface[index]) * 0.09));
      numbers[step] = (255 << 24) | (blue << 16) | (green << 8) | red;
      styles.push(`rgb(${red} ${green} ${blue})`);
      dark.push(Math.abs(red * 0.3 + green * 0.59 + blue * 0.11 - back) > 118);
    }
    legendStage?.redraw();
    return (table = { key, numbers, styles, dark });
  };

  // The picture they come to, made again when what's in it is something else. In other colours, what's in it is the same.
  const canvas = document.createElement("canvas");
  let made: { key: string; colours: string; rows: [number, number]; columns: [number, number]; by: Record<Way, number>; image: ImageData; steps: Uint8Array } | null = null;
  const bake = (key: string, down: Part, along: Part, rowOrder: ArrayLike<number>, columnOrder: ArrayLike<number>, rest: number) => {
    if (made?.key !== key) {
      const { wide, tall, steps: found } = taken(steps, columns, down, along, rowOrder, columnOrder, rest);
      if (canvas.width < wide) canvas.width = wide;
      if (canvas.height < tall) canvas.height = tall;
      made = { key, colours: "", rows: [down.from, down.from + tall * down.by], columns: [along.from, along.from + wide * along.by], by: { rows: down.by, columns: along.by }, image: new ImageData(wide, tall), steps: found };
    }
    if (made.colours !== table!.key) {
      made.colours = table!.key;
      const dots = new Uint32Array(made.image.data.buffer);
      const { numbers } = table!;
      for (let index = 0; index < dots.length; index += 1) dots[index] = numbers[made.steps[index]];
      canvas.getContext("2d")!.putImageData(made.image, 0, 0);
    }
    return made;
  };

  let x: Scale = linear(0, 1, 0, 1);
  const cell = () => ({
    wide: (plot.width / (across.to - across.from)) * spread.columns.by,
    tall: fold.strips > 1 ? (plot.height - (fold.strips - 1) * MONTHS) / (fold.strips * rows) : (plot.height / (up.to - up.from)) * spread.rows.by,
  });
  /** How far down something is, in places from the top. The view counts from below, as every height does. */
  const y = (place: number) => (fold.strips > 1 ? place * cell().tall : ((place - (rows - up.to)) / (up.to - up.from)) * plot.height);
  const placeOf = (of: Way, index: number) => (places[of][index] + spread[of].gap * groups[of].of[index]) * spread[of].by;
  const topOf = (row: number) => y(placeOf("rows", row));
  const leftOf = (column: number) => x(fold.strips > 1 ? column % fold.per : placeOf("columns", column));
  /** Of a year that's folded, how far down the strip is that a week is in. */
  const stripOf = (column: number) => Math.floor(column / fold.per);
  const downOf = (column: number) => (fold.strips > 1 ? stripOf(column) * fold.pitch : 0);
  /** Which place is there, with the gaps between the groups taken out. In a gap it's the nearer one. */
  const placeAt = (of: Way, at: number) => {
    const { gap, by } = spread[of];
    const { cuts } = groups[of];
    let place = at / by;
    if (!gap) return place;
    for (const cut of cuts) {
      if (place < cut) return place;
      if (place < cut + gap) return place < cut + gap / 2 ? cut - 1e-6 : cut;
      place -= gap;
    }
    return place;
  };
  const rowAt = (pixel: number) => placeAt("rows", rows - up.to + (pixel / plot.height) * (up.to - up.from));
  const columnAt = (pixel: number) => placeAt("columns", x.back(pixel));
  /** The places in view as stretches between gaps. */
  const pieces = (of: Way, from: number, to: number) => [...groups[of].cuts.filter((cut) => gaps.now[0] > 0 && cut > from && cut < to), to].map((end, index, all) => [index ? all[index - 1] : from, end] as const);
  /** What's picked as boxes on the plot. A year that's folded has one for each strip it reaches into. */
  const boxesOf = (picked: Picked) => {
    const { wide, tall } = cell();
    const down = picked.rows ? runsOf(picked.rows.map((row) => Math.round(places.rows[row]))) : [[0, rows] as [number, number]];
    const along = (picked.columns ? runsOf(picked.columns.map((column) => Math.round(places.columns[column]))) : [[0, columns] as [number, number]]).flatMap(([from, to]) => {
      const cut: [number, number][] = [];
      for (let at = from; at < to; ) {
        const end = Math.min(to, fold.strips > 1 ? (stripOf(at) + 1) * fold.per : to);
        cut.push([at, end]);
        at = end;
      }
      return cut;
    });
    return down.flatMap(([from, to]) => along.map(([first, last]) => {
      const strip = downOf(first);
      return { left: leftOf(order.columns[first]), right: leftOf(order.columns[last - 1]) + wide, top: strip + topOf(order.rows[from]), bottom: strip + topOf(order.rows[to - 1]) + tall };
    }));
  };

  const drawCells = (layer: Layer, told: GridOf) => {
    const { context, ratio, ink } = layer;
    const split = told.middle !== null;
    const { styles, dark } = colours(layer, split);
    const { wide, tall } = cell();
    const rest = split ? 1 + STEPS / 2 : 1;
    const seenRows: [number, number] = fold.strips > 1 ? [0, rows] : [Math.max(0, Math.floor(rowAt(0))), Math.min(rows, Math.ceil(rowAt(plot.height) - 1e-6))];
    const seenColumns: [number, number] = fold.strips > 1 ? [0, columns] : [Math.max(0, Math.floor(columnAt(0))), Math.min(columns, Math.ceil(columnAt(plot.width) - 1e-6))];
    const many = (seenRows[1] - seenRows[0]) * (seenColumns[1] - seenColumns[0]);
    const gapOf = (size: number) => (size >= 22 ? 2 : size >= 9 ? 1 : size >= 5 ? 1 / ratio : 0);
    // Where they touch one way they're a picture, and lines across it would only cut it in strips.
    const [aside, below] = Math.min(wide, tall) < 5 ? [0, 0] : [gapOf(wide), gapOf(tall)];

    if (counts || fold.strips > 1 || (many <= 1800 && Math.min(wide, tall) >= 9)) {
      // Each a tile of its own. Those of one colour go down together.
      const tiles = new Map<number, Path2D>();
      const all = way ? { rows: upTo(rows), columns: upTo(columns) } : { rows: order.rows.slice(...seenRows), columns: order.columns.slice(...seenColumns) };
      const corner = Math.min(3, Math.min(wide, tall) / 5);
      const says: { text: string; x: number; y: number; dark: boolean }[] = [];
      const room = !counts && many <= 500 && wide >= 34 && tall >= 19;
      const sides = all.columns.map((column) => {
        const left = leftOf(column);
        return [crisp(left, ratio), crisp(left + wide, ratio), crisp(downOf(column), ratio)];
      });
      const most = Math.min(wide, tall) - 1;
      for (const row of all.rows) {
        const height = topOf(row);
        const [first, last] = [crisp(height, ratio), crisp(height + tall, ratio)];
        if (last < -tall || first > plot.height + tall) continue;
        for (let at = 0; at < sides.length; at += 1) {
          const [top, bottom] = [first + sides[at][2], last + sides[at][2]];
          const column = all.columns[at];
          const index = row * columns + column;
          if (!steps[index]) continue;
          let left = sides[at][0];
          let right = sides[at][1];
          let from = top;
          let to = bottom;
          let step = steps[index];
          if (counts) {
            // Its area says how many there are, about its middle.
            const side = Math.max(2, most * sizes.now[index]);
            step = Math.round(tones.now[index]) || step;
            left = crisp((left + right - side) / 2, ratio);
            from = crisp((top + bottom - side) / 2, ratio);
            right = left + side + aside;
            to = from + side + below;
          }
          let path = tiles.get(step);
          if (!path) tiles.set(step, (path = new Path2D()));
          const [broad, high] = [Math.max(1 / ratio, right - left - aside), Math.max(1 / ratio, to - from - below)];
          // Of a small one nobody sees the corners.
          if (broad < 4) path.rect(left, from, broad, high);
          else path.roundRect(left, from, broad, high, corner);
          if (room) says.push({ text: told.say(values[index] as number), x: (left + right - aside) / 2, y: (from + to - below) / 2, dark: dark[step] });
        }
      }
      for (const [step, path] of tiles) {
        context.fillStyle = styles[step];
        context.fill(path);
      }
      // The figure itself, where it fits in all of them.
      if (room && Math.max(...says.map(({ text }) => widthOf(`400 11px ${ink.family}`, text))) <= wide - 4) for (const say of says) write(layer, say.text, say.x, say.y, { align: "center", color: say.dark ? ink("surface") : ink("ink") });
      return;
    }
    const by = (size: number) => Math.max(1, Math.ceil(1 / (size * ratio) - 0.12));
    const steppedBy = { rows: by(tall), columns: by(wide) };
    context.imageSmoothingEnabled = false;
    if (way) {
      // Each row a strip of the picture, on its way; and then each column.
      const [down, along] = [{ from: 0, to: rows, by: 1 }, { from: 0, to: columns, by: 1 }];
      const first = way.rows !== null && way.gone < TURN;
      const stands = way.columns?.[0] ?? places.columns;
      bake(`${edition}|${order.key}|${first}`, down, along, first ? upTo(rows) : order.rows, first ? upTo(columns).sort((one, other) => stands[one] - stands[other]) : upTo(columns), rest);
      if (first)
        for (let row = 0; row < rows; row += 1) {
          const [top, bottom] = [crisp(topOf(row), ratio), crisp(topOf(row) + tall, ratio)];
          if (bottom >= 0 && top <= plot.height) context.drawImage(canvas, 0, row, columns, 1, x(0), top, x(columns) - x(0), Math.max(1 / ratio, bottom - top));
        }
      else
        for (let column = 0; column < columns; column += 1) {
          const [left, right] = [crisp(leftOf(column), ratio), crisp(leftOf(column) + wide, ratio)];
          if (right >= 0 && left <= plot.width) context.drawImage(canvas, column, 0, 1, rows, left, y(0), Math.max(1 / ratio, right - left), y(rows) - y(0));
        }
    } else {
      // What's in view and half as much round it, so a hand can go along without its being made again each time.
      const region = ([from, to]: [number, number], size: number, step: number) => {
        const more = Math.ceil((to - from) / 2 / step) * step;
        const grid = more * 2 || step;
        const first = Math.max(0, Math.floor((from - more / 2) / grid) * grid);
        return { from: first, to: Math.min(size, Math.ceil((to + more / 2) / grid) * grid), by: step };
      };
      const [down, along] = [region(seenRows, rows, steppedBy.rows), region(seenColumns, columns, steppedBy.columns)];
      const { rows: held, columns: taken, by } = bake(`${edition}|${order.key}|${JSON.stringify([down, along])}`, down, along, order.rows, order.columns, rest);
      // One picture, laid down in as many pieces as there are groups.
      for (const [top, bottom] of pieces("rows", held[0], held[1]))
        for (const [left, right] of pieces("columns", taken[0], taken[1])) {
          const [at, height] = [topOf(order.rows[top]), (bottom - top) * tall];
          context.drawImage(canvas, (left - taken[0]) / by.columns, (top - held[0]) / by.rows, (right - left) / by.columns, (bottom - top) / by.rows, leftOf(order.columns[left]), at, (right - left) * wide, height);
        }
    }
    context.imageSmoothingEnabled = true;
    // The gaps between them, once they're large enough to have any.
    fade(layer, 1, () => {
      if (aside) for (const column of order.columns.slice(...seenColumns)) context.fillRect(crisp(leftOf(column) + wide, ratio) - aside, 0, aside, plot.height);
      if (below) for (const row of order.rows.slice(...seenRows)) context.fillRect(0, crisp(topOf(row) + tall, ratio) - below, plot.width, below);
    });
  };

  /** What the bars along the edges are of, and how far each goes. */
  const barOf = (told: GridOf) => {
    const [ofRows, ofColumns] = counts ? [edges.inRows, edges.inColumns] : [edges.rows, edges.columns];
    const base = counts ? 0 : (told.middle ?? Math.min(low, 0) + (low > 0 ? low : 0));
    const top = (all: Float64Array) => all.reduce((far, value) => (value === value ? Math.max(far, Math.abs(value - base)) : far), 0) || 1;
    const [topRows, topColumns] = [top(ofRows), top(ofColumns)];
    return {
      row: (row: number) => (ofRows[row] === ofRows[row] ? Math.abs(ofRows[row] - base) / topRows : 0),
      column: (column: number) => (ofColumns[column] === ofColumns[column] ? Math.abs(ofColumns[column] - base) / topColumns : 0),
      /** Under the middle is another colour. */
      under: { row: (row: number) => told.middle !== null && ofRows[row] < base, column: (column: number) => told.middle !== null && ofColumns[column] < base },
    };
  };
  const drawEdges = (layer: Layer, told: GridOf, only: { rows: readonly number[]; columns: readonly number[] } | null) => {
    if (!told.edges) return;
    const { context, ratio, ink } = layer;
    const bars = barOf(told);
    const { wide, tall } = cell();
    const colour = (under: boolean) => (only ? ink("ink") : told.middle !== null ? ink(under ? "split-2" : "split-6") : ink("chart-2"));
    context.globalAlpha = only ? 1 : 0.5;
    const least = only ? 2 : 1 / ratio;
    for (const under of told.middle === null ? [false] : [false, true]) {
      const path = new Path2D();
      for (const column of only?.columns ?? order.columns) {
        const [left, right] = [crisp(leftOf(column), ratio), crisp(leftOf(column) + wide, ratio)];
        if (right < 0 || left > plot.width || bars.under.column(column) !== under) continue;
        const height = Math.max(1, bars.column(column) * (BARS - 2));
        path.rect(left, crisp(-GAP - height, ratio), Math.max(least, right - left - (wide >= 5 ? 1 : 0)), height);
      }
      for (const row of only?.rows ?? order.rows) {
        const [top, bottom] = [crisp(topOf(row), ratio), crisp(topOf(row) + tall, ratio)];
        if (bottom < 0 || top > plot.height || bars.under.row(row) !== under) continue;
        path.rect(plot.width + GAP, top, Math.max(1, bars.row(row) * (BARS - 2)), Math.max(least, bottom - top - (tall >= 5 ? 1 : 0)));
      }
      context.fillStyle = colour(under);
      context.fill(path);
    }
    context.globalAlpha = 1;
  };

  /** The line between one month and the next: down, a step aside, and down. */
  const drawMonths = (layer: Layer, year: NonNullable<GridOf["year"]>) => {
    const { context, ratio, ink } = layer;
    const { wide, tall } = cell();
    context.beginPath();
    for (const { day } of year.months) {
      if (day <= 0) continue;
      const [row, column] = year.at(day);
      const strip = downOf(column);
      const [left, right, step] = [leftOf(column), leftOf(column) + wide, strip + row * tall].map((at) => crisp(at, ratio) - 0.5);
      if (row) {
        context.moveTo(right, strip - 2);
        context.lineTo(right, step);
        context.lineTo(left, step);
      } else context.moveTo(left, strip - 2);
      context.lineTo(left, strip + rows * tall + 1);
    }
    context.strokeStyle = ink("surface");
    context.lineWidth = 3.5;
    context.stroke();
    context.strokeStyle = ink("ink-3");
    context.lineWidth = 1;
    context.stroke();
  };

  /** A name that leans, its end under what it belongs to. The one that's read covers its neighbours. */
  const leaning = (layer: Layer, name: string, at: number, read = false) => {
    const { context, ink } = layer;
    context.save();
    context.translate(at + 4, plot.height + 7);
    context.rotate(-Math.PI / 4);
    const room = (tilt - 10) / 0.707;
    if (read) {
      const wide = Math.min(room, widthOf(`500 11px ${ink.family}`, name));
      context.fillStyle = ink("surface");
      context.fillRect(-wide - 6, -8, wide + 10, 16);
    }
    write(layer, name, 0, 0, { align: "end", color: ink(read ? "ink" : "ink-3"), weight: read ? 500 : 400, room });
    context.restore();
  };

  /** Names that lean are slow to draw, and stay where they are while the figures change: they're kept as a picture. */
  let leant: { key: string; picture: HTMLCanvasElement | null } = { key: "", picture: null };
  const allLeaning = (layer: Layer, names: readonly string[], wide: number) => {
    const { context, ratio, ink } = layer;
    // Every other one where they'd lie on each other.
    const stride = Math.ceil(LEAN / wide);
    const each = (into: Layer) => names.forEach((name, column) => {
      const at = leftOf(column) + wide / 2;
      if (Math.round(places.columns[column]) % stride === 0 && at >= 0 && at <= plot.width) leaning(into, name, at);
    });
    const key = `${names}|${places.columns}|${spread.columns.gap}|${across.from}|${across.to}|${plot.width}|${plot.height}|${plot.left}|${layer.width}|${ratio}|${ink("ink-3")}|${ink.family}`;
    if (key !== leant.key) {
      // Not while they move: a picture for one frame is work for nothing.
      leant = { key, picture: null };
      return each(layer);
    }
    // On whole pixels of the screen, both when it's taken and when it's put back.
    const [aside, down] = [crisp(RIM + plot.left, ratio), Math.floor(plot.height * ratio) / ratio];
    if (!leant.picture) {
      const picture = Object.assign(document.createElement("canvas"), { width: Math.ceil(layer.width * ratio), height: Math.ceil((tilt + 14) * ratio) });
      const own = picture.getContext("2d")!;
      own.setTransform(ratio, 0, 0, ratio, aside * ratio, -down * ratio);
      each({ ...layer, context: own });
      leant.picture = picture;
    }
    context.drawImage(leant.picture, -aside, down, leant.picture.width / ratio, leant.picture.height / ratio);
  };

  const base = (layer: Layer, elapsed: number): boolean => {
    const { context, ratio, ink } = layer;
    const told = latest();
    const all = layer.width - RIM * 2;
    const narrow = all < NARROW;
    gather(told);
    if (!rows || !columns) {
      words.set([], true);
      bunches.say(null);
      return false;
    }
    orderBy(told);
    let moving = walk(quick ? 1 : elapsed);
    moving = gaps.step(elapsed) || moving;
    if (counts) {
      moving = tones.step(elapsed) || moving;
      moving = sizes.step(elapsed) || moving;
    }

    const font = `400 11px ${ink.family}`;
    const names = isClocked(told.columns) ? null : told.columns;
    const gutter = Math.ceil(Math.min(all * (narrow ? 0.3 : 0.34), Math.max(...told.rows.map((name) => widthOf(font, name))) + 9));
    const right = told.edges ? BARS + GAP : 0;
    const width = Math.max(1, all - gutter - right);
    if (quick && told.year?.folds) weeks = Number(getComputedStyle(root).getPropertyValue("--per")) || columns;
    const strips = told.year?.folds ? Math.ceil(columns / weeks) : 1;
    const longest = names && !told.year ? Math.max(...names.map((name) => widthOf(font, name))) : 0;
    // Names that don't fit across lean, where they're far enough apart.
    tilt = names && !told.year && longest > width / columns - 4 && width / columns >= LEAN / 2 && longest > 24 ? Math.min(74, longest * 0.707 + 12) : 0;
    const foot = names ? (tilt || 20) : TIME_ROWS;
    const top = told.edges ? BARS + GAP : told.rowsName ? MONTHS : 2;
    const next = { left: gutter, top, width, height: Math.max(1, layer.height - RIM * 2 - top - foot) };
    if (next.width !== plot.width || next.left !== plot.left || next.height !== plot.height || quick) {
      plot = next;
      Object.assign(frame.style, { insetInlineStart: `${plot.left}px`, insetInlineEnd: "auto", width: `${plot.width}px`, top: `${plot.top}px`, bottom: "auto", height: `${plot.height}px` });
    }
    const per = strips > 1 ? weeks : columns;
    across.reach(me, [0, per], strips === 1 && columns > NEAR.columns ? Math.max(4, plot.width / 36) : per);
    up.reach(me, [0, rows], rows > NEAR.rows ? Math.max(4, plot.height / 24) : rows);
    if (!begunAt) {
      begunAt = true;
      // A year in the width of a phone would be dust. It begins with its last weeks, and goes along under a finger.
      if (told.year && strips === 1 && width / columns < 9) across.go(columns - width / 15, columns, true);
    }
    const apart = (of: Way, count: number, long: number) => {
      const px = APART * gaps.now[0];
      const gap = groups[of].cuts.length ? (px * count) / Math.max(1, long - px * groups[of].cuts.length) : 0;
      return { gap, by: count / (count + gap * groups[of].cuts.length) };
    };
    spread = { rows: apart("rows", rows, plot.height), columns: apart("columns", columns, plot.width) };
    fold = { strips, per, pitch: 0 };
    fold.pitch = strips > 1 ? rows * cell().tall + MONTHS : 0;
    x = linear(across.from, across.to, 0, plot.width);
    const { wide, tall } = cell();

    context.translate(crisp(RIM + plot.left, ratio), crisp(RIM + plot.top, ratio));
    context.save();
    context.beginPath();
    context.rect(0, 0, plot.width, plot.height);
    context.clip();
    drawCells(layer, told);
    context.restore();
    context.save();
    context.beginPath();
    context.rect(0, -plot.top, plot.width, plot.height + plot.top);
    context.rect(plot.width, 0, right, plot.height);
    context.clip();
    drawEdges(layer, told, null);
    if (told.year) drawMonths(layer, told.year);
    context.restore();

    // What's picked stays, and the rest goes back.
    const picked = told.picked;
    if (picked) {
      const kept = new Path2D();
      kept.rect(-1, -1, plot.width + 2, plot.height + 2);
      const [inX, inY] = [(at: number) => between(at, 0, plot.width), (at: number) => between(at, 0, plot.height)];
      for (const { left, top, right, bottom } of boxesOf(picked)) kept.rect(inX(left), inY(top), inX(right) - inX(left), inY(bottom) - inY(top));
      fade(layer, 0.76, () => context.fill(kept, "evenodd"));
    }

    const said: Label[] = [];
    const stride = strideFor(tall, 13);
    const past = (name: string) => fitted(font, name, gutter - 8);
    told.rows.forEach((name, row) => {
      const middle = topOf(row) + tall / 2;
      if (Math.round(places.rows[row]) % stride || middle < 2 || middle > plot.height - 2) return;
      // Of the days of the week every other is enough, where they're close.
      for (let strip = 0; strip < strips; strip += 1) said.push({ key: `r${row}${strip ? `/${strip}` : ""}`, text: past(name), x: plot.left - 8, y: plot.top + strip * fold.pitch + middle - 8, align: "end", kind: "tick" });
    });
    if (told.rowsName) said.push({ key: "rows", text: past(told.rowsName), x: plot.left - 8, y: plot.top - 19, align: "end", kind: "axis" });
    if (told.columnsName) said.push({ key: "columns", text: past(told.columnsName), x: plot.left - 8, y: plot.top + plot.height + 4, align: "end", kind: "axis" });
    if (told.year) {
      // From the first whole week of a month to the next one's, and on in the next strip where it's cut in two.
      const starts = told.year.months.map(({ day }) => told.year!.at(day)[1] + (told.year!.at(day)[0] ? 1 : 0));
      starts.forEach((from, index) => {
        const text = told.year!.month(index);
        const end = starts[index + 1] ?? columns;
        for (let at = from; at < end; at = (stripOf(at) + 1) * per) {
          const last = Math.min(end, (stripOf(at) + 1) * per);
          const [left, right] = [Math.max(0, leftOf(at)), Math.min(plot.width, leftOf(last - 1) + wide)];
          if (right - left >= widthOf(font, text) + 6) said.push({ key: `m${index}${at === from ? "" : "/"}`, text, x: plot.left + left + 2, y: plot.top + downOf(at) + rows * tall + 4, kind: "tick" });
        }
      });
    } else if (!names) {
      const { start, step } = told.columns as { start: number; step: number };
      const { labels, lines } = timeLabels(told.clock, linear(start + across.from * step, start + across.to * step, 0, plot.width), { over: narrow ? 2 : 14 });
      for (const label of labels) said.push({ ...label, x: label.x + plot.left, y: label.y + plot.top + plot.height - 2 });
      for (const { x: at, big } of lines) if (at >= 0 && at <= plot.width) hairline(layer, "down", at, plot.height, plot.height + (big ? 6 : 4), ink("line-strong"));
    } else if (tilt) {
      allLeaning(layer, names, wide);
    } else {
      const stride = strideFor(wide, longest + 8);
      names.forEach((name, column) => {
        const at = leftOf(column) + wide / 2;
        if (Math.round(places.columns[column]) % stride === 0 && at >= 0 && at <= plot.width && !(told.columnsName && at < widthOf(font, name) / 2 - 4)) said.push({ key: `c${column}`, text: name, x: plot.left + at, y: plot.top + plot.height + 4, align: "middle", kind: "tick" });
      });
    }
    standing = said;
    words.set(clearOf(standing, marked), quick || Boolean(way));
    // Where the groups are, for the buttons beside them.
    const settled = !way && !moving && across.isWhole && up.isWhole && groups.rows.cuts.length + groups.columns.cuts.length > 0;
    const bunch = (of: Way, count: number) => (groups[of].cuts.length ? [...groups[of].cuts, count] : []).map((end, index, all): Bunch => {
      const from = index ? all[index - 1] : 0;
      const [start, size] = of === "rows" ? [topOf, tall] : [leftOf, wide];
      return { from: Math.round(start(order[of][from])), to: Math.round(start(order[of][end - 1]) + size), count: end - from };
    });
    bunches.say(settled ? { ...plot, rows: bunch("rows", rows), columns: bunch("columns", columns) } : null);
    quick = false;
    stage.redraw(1);
    return moving;
  };

  let standing: readonly Label[] = [];
  let marked: readonly Label[] = [];
  const nameOf = (told: GridOf, column: number) => (isClocked(told.columns) ? briefly(told.clock, told.columns, column) : told.columns[column]);
  const valueAt = (row: number, column: number) => (values[row * columns + column] ?? Number.NaN) as number;
  // Sums of everything over and before each corner, in the order they stand in: then any box is four of them.
  let sheet: { key: string; sums: Float64Array; counts: Float64Array } | null = null;
  const sheetOf = () => {
    const key = `${edition}|${order.key}`;
    if (sheet?.key === key) return sheet;
    const long = columns + 1;
    const [sums, many] = [new Float64Array((rows + 1) * long), new Float64Array((rows + 1) * long)];
    for (let row = 0; row < rows; row += 1) {
      const from = order.rows[row] * columns;
      let [sum, count] = [0, 0];
      for (let column = 0; column < columns; column += 1) {
        const index = from + order.columns[column];
        const value = values[index] as number;
        if (value !== null && value === value) {
          const weight = counts ? counts[index] : 1;
          sum += value * weight;
          count += weight;
        }
        const into = (row + 1) * long + column + 1;
        sums[into] = sums[into - long] + sum;
        many[into] = many[into - long] + count;
      }
    }
    return (sheet = { key, sums, counts: many });
  };
  const comeTo = (inRows: readonly number[], inColumns: readonly number[]): [sum: number, count: number] => {
    if (inRows.length * inColumns.length > SHEET && !way) {
      const [down, along] = [runsOf(inRows.map((row) => places.rows[row])), runsOf(inColumns.map((column) => places.columns[column]))];
      if (down.length * along.length < 9) {
        const { sums, counts } = sheetOf();
        const long = columns + 1;
        const box = (all: Float64Array) => down.reduce((sum, [from, to]) => along.reduce((sum, [first, last]) => sum + all[to * long + last] - all[from * long + last] - all[to * long + first] + all[from * long + first], sum), 0);
        return [box(sums), box(counts)];
      }
    }
    let [sum, many] = [0, 0];
    for (const row of inRows)
      for (const column of inColumns) {
        const value = valueAt(row, column);
        if (value !== value) continue;
        const weight = counts ? counts[row * columns + column] : 1;
        sum += value * weight;
        many += weight;
      }
    return [sum, many];
  };
  /** Everything there is, out of what the rows come to. */
  const all = (): [sum: number, count: number] => edges.rows.reduce<[number, number]>(([sum, count], value, row) => (edges.inRows[row] ? [sum + value * edges.inRows[row], count + edges.inRows[row]] : [sum, count]), [0, 0]);
  /** Whether what's picked is one of the groups, and then what sets it apart: where its average is furthest from that of the others. */
  const groupOf = (told: GridOf, picked: Picked): GridFacts["group"] => {
    const of: Way | null = picked.rows && !picked.columns ? "rows" : picked.columns && !picked.rows ? "columns" : null;
    if (!of || !groups[of].cuts.length) return null;
    const mine = picked[of]!;
    const index = groups[of].of[mine[0]];
    if (mine.some((one) => groups[of].of[one] !== index) || mine.length !== groups[of].of.reduce((sum, one) => sum + Number(one === index), 0)) return null;
    const across = of === "rows" ? columns : rows;
    if (of === "rows" && isClocked(told.columns)) return { of, index, apart: [] };
    const apart = upTo(across).map((other) => {
      const sums = [0, 0, 0, 0];
      groups[of].of.forEach((one, each) => {
        const at = of === "rows" ? each * columns + other : other * columns + each;
        const value = (values[at] ?? Number.NaN) as number;
        if (value !== value) return;
        const [side, weight] = [one === index ? 0 : 2, counts ? counts[at] : 1];
        sums[side] += value * weight;
        sums[side + 1] += weight;
      });
      return { index: other, mine: sums[0] / sums[1], rest: sums[2] / sums[3] };
    });
    const far = ({ mine, rest }: { mine: number; rest: number }) => (mine === mine && rest === rest ? Math.abs(mine - rest) : -1);
    return { of, index, apart: apart.sort((one, other) => far(other) - far(one)).slice(0, 2).filter((each) => far(each) > 0) };
  };
  const factsOf = (told: GridOf, inRows: number[], inColumns: number[], kind: GridFacts["kind"]): GridFacts => {
    const [sum, many] = comeTo(inRows, inColumns);
    const only = counts && "from" in told.source && told.source.values === null;
    let rest = Number.NaN;
    if (kind === "box" && !only) {
      const [every, count] = all();
      if (count - many > 0) rest = (every - sum) / (count - many);
    }
    return { kind, rows: inRows, columns: inColumns, value: only ? many : sum / many, count: many, row: (counts && only ? edges.inRows : edges.rows)[inRows[0]], column: (counts && only ? edges.inColumns : edges.columns)[inColumns[0]], rest, group: null };
  };
  /** What's picked, worked out once for each time it's something else. */
  let lastPicked: { key: string; facts: GridFacts } | null = null;
  const pickedFacts = (told: GridOf): GridFacts | null => {
    const { picked } = told;
    if (!picked) return (lastPicked = null);
    const key = `${picked.rows}|${picked.columns}|${edition}|${order.key}|${Boolean(way)}|${told.rows.length}`;
    if (lastPicked?.key !== key) lastPicked = { key, facts: { ...factsOf(told, picked.rows ?? upTo(rows), picked.columns ?? upTo(columns), "box"), group: way ? null : groupOf(told, picked) } };
    return lastPicked.facts;
  };
  const bandsOf = (picked: Picked | null): Band[] | null => {
    const boxes = picked ? boxesOf(picked) : [];
    return boxes.length === 1 ? [[boxes[0].left, boxes[0].right], [boxes[0].top, boxes[0].bottom]] : null;
  };
  const stretchOf = (of: Way, index: number): [number, number] => {
    const edges = [0, ...groups[of].cuts, of === "rows" ? rows : columns];
    return [edges[index], edges[index + 1]];
  };

  const above = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    if (!plot.width || !rows || !columns) {
      chosen.say(null);
      return facts.say(null);
    }
    context.translate(crisp(RIM + plot.left, ratio), crisp(RIM + plot.top, ratio));
    const { wide, tall } = cell();
    const { picked } = told;
    const box = pickedFacts(told);
    chosen.say(box, box ? lastPicked!.key : "");
    const outline = ({ left, top, right, bottom }: ReturnType<typeof boxesOf>[number]) => context.strokeRect(crisp(left, ratio) - 0.5, crisp(top, ratio) - 0.5, right - left, bottom - top);
    const boxes = picked ? boxesOf(picked).map(({ left, top, right, bottom }) => ({ left: between(left, 0, plot.width), top: between(top, 0, plot.height), right: between(right, 0, plot.width), bottom: between(bottom, 0, plot.height) })) : [];
    const bands: Band[] | null = boxes.length === 1 ? [[boxes[0].left, boxes[0].right], [boxes[0].top, boxes[0].bottom]] : null;
    context.lineWidth = 1;
    context.strokeStyle = ink("ink-2");
    if (boxes.length < 9) boxes.forEach(outline);
    if (bands) {
      const [[left, right], [top, bottom]] = bands;
      const [broad, high] = [right - left, bottom - top];
      // In a narrow box they stand outside it, where they cover none of what it's about.
      const [aside, below] = [broad < GRIPS.inside ? 7 : 0, high < GRIPS.inside ? 7 : 0];
      if (picked!.columns && high >= GRIPS.along) for (const [edge, out] of [[left, -aside], [right, aside]]) grip(layer, edge + out, (top + bottom) / 2);
      if (picked!.rows && broad >= GRIPS.along) for (const [edge, out] of [[top, -below], [bottom, below]]) grip(layer, (left + right) / 2, edge + out, false);
    }
    if (lit && !way) {
      const [first, last] = stretchOf(lit.of, lit.index);
      const from = lit.of === "rows" ? topOf(order.rows[first]) : leftOf(order.columns[first]);
      const to = lit.of === "rows" ? topOf(order.rows[last - 1]) + tall : leftOf(order.columns[last - 1]) + wide;
      context.lineWidth = 2;
      context.strokeStyle = ink("ink");
      context.beginPath();
      if (lit.of === "rows") context.roundRect(-2, from - 2, plot.width + 3, to - from + 3, 4);
      else context.roundRect(from - 2, -2, to - from + 3, plot.height + 3, 4);
      context.stroke();
    }
    // While the keys draw a box, it's the box that's read, and not the cell it has got to.
    const spot = !doing && !(begun && keyed && picked) && reading && order.rows[reading.row] !== undefined ? { row: order.rows[reading.row], column: order.columns[reading.column] } : null;
    let next: GridFacts | null = null;
    const said: Label[] = [];
    if (spot && !way) {
      next = factsOf(told, [spot.row], [spot.column], "cell");
      const strip = downOf(spot.column);
      const [left, right] = [crisp(leftOf(spot.column), ratio), crisp(leftOf(spot.column) + wide, ratio)];
      const [top, bottom] = [crisp(strip + topOf(spot.row), ratio), crisp(strip + topOf(spot.row) + tall, ratio)];
      const foot = fold.strips > 1 ? strip + rows * tall : plot.height;
      const line = ink("ink");
      context.globalAlpha = 0.38;
      for (const at of [left - 0.5, right + (wide >= 5 ? -0.5 : 0.5)]) {
        hairline(layer, "down", at, strip - (strip ? 0 : GAP - 1), top - 2, line);
        hairline(layer, "down", at, bottom + 2, foot, line);
      }
      for (const at of [top - 0.5, bottom + (tall >= 5 ? -0.5 : 0.5)]) {
        hairline(layer, "across", at, 0, left - 2, line);
        hairline(layer, "across", at, right + 2, plot.width + GAP - 1, line);
      }
      context.globalAlpha = 1;
      // The cell itself, large enough to be seen however small it is.
      const [across, high] = [Math.max(7, right - left), Math.max(7, bottom - top)];
      const box = [(left + right - across) / 2, (top + bottom - high) / 2, across, high] as const;
      for (const [color, thick] of [[ink("surface"), 4], [line, 2]] as const) {
        context.strokeStyle = color;
        context.lineWidth = thick;
        context.beginPath();
        context.roundRect(...box, 2.5);
        context.stroke();
      }
      drawEdges(layer, told, { rows: [spot.row], columns: [spot.column] });
      if (!told.year) {
        said.push({ key: "row", text: fitted(`500 11px ${ink.family}`, told.rows[spot.row], plot.left - 8), x: plot.left - 4, y: plot.top + (top + bottom) / 2 - 8, align: "end", kind: "mark" });
        const text = nameOf(told, spot.column);
        const half = widthOf(`500 11px ${ink.family}`, text) / 2 + 4;
        if (tilt) leaning(layer, text, (left + right) / 2, true);
        else said.push({ key: "column", text, x: between(plot.left + (left + right) / 2, half, layer.width - RIM * 2 - half), y: plot.top + plot.height + 4, align: "middle", kind: "mark" });
      }
    } else if (box && (doing || keyed)) next = box;
    if (said.length || marked.length) {
      marked = said;
      marks.set(marked, true);
      words.set(clearOf(standing, marked), true);
    }
    facts.say(next, next ? `${next.kind}|${next.rows}|${next.columns}|${next.value}|${next.count}` : "");
    legendStage?.redraw(1);
    if (!next) return card.hide();
    const finger = hand?.touch ? hand : null;
    if (next.kind === "cell") card.place({ from: leftOf(spot!.column) + wide / 2, width: plot.width, height: plot.height + 20, top: roofOver(plot.height), y: downOf(spot!.column) + topOf(spot!.row) + tall / 2, finger });
    // Over the bars along the top while a finger draws, where it hides nothing of what's being drawn.
    else if (finger) card.place({ from: finger.x, width: plot.width, height: plot.height + 20, top: -plot.top, finger });
    else if (bands) card.place({ from: bands[0][0], to: bands[0][1], width: plot.width, height: plot.height, y: bands[1][0] - 8 });
  };

  const stage = createStage(picture, [base, above], { sharp: 2, onSize: () => void (quick = true) });

  // The scale: how many there are of each colour, and the part of it that's looked at.
  let legendStage: ReturnType<typeof createStage> | null = null;
  const legendWords = legend && createLabels(legend.appendChild(Object.assign(document.createElement("div"), { className: "pointer-events-none absolute inset-0" })));
  const grips = legend ? [...legend.querySelectorAll<HTMLElement>("[data-grip]")] : [];
  const HILL = 20;
  const STRIP = 8;
  const legendEnds: (() => void)[] = [];
  if (legend) {
    let hill = { edition: -1, sums: new Float64Array(0) };
    const pane = legend.querySelector<HTMLElement>("[data-pane]")!;
    const draw = (layer: Layer) => {
      const { context, ratio, width: all } = layer;
      const told = latest();
      if (!steps.length) return;
      const width = all - RIM * 2;
      const { styles } = colours(layer, told.middle !== null);
      legend.toggleAttribute("data-flat", flat);
      if (flat) {
        context.translate(RIM, RIM);
        context.fillStyle = styles[1 + STEPS / 2];
        context.fillRect(0, HILL + 3, 16, STRIP);
        return legendWords!.set([{ key: "from", text: told.say(low), x: 0, y: HILL + STRIP + 6, kind: "tick" }], true);
      }
      const bins = Math.max(8, Math.min(42, Math.floor(width / 5)));
      if (hill.edition !== edition || hill.sums.length !== bins) {
        hill = { edition, sums: new Float64Array(bins) };
        for (let index = 0; index < steps.length; index += 1) if (steps[index]) hill.sums[Math.min(bins - 1, Math.floor(((steps[index] - 1) / (STEPS + 1)) * bins))] += counts && values !== counts ? counts[index] : 1;
      }
      const { sums } = hill;
      const top = sums.reduce((most, sum) => Math.max(most, sum), 1);
      context.translate(RIM, RIM);
      for (let bin = 0; bin < bins; bin += 1) {
        const [left, right] = [crisp((bin / bins) * width, ratio), crisp(((bin + 1) / bins) * width, ratio)];
        context.fillStyle = styles[1 + Math.round(((bin + 0.5) / bins) * STEPS)];
        context.fillRect(left, HILL + 3, right - left, STRIP);
        // By the root of how many: what's rare is seen beside what isn't.
        if (sums[bin]) context.fillRect(left, crisp(HILL - Math.max(1, Math.sqrt(sums[bin] / top) * HILL), ratio), right - left - 1, Math.max(1, Math.sqrt(sums[bin] / top) * HILL));
      }
      const [from, to] = part ?? [0, 1];
      const said: Label[] = [
        { key: "from", text: told.sayEnd(low + (high - low) * from, from === 0 && beyond[0] ? "under" : null), x: from * width, y: HILL + STRIP + 6, align: from > 0.8 ? "end" : "start", kind: "tick" },
        { key: "to", text: told.sayEnd(low + (high - low) * to, to === 1 && beyond[1] ? "over" : null), x: to * width, y: HILL + STRIP + 6, align: to < 0.2 ? "start" : "end", kind: "tick" },
      ];
      if (told.middle !== null && !part) said.push({ key: "middle", text: told.say(told.middle), x: width / 2, y: HILL + STRIP + 6, align: "middle", kind: "tick" });
      // Two that would touch are one: "613 to 858 kW", under the middle of what they're about.
      const font = `400 11px ${layer.ink.family}`;
      const wides = said.slice(0, 2).map(({ text }) => widthOf(font, text));
      const reach = (at: number, wide: number, align: Label["align"]) => (align === "end" ? [at - wide, at] : [at, at + wide]);
      if (reach(said[1].x, wides[1], said[1].align)[0] - reach(said[0].x, wides[0], said[0].align)[1] < 8) {
        const text = told.sayPart(low + (high - low) * from, low + (high - low) * to);
        const half = widthOf(font, text) / 2;
        said.splice(0, 2, { key: "from", text, x: between(((from + to) / 2) * width, half, Math.max(half, width - half)), y: HILL + STRIP + 6, align: "middle", kind: "tick" });
      }
      legendWords!.set(said, true);
      grips.forEach((grip, index) => {
        const share = index ? to : from;
        grip.style.transform = `translateX(${(share * width).toFixed(1)}px)`;
        grip.setAttribute("aria-valuenow", String(Math.round(share * 100)));
        grip.setAttribute("aria-valuetext", told.say(low + (high - low) * share));
      });
      legend.toggleAttribute("data-part", part !== null);
    };
    const mark = (layer: Layer) => {
      const read = facts.facts;
      if (!read || read.value !== read.value || flat) return;
      const { ink } = layer;
      const at = between((read.value - low) / (high - low || 1), 0, 1) * (layer.width - RIM * 2);
      layer.context.translate(RIM, RIM);
      hairline(layer, "down", at, 0, HILL + STRIP + 5, ink("surface"), 4);
      hairline(layer, "down", at, 0, HILL + STRIP + 5, ink("ink"), 2);
    };
    legendStage = createStage(pane, [draw, mark]);
    const width = () => legend.clientWidth;
    const look = (from: number, to: number) => {
      const next: [number, number] = [between(Math.min(from, to), 0, 1), between(Math.max(from, to), 0, 1)];
      part = next[1] - next[0] < 0.012 || (next[0] <= 0.001 && next[1] >= 0.999) ? null : next;
      stage.redraw();
      legendStage!.redraw();
    };
    let held: Hold | null = null;
    const fell = lastDown(legend);
    legendEnds.push(fell.stop, attachHands(legend, {
      drag: (event, rested) => (rested || fell.sideways(event) ? "stretch" : "read"),
      onRead: (spot) => void (legend.style.cursor = spot && !spot.touch ? cursorOf(waysAt([spot.x], part && [[part[0] * width(), part[1] * width()]], 7), "") : ""),
      onStretch(start, now, done) {
        held ??= takeHold([start.x], part && [[part[0] * width(), part[1] * width()]], [[0, width()]], start.touch ? 18 : 7);
        const [[from, to]] = held.to(now.x);
        look(from / width(), to / width());
        if (done) held = null;
      },
      onTap: (spot) => part && (spot.x < part[0] * width() || spot.x > part[1] * width()) && look(0, 1),
      onBack: () => look(0, 1),
    }));
    const keys = new AbortController();
    grips.forEach((grip, index) => grip.addEventListener("keydown", (event) => {
      const by = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 }[event.key];
      if (event.key === "Escape" && part) look(0, 1);
      else if (by) {
        const [from, to] = part ?? [0, 1];
        if (index) look(from, between(to + by, from + 0.02, 1));
        else look(between(from + by, 0, to - 0.02), to);
      } else return;
      event.preventDefault();
      event.stopPropagation();
    }, keys));
    legendEnds.push(() => keys.abort(), onSize([legend], () => () => legendStage?.redraw()));
  }

  const reachOf = (touch: boolean) => (touch ? 20 : 6);
  const spotOf = (at: { x: number; y: number }) => {
    const [along, down] = [between(at.x, 0, plot.width - 0.01), between(at.y, 0, plot.height - 0.01)];
    if (fold.strips === 1) return { row: between(Math.floor(rowAt(down)), 0, rows - 1), column: between(Math.floor(columnAt(along)), 0, columns - 1) };
    const strip = Math.min(fold.strips - 1, Math.floor(down / fold.pitch));
    return { row: between(Math.floor((down - strip * fold.pitch) / cell().tall), 0, rows - 1), column: between(strip * fold.per + Math.floor(x.back(along)), 0, columns - 1) };
  };
  /** All of them is none. */
  const pick = (inRows: number[] | null, inColumns: number[] | null) => {
    const [ofRows, ofColumns] = [inRows && inRows.length < rows ? inRows : null, inColumns && inColumns.length < columns ? inColumns : null];
    latest().onPick(ofRows || ofColumns ? { rows: ofRows, columns: ofColumns } : null);
  };
  const same = (one: Picked | null, inRows: number[] | null, inColumns: number[] | null) => Boolean(one) && String(one!.rows) === String(inRows) && String(one!.columns) === String(inColumns);

  const detach = attachHands(root, {
    x: across,
    y: up,
    plot: () => plot,
    drag(event, rested) {
      const bands = bandsOf(latest().picked);
      const touch = event.pointerType === "touch";
      const near = waysAt([down.x - plot.left, down.y - plot.top], bands, reachOf(touch))[0] !== "new";
      if (near || event.shiftKey) return "stretch";
      const whole = across.isWhole && up.isWhole;
      // From the names along an edge whole rows or columns are taken.
      if (down.x < plot.left || down.y > plot.top + plot.height || down.y < plot.top) return rested || down.sideways(event) ? "stretch" : "read";
      // Where charts filter each other a finger draws at once, and reads when it was held still first.
      return whole ? (touch && (!source() || rested || !down.sideways(event)) ? "read" : "stretch") : "move";
    },
    onRead(spot) {
      keyed = false;
      begun = null;
      hand = spot;
      const outside = !spot || (!spot.touch && (spot.x < -plot.left || spot.x > plot.width + GAP + BARS || spot.y > plot.height + 2 || spot.y < -plot.top));
      reading = outside || !rows ? null : spotOf(spot);
      if (spot && !spot.touch) root.style.cursor = cursorOf(waysAt([spot.x, spot.y], bandsOf(latest().picked), reachOf(false)), "");
      stage.redraw(1);
    },
    onStretch(start, now, done) {
      const told = latest();
      if (!hold) {
        hold = takeHold([start.x, start.y], bandsOf(told.picked), [[0, plot.width], [0, plot.height]], reachOf(start.touch));
        // Begun in a margin it's all of the other way.
        if (hold.ways[0] === "new") hold = { ...hold, ways: [start.x < 0 || start.x > plot.width ? "both" : "new", start.y > plot.height || start.y < 0 ? "both" : "new"] };
      }
      doing = !done;
      hand = now;
      const things = source();
      if (things) things.from.held = !done;
      const fresh = hold.ways.includes("new");
      const [[left, right], [top, bottom]] = fresh ? [[Math.min(start.x, now.x), Math.max(start.x, now.x)], [Math.min(start.y, now.y), Math.max(start.y, now.y)]] : hold.to(now.x, now.y);
      // From strip to strip it goes on where it left off, as weeks do.
      const folded = fold.strips > 1;
      const [one, other] = folded && fresh ? [spotOf(start), spotOf(now)] : [spotOf({ x: left, y: top }), spotOf({ x: right - 0.5, y: bottom - 0.5 })];
      const [first, last] = [{ row: Math.min(one.row, other.row), column: Math.min(one.column, other.column) }, { row: Math.max(one.row, other.row), column: Math.max(one.column, other.column) }];
      // An edge that's pulled goes to the nearest line between two, and what's drawn anew takes in all it touches.
      const near = (from: number, to: number, size: number) => {
        const one = between(Math.round(from), 0, size - 1);
        return [one, between(Math.round(to), one + 1, size) - 1];
      };
      const [r0, r1] = fresh || folded ? [first.row, last.row] : near(rowAt(top), rowAt(bottom), rows);
      const [c0, c1] = fresh || folded ? [first.column, last.column] : near(columnAt(left), columnAt(right), columns);
      const inRows = fresh && hold.ways[1] === "both" ? null : order.rows.slice(r0, r1 + 1);
      const inColumns = fresh && hold.ways[0] === "both" ? null : order.columns.slice(c0, c1 + 1);
      if (!same(told.picked, inRows, inColumns)) pick(inRows, inColumns);
      if (done) {
        hold = null;
        reading = null;
      }
      stage.redraw();
    },
    onTap(spot) {
      const told = latest();
      const { row, column } = spotOf(spot);
      const inside = spot.x >= 0 && spot.x <= plot.width && spot.y >= 0 && spot.y <= plot.height;
      const inRows = spot.x >= 0 && spot.x <= plot.width && !inside ? null : [order.rows[row]];
      const inColumns = inside || inRows === null ? [order.columns[column]] : null;
      // A finger that only reads doesn't pick. In a margin it does, since there's nothing else to do there.
      if (inside && !source()) return told.picked ? told.onPick(null) : undefined;
      if (same(told.picked, inRows, inColumns)) told.onPick(null);
      else pick(inRows, inColumns);
    },
    onBack() {
      if (latest().picked) latest().onPick(null);
      across.home();
      up.home();
    },
    onPass: () => (columns > NEAR.columns || rows > NEAR.rows) && latest().onPass(),
  });

  let heard: Crossfilter | null = null;
  let unhear: (() => void) | undefined;
  const listen = () => {
    const now = source()?.from ?? null;
    if (now === heard) return;
    unhear?.();
    heard = now;
    unhear = now?.subscribe(() => stage.redraw());
  };
  listen();
  const stops = [across.subscribe(() => stage.redraw()), up.subscribe(() => stage.redraw())];

  return {
    get facts() { return facts.facts; },
    subscribe: facts.subscribe,
    get keyed() { return keyed; },
    leave() {
      if (!keyed) return;
      keyed = false;
      reading = null;
      stage.redraw(1);
    },
    chosen,
    groups: bunches,
    take(of, index) {
      const mine = order[of].slice(...stretchOf(of, index));
      const told = latest();
      const [inRows, inColumns] = of === "rows" ? [mine, null] : [null, mine];
      if (same(told.picked, inRows, inColumns)) told.onPick(null);
      else pick(inRows, inColumns);
    },
    light(next) {
      lit = next;
      stage.redraw(1);
    },
    figures: () => ({ values, counts, rows: order.rows, columns: order.columns }),
    redraw(anew = false) {
      if (anew) {
        quick = true;
        known = null;
        order = { ...order, key: "" };
        part = null;
      }
      listen();
      stage.redraw();
    },
    key(event) {
      const told = latest();
      if (event.altKey || !rows || !columns) return false;
      if (viewKeys(event, across, reading ? reading.column + 0.5 : undefined)) {
        viewKeys(event, up, reading ? rows - reading.row - 0.5 : undefined);
        return true;
      }
      if (event.ctrlKey || event.metaKey) return false;
      if (event.key === "Escape") {
        if (told.picked) told.onPick(null);
        else if (reading) reading = null;
        else return false;
        begun = null;
        event.preventDefault();
        event.stopPropagation();
        stage.redraw();
        return true;
      }
      if (event.key === "Enter" && reading) {
        event.preventDefault();
        const [inRows, inColumns] = [[order.rows[reading.row]], [order.columns[reading.column]]];
        if (same(told.picked, inRows, inColumns)) told.onPick(null);
        else pick(inRows, inColumns);
        return true;
      }
      // From group to group where there are any: of the rows, or with Shift of the columns, or whichever has them.
      const turn = { PageUp: -1, PageDown: 1 }[event.key];
      const of: Way | null = groups.rows.cuts.length && !(event.shiftKey && groups.columns.cuts.length) ? "rows" : groups.columns.cuts.length ? "columns" : null;
      if (turn && of && !way) {
        event.preventDefault();
        const now = pickedFacts(told)?.group;
        const last = groups[of].cuts.length;
        const next = now?.of === of ? now.index + turn : reading ? groups[of].of[order[of][of === "rows" ? reading.row : reading.column]] : turn > 0 ? 0 : last;
        [reading, begun, hand, keyed] = [null, null, null, true];
        const [from, to] = stretchOf(of, between(next, 0, last));
        const mine = order[of].slice(from, to);
        pick(of === "rows" ? mine : null, of === "columns" ? mine : null);
        stage.redraw(1);
        return true;
      }
      const page = Math.max(1, Math.round((across.to - across.from) / 10));
      const by = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], PageUp: [0, page], PageDown: [0, -page], Home: [0, -columns], End: [0, columns] } as Record<string, [number, number]>)[event.key];
      if (!by) return false;
      event.preventDefault();
      const from = reading ?? spotOf({ x: plot.width / 2, y: plot.height / 2 });
      const to = reading || Math.abs(by[1]) > 1 ? { row: between(from.row + by[0], 0, rows - 1), column: between(from.column + by[1], 0, columns - 1) } : from;
      if (event.shiftKey) {
        begun ??= from;
        pick(order.rows.slice(Math.min(begun.row, to.row), Math.max(begun.row, to.row) + 1), order.columns.slice(Math.min(begun.column, to.column), Math.max(begun.column, to.column) + 1));
      } else begun = null;
      reading = to;
      hand = null;
      keyed = true;
      // What's read by the keys is always in view.
      const wide = across.to - across.from;
      if (to.column < across.from || to.column + 1 > across.to) across.go(to.column + 0.5 - wide / 2, to.column + 0.5 + wide / 2, true);
      const high = up.to - up.from;
      if (rows - to.row > up.to || rows - to.row - 1 < up.from) up.go(rows - to.row - 0.5 - high / 2, rows - to.row - 0.5 + high / 2, true);
      stage.redraw(1);
      return true;
    },
    stop() {
      detach();
      down.stop();
      unhear?.();
      stops.forEach((stop) => stop());
      legendEnds.forEach((stop) => stop());
      legendStage?.stop();
      legendWords?.clear();
      tally?.tally.stop();
      across.reach(me);
      up.reach(me);
      stage.stop();
      card.stop();
      marks.clear();
      front.remove();
      words.clear();
    },
  };
}
