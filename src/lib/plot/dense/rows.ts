import { still } from "../../flip.js";
import { between } from "../../steps.js";
import { TIME_ROWS, timeLabels, valueLabels } from "../axis.js";
import { createCard } from "../card.js";
import { columns as makeColumns, type Columns } from "../columns.js";
import { hairline, words as write } from "../draw.js";
import { askMove, askWrite } from "../frame.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import type { ChartLink } from "../hooks.js";
import { createLabels, type Label } from "../labels.js";
import type { Summary } from "../pyramid.js";
import { linear, type Scale } from "../scale.js";
import { createStage, type Layer, type Stage } from "../stage.js";
import type { Clock } from "../time.js";
import { createTrace, type Trace } from "../trace.js";
import { widthOf } from "../widths.js";

import { cursorOf, fade, grip, takeHold, waysAt, type Band, type Hold } from "./brush.js";
import type { Crossfilter, Tally } from "./cross.js";
import { bandFor, BANDS, middle, oddness, some } from "./folds.js";
import { copyCard, onCard, openCard, type Card } from "./gpu.js";
import { levelFor, levelsOf, NONE, type Levels } from "./levels.js";
import { clearOf, createGlide, lastDown, NARROW, RIM, teller, type Parts, type Works } from "./stand.js";

/*
 * The works of a horizon chart. The figures are on the graphics card, and it's
 * the card that folds them: two hundred rows move as easily as one. The rows go
 * down the page for as long as it takes, on canvases that are drawn as they come
 * into view.
 */

export type RowOrder = "given" | "name" | "odd" | "size";
export type RowFigure = "average" | "latest" | "highest";
export type RowsOf = {
  source: { columns: Columns } | { from: Crossfilter; times: string; series: string; values: string; step: number };
  names: readonly string[];
  order: RowOrder;
  base: number | "usual";
  band: number | null;
  /** How high a row is, and one that's open. */
  row: number;
  opened: number;
  /** Whether the height of all of it is settled from outside. The rows then share what there is. */
  fixed: boolean;
  /** What stands at the end of each row while nobody reads, and what that's called. */
  figure: RowFigure;
  heading: string;
  /** What they are over a stretch that's drawn to be read. */
  averaged: string;
  open: readonly string[];
  /** Those that stand out, by their places. null is all of them. */
  picked: readonly number[] | null;
  stretch: { from: number; to: number } | null;
  compare: (one: string, other: string) => number;
  clock: Clock;
  say: (value: number) => string;
  sayTick: (value: number, decimals: number) => string;
  onOpen: (index: number) => void;
  /** Sets a stretch of time for others, when there are others. */
  onStretch: ((stretch: { from: number; to: number } | null) => void) | null;
  onPass: () => void;
};
/** `count` is how many things a figure is the average of, when it's of things. */
export type RowFacts = { index: number; kind: "at"; at: number; step: number; value: number; odd: number | null; count: number | null } | { index: number; kind: "stretch"; from: number; to: number; low: number; high: number; average: number };
export type RowsWorks = Works<RowFacts> & { readonly keyed: boolean; leave: () => void; readonly columns: Columns | null; order: () => readonly number[]; /** What a fold holds, and to which sides there are any. */ readonly scale: RowScale | null; scaled: (listener: () => void) => () => void };
/** `over` and `under`: whether something goes past the last fold there. */
export type RowScale = { base: number | null; band: number; up: boolean; down: boolean; over: boolean; under: boolean };

/** How far down a canvas goes before the next one begins. */
const TILE = 600;
const VALUES = 58;
/** With more rows than this the times are said over them as well. */
const MANY = 14;
/** Room over the rows for what their figures are, and for the times. */
export const headOf = (rows: number) => (rows > MANY ? TIME_ROWS : 18);
/** Where there's no room beside the rows, each has a line of its own over it for its name and its figure: never on its marks. */
const LINE = 14;
export const narrowRow = (rows: number) => (rows > MANY ? 28 : 30);
/** The least that's left of a row, when there's only so much for all of them. */
const LEAST = 10;
/** So many things make an average that's drawn in full. One of two journeys is there, and faint. */
const SURE = 10;
export const LONG = 0.7;
const WIDE = 4096;
const soft = (share: number) => (share < 0.5 ? 4 * share ** 3 : 1 - (-2 * share + 2) ** 3 / 2);

const VERTEX = `
layout(location=0) in vec4 row;
layout(location=1) in vec4 kind;
uniform vec2 size;
out vec2 at;
flat out vec4 its;
flat out vec4 like;
void main(){
  vec2 corner=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  at=vec2(corner.x*size.x,1.-corner.y);
  its=row;like=kind;
  float y=row.x+corner.y*row.y;
  gl_Position=vec4(corner.x*2.-1.,1.-2.*y/size.y,0.,1.);
}`;
const FRAGMENT = `
in vec2 at;
flat in vec4 its;
flat in vec4 like;
uniform sampler2D data;
uniform int wide;
uniform int lines;
uniform vec2 along;
uniform vec3 up[${BANDS}];
uniform vec3 down[${BANDS}];
uniform vec3 cap;
uniform vec3 how;
out vec4 color;
vec3 one(int i){
  if(i<0||i>=wide)return vec3(${NONE}.);
  return texelFetch(data,ivec2(i%${WIDE},int(its.w)*lines+i/${WIDE}),0).rgb;
}
void main(){
  float place=along.x+at.x*along.y;
  vec3 v;
  if(abs(along.y)>.6)v=one(int(floor(place)));
  else{
    float middle=place-.5;int i=int(floor(middle));float f=middle-floor(middle);
    vec3 a=one(i),b=one(i+1);
    v=a.r<-900.?(f>.5?b:a):b.r<-900.?(f<.5?a:b):mix(a,b,f);
  }
  if(v.r<-900.)discard;
  // Without a colour for what's under, that's nothing. In the other's it would say the opposite.
  v.rg=max(v.rg,vec2(how.x));
  float open=its.z;
  float units=mix(1.,like.x+like.y,open);
  float dot=units/its.y;
  float p=at.y*units-like.y*open;
  vec3 mixed=vec3(0.);float whole=0.;float solid=0.;
  for(int side=0;side<2;side++){
    float far=side==0?v.r:v.g;
    float turn=far<0.?1.-2.*open:1.;
    if(abs(turn)<.03)continue;
    float q=p/turn;float soft=dot/abs(turn);
    float size=abs(far);
    // What goes furthest is faint, and only past what's usual there.
    if(side==1)solid=whole;
    for(int band=0;band<${BANDS};band++){
      float part=clamp(size-float(band),0.,1.);
      // In one that's open nothing is cut off: the last goes on for as far as there is.
      if(band==${BANDS - 1})part+=max(size-${BANDS}.,0.)*open;
      if(part<=0.)break;
      float foot=float(band)*open;
      float cover=clamp((foot+part-q)/soft+.5,0.,1.)*clamp((q-foot)/soft+1.,0.,1.);
      if(side==1)cover*=.42*(1.-solid);
      vec3 paint=far<0.?down[band]:up[band];
      // Colours already weighed by how much of the dot they cover, or an edge would come out dark.
      mixed=paint*cover+mixed*(1.-cover);whole=cover+whole*(1.-cover);
    }
  }
  // Folded, what's past the last band has a line along the top.
  if(abs(v.g)>${BANDS}.001){
    float over=clamp(how.y-(1.-at.y)*its.y+.5,0.,1.)*(1.-open);
    mixed=mix(mixed,cap,over);whole=mix(whole,1.,over);
  }
  color=vec4(mixed,whole)*like.z*(how.z>0.?clamp(.2+.8*v.b/how.z,0.,1.):1.);
}`;

export function createRows(parts: Parts, latest: () => RowsOf, link: ChartLink): RowsWorks {
  const { root, picture, frame } = parts;
  const { view, reading, edges } = link;
  const me = {};
  const facts = teller<RowFacts>();
  const words = createLabels(parts.words);
  const front = parts.words.appendChild(Object.assign(document.createElement("div"), { className: "absolute inset-0 z-1" }));
  const marks = createLabels(front);
  const card = createCard(parts.card);
  const down = lastDown(root);
  // The line through all of them is an element: it goes down pages of rows without a canvas being drawn.
  const line = front.appendChild(Object.assign(document.createElement("div"), { className: "bisel-horizon-line" }));

  let quick = true;
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let turned = false;
  let x: Scale = linear(0, 1, 0, 1);

  let columns: Columns | null = null;
  let bases: number[] = [];
  let band = 1;
  let folded: Levels | null = null;
  let edition = -1;
  let signs = { up: true, down: false };
  let scale: RowScale | null = null;
  const scaled = new Set<() => void>();
  let traces = new Map<number, Trace>();
  let odds: number[] | null = null;

  const summary: Summary = { low: 0, high: 0, sum: 0, count: 0 };
  // Where each row is, and how far it's open.
  const opens = createGlide(0.085);
  let order: number[] = [];
  let ranks = new Float64Array(0);
  let way: { from: Float64Array; to: Float64Array; gone: number } | null = null;
  let orderKey = "";
  /** The part that the order goes by, and the one it will go by. */
  let [seen, waiting] = ["", ""];
  let rest: ReturnType<typeof setTimeout> | undefined;
  let spots: { top: number; high: number; open: number }[] = [];
  let narrow = false;
  /** The line of words over a row, and how high one is that's shut. */
  let [said, shut] = [0, 0];

  let hand: Spot | null = null;
  let focus: number | null = null;
  let hold: Hold | null = null;
  let doing = false;
  let begun: number | null = null;
  /** The stretch that's marked in the rows, when it was drawn to be read. */
  let stretched = "";

  const source = () => {
    const { source } = latest();
    return "from" in source ? source : null;
  };
  let tally: { of: object; key: string; tally: Tally; start: number; count: number; edition: number; columns: Columns } | null = null;
  let whole: Columns | null = null;
  /** What the things come to by the step and the kind, as columns. The first time without any filter: what's usual is measured on that. */
  const counted = (from: NonNullable<ReturnType<typeof source>>, kinds: number): Columns => {
    const key = `${from.times}|${from.series}|${from.values}|${from.step}`;
    if (tally?.of !== from.from || tally.key !== key) {
      tally?.tally.stop();
      const times = from.from.column(from.times);
      const lines = from.from.column(from.series).values;
      const start = Math.floor(times.low / from.step) * from.step;
      const count = Math.floor((times.high - start) / from.step) + 1;
      const places = Uint16Array.from({ length: from.from.count }, (_, index) => {
        const place = lines[index] * count + Math.floor((times.values[index] - start) / from.step);
        return place >= 0 && place < count * kinds ? place : count * kinds;
      });
      const made = from.from.tally({ places, size: count * kinds, ignoring: [from.times, from.series], sum: from.values });
      whole = averages(made.whole, kinds, start, count);
      tally = { of: from.from, key, start, count, tally: made, edition: made.edition, columns: averages({ counts: made.counts, sums: made.sums }, kinds, start, count) };
    }
    const { edition, counts, sums } = tally.tally;
    if (edition !== tally.edition) Object.assign(tally, { edition, columns: averages({ counts, sums }, kinds, tally.start, tally.count) });
    return tally.columns;
  };
  const averages = ({ counts, sums }: { counts: Int32Array; sums: Float64Array }, kinds: number, start: number, count: number) =>
    makeColumns({ start, step: source()!.step }, Array.from({ length: kinds }, (_, kind) => Float64Array.from({ length: count }, (_, at) => (counts[kind * count + at] ? sums[kind * count + at] / counts[kind * count + at] : Number.NaN))));

  /** How many steps begin before a moment. */
  const stepsBefore = (at: number) => {
    const last = columns!.before(at);
    return last < 0 ? 0 : columns!.time(last) < at ? last + 1 : last;
  };
  /** What a row comes to over some of its steps. Of things it's their own average, and not that of the averages: a day with three of them would count as much as one with three hundred. */
  const comeTo = (index: number, from: number, to: number): { low: number; high: number; average: number; count: number | null } => {
    const { low, high, sum, count } = columns!.pyramid(index).read(from, to, summary);
    if (!source() || !tally) return { low, high, average: sum / count, count: null };
    const { counts, sums } = tally.tally;
    let [all, many] = [0, 0];
    for (let at = index * tally.count + Math.max(0, from); at < index * tally.count + Math.min(to, tally.count); at += 1) {
      all += sums[at];
      many += counts[at];
    }
    return { low, high, average: all / many, count: many };
  };
  const countAt = (index: number, at: number) => (source() && tally ? tally.tally.counts[index * tally.count + at] : null);

  // On the card: one picture for each level, made when it's first drawn.
  let textures: { life: number; made: (WebGLTexture | null)[]; rows: WebGLBuffer; array: WebGLVertexArrayObject } | null = null;
  const forget = (gone: Card | null) => {
    if (textures && gone && gone.life === textures.life) {
      textures.made.forEach((each) => gone.gl.deleteTexture(each));
      gone.gl.deleteBuffer(textures.rows);
      gone.gl.deleteVertexArray(textures.array);
    }
    textures = null;
  };
  const settle = (gpu: Card) => {
    if (textures?.life === gpu.life) return textures;
    const { gl } = gpu;
    const [rows, array] = [gl.createBuffer(), gl.createVertexArray()];
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, rows);
    for (const at of [0, 1]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, at * 16);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
    return (textures = { life: gpu.life, made: [], rows, array });
  };
  const textureOf = (gpu: Card, depth: number) => {
    const { gl } = gpu;
    const held = settle(gpu);
    const known = held.made[depth];
    if (known) return known;
    const { wide, averages, peaks, weights } = folded!.levels[depth];
    const lines = Math.ceil(wide / WIDE);
    const across = Math.min(WIDE, wide);
    const parts = weights ? 3 : 2;
    const dots = new Float32Array(across * lines * folded!.rows * parts).fill(NONE);
    for (let row = 0; row < folded!.rows; row += 1)
      for (let at = 0; at < wide; at += 1) {
        const into = ((row * lines + Math.floor(at / WIDE)) * across + (at % WIDE)) * parts;
        dots[into] = averages[row * wide + at];
        dots[into + 1] = peaks[row * wide + at];
        if (weights) dots[into + 2] = weights[row * wide + at];
      }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, weights ? gl.RGB32F : gl.RG32F, across, lines * folded!.rows, 0, weights ? gl.RGB : gl.RG, gl.FLOAT, dots);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
    return (held.made[depth] = texture);
  };

  /** How many bands up and down a row that's open has room for: as far as it goes, its furthest moment included. When the figures change under it, it gets there softly. */
  const extents = new Map<number, { now: [number, number]; goal: [number, number] }>();
  const furthest = (index: number): [number, number] => {
    const { low, high, count } = columns!.pyramid(index).read(0, columns!.length, summary);
    if (!count) return [1, 0];
    const [up, under] = [(high - bases[index]) / band, (bases[index] - low) / band];
    return [Math.max(0.4, up * 1.06), under > 0.02 ? Math.max(signs.down ? 0.4 : 0, under * 1.06) : 0];
  };
  const extentOf = (index: number): [number, number] => {
    let known = extents.get(index);
    if (!known) {
      const goal = furthest(index);
      extents.set(index, (known = { now: [...goal], goal }));
    }
    return known.now;
  };
  /** A frame of the way to where they should be. */
  const widen = (elapsed: number) => {
    let moving = false;
    for (const { now, goal } of extents.values())
      for (const side of [0, 1] as const) {
        const left = goal[side] - now[side];
        if (Math.abs(left) < 0.004 * goal[side]) now[side] = goal[side];
        else {
          now[side] += left * (1 - Math.exp(-elapsed / 0.09));
          moving = true;
        }
      }
    return moving;
  };

  /** Brings the figures up to date, and what's worked out of them once. */
  const gather = (told: RowsOf) => {
    if ("from" in told.source) {
      const next = counted(told.source, told.names.length);
      if (next === columns) return;
      columns = next;
    } else {
      if (columns === told.source.columns && edition === columns.edition) return;
      const other = columns !== told.source.columns;
      columns = whole = told.source.columns;
      edition = columns.edition;
      if (!other && folded) view.reach(me, columns.range, columns.step * 8);
    }
    const about = whole!;
    if (about.length && (bases.length !== about.width || !("from" in told.source))) {
      const looks = Array.from({ length: about.width }, (_, row) => some(about.pyramid(row)));
      bases = looks.map((values) => (told.base === "usual" ? middle(values) || 0 : (told.base as number)));
      const away = looks.flatMap((values, row) => values.map((value) => value - bases[row]));
      band = told.band ?? bandFor(away.map(Math.abs));
      // How far they really go. Of things, an average of a few of them isn't asked: some day has one that was early.
      let [low, high] = [0, 0];
      const reach = (value: number, row: number) => {
        low = Math.min(low, value - bases[row]);
        high = Math.max(high, value - bases[row]);
      };
      if ("from" in told.source) {
        const { counts, sums } = tally!.tally.whole;
        for (let at = 0; at < about.width * tally!.count; at += 1) if (counts[at] >= SURE) reach(sums[at] / counts[at], Math.floor(at / tally!.count));
      } else for (let row = 0; row < about.width; row += 1) {
        const all = about.pyramid(row).read(0, about.length, summary);
        if (all.count) {
          reach(all.low, row);
          reach(all.high, row);
        }
      }
      signs = { up: high > 0, down: low < -0.02 * band };
      const next = { base: told.base === "usual" ? null : told.base, band, ...signs, over: high > BANDS * band * 1.001, under: low < -BANDS * band * 1.001 };
      if (JSON.stringify(next) !== JSON.stringify(scale)) {
        scale = next;
        scaled.forEach((listener) => listener());
      }
    }
    forget(openCard());
    const counts = "from" in told.source ? tally!.tally.counts : null;
    const long = tally?.count ?? 0;
    folded = columns.length ? levelsOf(columns, (row) => bases[row], band, undefined, counts ? (row, index) => counts[row * long + index] : undefined) : null;
    traces = new Map();
    for (const [index, extent] of extents) {
      if (quick || !told.open.includes(told.names[index])) extents.delete(index);
      else extent.goal = furthest(index);
    }
    if (columns.length) view.reach(me, columns.range, columns.step * 8);
  };

  const orderBy = (told: RowsOf) => {
    const count = told.names.length;
    const shown = view.goal.map((edge) => Math.round(((edge - view.whole[0]) / (view.whole[1] - view.whole[0] || 1)) * 200)).join("|");
    // By what's odd in the part that's shown, once nobody has moved it for a moment: rows that change places under a hand are no help.
    if (told.order === "odd" && orderKey && shown !== seen) {
      if (shown !== waiting) {
        waiting = shown;
        clearTimeout(rest);
        rest = setTimeout(() => {
          seen = waiting;
          redraw();
        }, 360);
      }
    } else seen = waiting = shown;
    const key = `${told.order}|${count}|${told.order === "odd" ? seen : ""}`;
    if (key === orderKey && ranks.length === count) return;
    const all = Array.from({ length: count }, (_, index) => index);
    odds = null;
    if (told.order === "name") all.sort((one, other) => told.compare(told.names[one], told.names[other]));
    else if (columns?.length && told.order === "odd") {
      odds = oddness(whole!, whole!.before(view.goal[0]), whole!.before(view.goal[1]) + 1);
      all.sort((one, other) => odds![other] - odds![one] || one - other);
    } else if (columns?.length && told.order === "size") {
      const come = all.map((index) => {
        const { sum, count } = whole!.pyramid(index).read(0, whole!.length);
        return count ? sum / count : Number.NEGATIVE_INFINITY;
      });
      all.sort((one, other) => come[other] - come[one] || one - other);
    }
    order = all;
    const to = new Float64Array(count);
    all.forEach((index, rank) => (to[index] = rank));
    if (quick || still() || ranks.length !== count || !orderKey) {
      ranks = to;
      way = null;
    } else way = { from: ranks.slice(), to, gone: 0 };
    orderKey = key;
  };

  let buttons: HTMLElement[] = [];
  let stood = "";
  /** Where every row is by now, and the names with them. `room` is what there is for all of them, when that's settled. */
  const lay = (told: RowsOf, room: number | null) => {
    const count = told.names.length;
    const own = room === null ? (narrow ? narrowRow(count) : told.row) : Math.max(said + LEAST, room / Math.max(1, count));
    const open = opens.now.reduce((sum, each) => sum + each, 0);
    // Those that are shut make room for one that's open, and all of them stay as high as they were.
    const least = room === null ? own : own + (said + LEAST - own) * Math.min(1, open);
    const more = room === null ? told.opened + said - own : open ? (count * (own - least)) / open : 0;
    const high = Array.from({ length: count }, (_, index) => least + (opens.now[index] ?? 0) * more);
    if (least !== shut) root.style.setProperty("--row", (shut = least).toFixed(2));
    let all = 0;
    if (way) {
      spots = high.map((each, index) => {
        let top = 0;
        for (let other = 0; other < count; other += 1) if (other !== index) top += high[other] * between(ranks[index] - ranks[other], 0, 1);
        return { top, high: each, open: opens.now[index] ?? 0 };
      });
      all = high.reduce((sum, each) => sum + each, 0);
    } else {
      spots = new Array(count);
      for (const index of order) {
        spots[index] = { top: all, high: high[index], open: opens.now[index] ?? 0 };
        all += high[index];
      }
    }
    if (buttons.length !== count || !buttons[0]?.isConnected) stood = "";
    if (!stood) buttons = [...root.querySelectorAll<HTMLElement>("[data-row]")].sort((one, other) => Number(one.dataset.row) - Number(other.dataset.row));
    const tops = spots.map(({ top }) => `translateY(${(plot.top + top).toFixed(1)}px)`);
    if (tops.join() !== stood) {
      stood = tops.join();
      buttons.forEach((button, index) => tops[index] && (button.style.transform = tops[index]));
    }
    return all;
  };

  type Tile = { host: HTMLElement; side: HTMLElement; stage: Stage; values: Stage };
  let tiles: Tile[] = [];
  const everyTile = (values = false) => tiles.forEach((tile) => (values ? tile.values : tile.stage).redraw());
  const fitTiles = (height: number) => {
    const wanted = Math.max(1, Math.ceil(height / TILE));
    while (tiles.length > wanted) {
      const { host, side, stage, values } = tiles.pop()!;
      stage.stop();
      values.stop();
      host.remove();
      side.remove();
    }
    while (tiles.length < wanted) {
      const top = tiles.length * TILE;
      const [host, side] = [0, 1].map(() => picture.appendChild(Object.assign(document.createElement("div"), { style: `position:absolute;top:${top + RIM}px;height:${TILE}px` })));
      tiles.push({ host, side, stage: createStage(host, [(layer) => paint(layer, top)], { sharp: 2 }), values: createStage(side, [(layer) => tell(layer, top)], { sharp: 3 }) });
    }
    tiles.forEach(({ host, side }, index) => {
      const high = `${Math.min(TILE, Math.max(1, height - index * TILE))}px`;
      Object.assign(host.style, { left: `${RIM + plot.left}px`, width: `${plot.width}px`, height: high });
      Object.assign(side.style, { left: `${RIM + (turned ? 0 : narrow ? plot.width - VALUES : plot.left + plot.width)}px`, width: `${VALUES}px`, height: high });
    });
  };
  let ticks: { x: number; big: boolean }[] = [];
  let standing: readonly Label[] = [];
  let marked: readonly Label[] = [];
  const mark = (next: readonly Label[]) => {
    if (!next.length && !marked.length) return;
    marked = next;
    marks.set(marked, true);
    words.set(clearOf(standing, marked), true);
  };
  let shape = "";
  // Asked when it changes and not on every frame, where the whole page would have to be laid out for the answer.
  let [wide, tall, family] = [0, 0, ""];
  let dir: string | null | undefined;

  /** Where everything goes, once a frame, before any of the canvases is drawn. */
  const layOut = (elapsed: number): boolean => {
    const told = latest();
    const now = root.closest("[dir]")?.getAttribute("dir");
    if (quick || now !== dir) {
      dir = now;
      if (told.fixed) root.style.height = "";
      [wide, tall] = [root.clientWidth, root.clientHeight];
      const style = getComputedStyle(root);
      family = style.fontFamily;
      turned = style.direction === "rtl";
    }
    const all = wide;
    if (!all) return false;
    gather(told);
    orderBy(told);
    const wants = told.names.map((name) => Number(told.open.includes(name)));
    opens.aim(wants, quick || undefined);
    let moving = opens.step(elapsed);
    if (widen(elapsed)) moving = true;
    if (way) {
      way.gone += elapsed;
      const share = soft(between(way.gone / LONG, 0, 1));
      const { from, to } = way;
      ranks = from.map((rank, index) => rank + (to[index] - rank) * share);
      if (share >= 1) way = null;
      else moving = true;
    }
    narrow = all < NARROW;
    said = narrow ? LINE : 0;
    const names = narrow ? 0 : Math.ceil(Math.min(all * 0.28, 190, Math.max(0, ...told.names.map((name) => widthOf(`400 12px ${family}`, name))) + 16));
    const { before, after } = edges.ask(me, names, narrow ? 0 : VALUES);
    const [first, last] = turned ? [after, before] : [before, after];
    const top = headOf(told.names.length);
    plot = { left: first, top, width: Math.max(1, all - first - last), height: plot.height };
    const height = lay(told, told.fixed ? tall - top - TIME_ROWS : null);
    plot.height = height;
    root.style[told.fixed ? "minHeight" : "height"] = `${Math.round(top + (told.fixed ? told.names.length * (said + LEAST) : height) + TIME_ROWS)}px`;
    const next = JSON.stringify([plot, narrow, turned]);
    if (next !== shape) {
      shape = next;
      Object.assign(frame.style, { insetInlineStart: turned ? "auto" : `${plot.left}px`, insetInlineEnd: "auto", left: `${plot.left}px`, width: `${plot.width}px`, top: `${top}px`, bottom: "auto", height: `${height}px` });
      picture.style.top = `${top - RIM}px`;
      fitTiles(height);
    }
    x = turned ? linear(view.from, view.to, plot.width, 0) : linear(view.from, view.to, 0, plot.width);
    const written: Label[] = [];
    const { labels, lines } = timeLabels(told.clock, x, { over: narrow ? 2 : 14 });
    ticks = lines;
    for (const label of labels) {
      written.push({ ...label, x: label.x + plot.left, y: label.y + top + height - 2 });
      // Over many rows too, the larger unit first.
      if (many()) written.push({ ...label, key: `o${label.key}`, x: label.x + plot.left, y: label.kind === "span" ? 0 : 17 });
    }
    // The scale of each that's open.
    for (const [index, { top: at, high, open }] of spots.entries()) {
      if (open < 0.6 || !folded) continue;
      const y = scaleOf(index, at, high);
      const { labels: figures } = valueLabels(y, told.sayTick, { most: Math.max(2, Math.min(4, Math.floor(high / 40))), x: 4, inside: true });
      for (const label of figures) if (label.y > at + said - 4) written.push({ ...label, key: `v${index}${label.key}`, x: plot.left + 4, y: label.y + top });
    }
    standing = written;
    words.set(clearOf(standing, marked), quick || moving);
    quick = false;
    everyTile();
    askMove(point);
    return moving;
  };
  const scaleOf = (index: number, top: number, high: number) => {
    const [up, under] = extentOf(index);
    return linear(bases[index] - under * band, bases[index] + up * band, top + high - 1, top + said);
  };
  const many = () => plot.top >= TIME_ROWS;
  let asked: (() => void) | null = null;
  const redraw = () => void (asked ??= askMove((elapsed) => {
    if (layOut(elapsed)) return true;
    asked = null;
    return false;
  }));

  /** Colours of the bands, as the card takes them. */
  const paints = ({ ink }: Layer) => {
    const of = (names: string[]) => names.map((name) => ink.rgb(name));
    return signs.down ? { up: of(["split-5", "split-6", "split-7"]), down: of(["split-3", "split-2", "split-1"]) } : { up: of(["ramp-3", "ramp-5", "ramp-7"]), down: of(["ramp-3", "ramp-5", "ramp-7"]) };
  };
  const paint = (layer: Layer, from: number) => {
    const told = latest();
    const { context, ratio, ink, width, height } = layer;
    if (!folded || !spots.length) return;
    const seen = spots.map((spot, index) => ({ ...spot, index })).filter(({ top, high }) => top + high > from && top < from + height);
    const { start, step, levels } = folded;
    const perPixel = ((view.to - view.from) / width / step) * (turned ? -1 : 1);
    const depth = levelFor(levels, Math.abs(perPixel) / ratio);
    const level = levels[depth];
    const full = level.weights ? SURE : 0;
    const low = signs.down ? NONE : 0;
    // A figure stands for the time about it, so its place begins half a step before.
    const first = ((turned ? view.to : view.from) - start) / step + 0.5;
    const colours = paints(layer);
    const strength = (index: number) => (told.picked && !told.picked.includes(index) ? 0.22 : 1);
    const gpu = openCard();
    if (gpu) {
      const { gl } = gpu;
      const texture = textureOf(gpu, depth);
      const { program, at } = gpu.program("horizon", VERTEX, FRAGMENT);
      const [wide, tall] = [Math.round(width * ratio), Math.round(height * ratio)];
      gpu.begin(wide, tall);
      gl.useProgram(program);
      gl.bindVertexArray(textures!.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, textures!.rows);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seen.flatMap(({ index, top, high, open }) => {
        const [up, under] = open > 0 ? extentOf(index) : [1, 0];
        const edge = Math.round((top - from + said) * ratio);
        return [edge, Math.round((top - from + high) * ratio) - edge - Math.max(1, Math.round(ratio * 0.5)), open, index, up, under, strength(index), 0];
      })), gl.STREAM_DRAW);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(at("data"), 0);
      gl.uniform1i(at("wide"), level.wide);
      gl.uniform1i(at("lines"), Math.ceil(level.wide / WIDE));
      gl.uniform2f(at("size"), wide, tall);
      gl.uniform2f(at("along"), first / level.size, perPixel / ratio / level.size);
      for (const way of ["up", "down"] as const) gl.uniform3fv(at(way), colours[way].flat().map((part) => part / 255));
      gl.uniform3fv(at("cap"), ink.rgb("ink").map((part) => part / 255));
      gl.uniform3f(at("how"), low, Math.round(2 * ratio), full);
      gl.disable(gl.BLEND);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, seen.length);
      gl.bindVertexArray(null);
      copyCard(gpu, context, wide, tall, 0, 0, wide / ratio, tall / ratio);
    } else {
      // Without a card, by the pixel of the page and the same folds.
      for (const { index, top, high, open } of seen) {
        const paths = new Map<string, Path2D>();
        const [up, under] = open > 0 ? extentOf(index) : [1, 0];
        const units = 1 + (up + under - 1) * open;
        const per = (high - said - 1) / units;
        const foot = top - from + high - 1 - under * open * per;
        const pathOf = (name: string) => {
          let path = paths.get(name);
          if (!path) paths.set(name, (path = new Path2D()));
          return path;
        };
        for (let pixel = 0; pixel < width; pixel += 1) {
          const at = Math.floor((first + (pixel + 0.5) * perPixel) / level.size);
          const place = index * level.wide + at;
          if (at < 0 || at >= level.wide || level.averages[place] === NONE) continue;
          const value = Math.max(low, level.averages[place]);
          const turn = value < 0 ? 1 - 2 * open : 1;
          const sure = full ? Math.max(1, Math.min(5, Math.ceil((level.weights![place] / full) * 5))) : 5;
          for (let fold = 0; fold < BANDS; fold += 1) {
            const past = Math.abs(value) - fold;
            const part = past > 1 ? 1 + (fold === BANDS - 1 ? (past - 1) * open : 0) : past;
            if (part <= 0) break;
            pathOf(`${fold}${value < 0 ? "down" : "up"}${sure}`).rect(pixel, foot - fold * open * per * turn, 1, -part * per * turn);
          }
          if (open < 0.5 && Math.abs(Math.max(low, level.peaks[place])) > BANDS * 1.001) pathOf(`9cap${sure}`).rect(pixel, top - from + said, 1, 2);
        }
        for (const [name, path] of [...paths].sort(([one], [other]) => (one < other ? -1 : 1))) {
          const way = name.slice(1, -1) as "up" | "down" | "cap";
          context.globalAlpha = (strength(index) * Number(name.at(-1))) / 5;
          context.fillStyle = way === "cap" ? ink("ink") : `rgb(${colours[way][Number(name[0])].join(" ")})`;
          context.fill(path);
        }
        context.globalAlpha = 1;
      }
    }
    context.globalAlpha = 0.7;
    // Over the marks and not through the words above them.
    for (const { x: at } of ticks) if (at >= 0 && at <= width) for (const { top, high } of said ? seen : [{ top: from, high: height }]) hairline(layer, "down", at, top - from + said, top - from + high, ink("line"));
    context.globalAlpha = 1;
    // The line itself, in one that's open: every point of it.
    for (const { index, top, high, open } of seen) {
      if (open < 0.02) continue;
      const y = scaleOf(index, top - from, high);
      context.save();
      context.beginPath();
      context.rect(0, top - from + said, width, high - said);
      context.clip();
      context.globalAlpha = open;
      const { ticks: figures } = valueLabels(y, told.sayTick, { most: Math.max(2, Math.min(4, Math.floor(high / 40))), x: 0 });
      for (const value of figures) hairline(layer, "across", y(value), 0, width, ink("line"));
      let trace = traces.get(index);
      if (!trace) traces.set(index, (trace = createTrace(columns!, index)));
      const traced = trace(x, y);
      if (traced) {
        context.strokeStyle = ink("ink");
        context.lineWidth = 1.25;
        context.lineJoin = "round";
        context.stroke(traced.line);
      }
      hairline(layer, "across", y(bases[index]), 0, width, ink("ink-3"));
      hairline(layer, "across", top - from + high - 0.5, 0, width, ink("line-strong"));
      context.restore();
    }
    if (focus !== null && spots[focus] && spots[focus].open < 0.5) {
      const { top, high } = spots[focus];
      context.globalAlpha = 0.55;
      hairline(layer, "across", top - from + said - 0.5, 0, width, ink("ink"));
      hairline(layer, "across", top - from + high - 0.5, 0, width, ink("ink"));
      context.globalAlpha = 1;
    }
    const picked = told.stretch ?? held();
    if (picked) {
      const [left, right] = [x(Math.max(picked.from, view.whole[0])), x(Math.min(picked.to, view.whole[1]))].sort((one, other) => one - other);
      fade(layer, 0.74, () => {
        context.fillRect(0, 0, left, height);
        context.fillRect(right, 0, width - right, height);
      });
      // Not through the names and the figures, where they have a line of their own.
      const parts = said ? spots.map(({ top, high }) => [top - from + said, top - from + high]).filter(([top, bottom]) => bottom > 0 && top < height) : [[0, height]];
      for (const edge of [left, right]) {
        for (const [top, bottom] of parts) hairline(layer, "down", edge, top, bottom, ink("ink-3"));
        // The ends of one that filters others can be taken hold of. One that's only read is drawn anew.
        if (told.stretch) grip(layer, edge, plot.height / 2 - from);
      }
    }
  };

  /** A stretch that was drawn to be read, and filters nothing. */
  const held = () => (reading.stretch && !latest().stretch ? { from: Math.min(...reading.stretch), to: Math.max(...reading.stretch) } : null);
  /** Whether it's the stretch that's spoken of: over it, and while nobody points. */
  const overall = () => {
    const [stretch, { at }] = [held(), reading];
    return stretch && (at === null || (at >= stretch.from && at <= stretch.to)) ? stretch : null;
  };
  /** The steps a row's figure is about while nobody reads: those that are picked, or else those in view. */
  const about = (told: RowsOf): [from: number, to: number] => {
    if (told.stretch) return [stepsBefore(told.stretch.from), stepsBefore(told.stretch.to)];
    if (reading.stretch) return [stepsBefore(Math.min(...reading.stretch)), columns!.before(Math.max(...reading.stretch)) + 1];
    return [stepsBefore(view.from), columns!.before(view.to) + 1];
  };
  /** The figure beside each row: what's under the line, or else what its stretch comes to. */
  const tell = (layer: Layer, from: number) => {
    const told = latest();
    if (!columns?.length) return;
    const { ink, width, height } = layer;
    const over = overall();
    const at = reading.at === null || over ? null : columns.nearest(reading.at);
    const [first, last] = about(told);
    const latestOf = (index: number) => {
      let value = Number.NaN;
      for (let back = last - 1; back >= first && value !== value; back -= 1) value = columns!.value(index, back);
      return value;
    };
    spots.forEach(({ top, high, open }, index) => {
      if (top + high <= from || top >= from + height) return;
      const value = at !== null ? columns!.value(index, at) : told.figure === "latest" && !over ? latestOf(index) : comeTo(index, first, last)[told.figure === "highest" ? "high" : "average"];
      const y = top - from + (said ? said / 2 : open > 0.5 ? 12 : high / 2);
      const text = value === value ? told.say(value) : "–";
      // A figure has a direction of its own, whichever way the page goes.
      layer.context.direction = /[\u0590-\u08ff]/.test(text) ? "rtl" : "ltr";
      write(layer, text, turned ? 0 : width, y, { size: said || open > 0.5 ? 11 : Math.min(11, high * 0.92), weight: index === focus ? 600 : at === null && !over ? 400 : 500, color: ink(index === focus ? "ink" : at === null && !over ? "ink-3" : "ink-2"), align: turned ? "left" : "right", room: narrow ? undefined : width - 6 });
    });
  };

  const spotAt = (y: number) => spots.findIndex(({ top, high }) => y >= top && y < top + high);
  /** What follows the hand: the line, the time it's at, the figures and the card. */
  const point = () => {
    const told = latest();
    const { at } = reading;
    // The rows themselves only when it's another stretch.
    const edges = held();
    const drawn = edges ? `${edges.from}|${edges.to}` : "";
    everyTile(drawn === stretched);
    stretched = drawn;
    const over = overall();
    const shown = at !== null && columns?.length && at >= view.from && at <= view.to;
    const led = shown ? [`${plot.height + 4}px`, `translate(${(plot.left + x(columns!.time(columns!.nearest(at)))).toFixed(1)}px, ${plot.top - 2}px)`] : null;
    askWrite(() => {
      line.style.opacity = led ? "1" : "0";
      if (led) [line.style.height, line.style.transform] = led;
    });
    // Over the figures at the ends of the rows: what they are, or of when.
    // One that stands out has some room around it, and its letters end with the figures all the same.
    const around = shown || over ? 4 : 0;
    const head = { key: "heading", x: turned ? -around : wide + around, y: many() ? 17 : 0, align: turned ? ("start" as const) : ("end" as const) };
    if (!shown || !columns?.length) {
      mark(columns?.length ? [over ? { ...head, text: told.averaged, kind: "mark" } : { ...head, text: told.heading, kind: "tick" }] : []);
      facts.say(null);
      return card.hide();
    }
    const index = columns.nearest(at);
    const time = columns.time(index);
    const text = told.clock.moment(time, columns.step);
    const half = widthOf(`500 11px ${family}`, text) / 2 + 4;
    const label = { text, x: between(plot.left + x(time), half, wide - half), align: "middle" as const, kind: "mark" };
    mark([{ ...head, text: over ? told.averaged : text, kind: "mark" }, { ...label, key: "foot", y: plot.top + plot.height + 4 }]);
    if (focus === null || !spots[focus]) {
      facts.say(null);
      return card.hide();
    }
    const spot = spots[focus];
    let next: RowFacts;
    if (over) next = { kind: "stretch", index: focus, ...over, ...comeTo(focus, stepsBefore(over.from), columns.before(over.to) + 1) };
    else next = { kind: "at", index: focus, at: time, step: columns.step, value: columns.value(focus, index), odd: odds?.[focus] ?? null, count: countAt(focus, index) };
    facts.say(next);
    if (reading.by !== me) return card.hide();
    card.place({ from: x(time), width: plot.width, height: plot.height + TIME_ROWS, y: hand && spot.open > 0.5 ? hand.y : spot.top + spot.high - 6, finger: hand?.touch ? hand : null });
  };

  const momentAt = (at: number) => {
    const index = columns!.nearest(x.back(between(at, 0, plot.width)));
    return columns!.time(index);
  };
  const bandOf = (told: RowsOf): Band[] | null => {
    if (!told.stretch) return null;
    const [one, other] = [x(told.stretch.from), x(told.stretch.to)];
    return [[Math.min(one, other), Math.max(one, other)]];
  };
  const look = (row: number | null) => {
    if (row === focus) return;
    focus = row;
    buttons.forEach((button, index) => button.toggleAttribute("data-on", index === row));
    everyTile();
  };
  const detach = attachHands(root, {
    x: view,
    plot: () => plot,
    mirrored: () => turned,
    drag(event, rested) {
      const told = latest();
      const touch = event.pointerType === "touch";
      const near = waysAt([down.x - plot.left], bandOf(told), touch ? 22 : 7)[0] !== "new";
      if (near || event.shiftKey) return "stretch";
      // Where charts filter each other a finger draws at once, and reads when it was held still first.
      return view.isWhole ? (touch && (!source() || rested || !down.sideways(event)) ? "read" : "stretch") : "move";
    },
    onRead(spot) {
      const inside = spot && columns?.length && spot.y >= 0 && spot.y < plot.height && (spot.touch || (spot.x >= -RIM && spot.x <= plot.width + RIM));
      hand = inside ? spot : null;
      begun = null;
      look(spot && spot.y >= 0 && spot.y < plot.height ? spotAt(spot.y) : null);
      if (spot && !spot.touch) root.style.cursor = cursorOf(waysAt([spot.x], bandOf(latest()), 7), "");
      if (!inside && reading.by !== me && reading.at !== null) return;
      reading.read(inside ? momentAt(spot.x) : null, inside ? me : null);
    },
    onStretch(start, now, done) {
      if (!columns?.length) return;
      const told = latest();
      const others = source();
      hold ??= takeHold([start.x], bandOf(told), [[0, plot.width]], start.touch ? 22 : 7);
      doing = !done;
      hand = now;
      const [[left, right]] = hold.to(now.x);
      let at = momentAt(now.x);
      if (told.onStretch) {
        if (others) others.from.held = !done;
        const { step } = columns;
        // From the beginning of a step to the end of one, as the things are counted.
        const [from, to] = [Math.min(x.back(left), x.back(right)), Math.max(x.back(left), x.back(right))].map((at) => view.whole[0] + Math.round((at - view.whole[0]) / step) * step);
        told.onStretch(to > from ? { from, to } : null);
        // The last day of it is the one before the day it stops at.
        if (to > from) at = between(at, from, to - step);
      } else {
        const [one, other] = [momentAt(start.x), momentAt(now.x)];
        reading.pick(one === other ? null : [one, other], me);
      }
      reading.read(done && now.touch ? null : at, me);
      if (done) hold = null;
      redraw();
    },
    onTap(spot) {
      const told = latest();
      if (reading.stretch) return reading.pick(null, me);
      if (told.stretch && told.onStretch && waysAt([spot.x], bandOf(told), 0)[0] === "new") return told.onStretch(null);
      const index = spotAt(spot.y);
      if (index < 0) return;
      told.onOpen(index);
      // The moment stays marked. The card would stand on what has just been opened.
      if (spot.touch) look(null);
    },
    onBack() {
      latest().onStretch?.(null);
      reading.pick(null);
      view.home();
    },
    onPass: () => latest().onPass(),
  });

  let heard: Crossfilter | null = null;
  let unhear: (() => void) | undefined;
  let watched: Columns | null = null;
  let unwatch: (() => void) | undefined;
  const listen = () => {
    const told = latest().source;
    const now = "from" in told ? told.from : null;
    if (now !== heard) {
      unhear?.();
      heard = now;
      // In the frame they change in, and not in the next one.
      unhear = now?.subscribe(() => void (!asked && layOut(0) && redraw()));
    }
    const own = "from" in told ? null : told.columns;
    if (own !== watched) {
      unwatch?.();
      watched = own;
      unwatch = own?.subscribe(redraw);
    }
  };
  listen();
  const sized = new ResizeObserver(() => {
    if (root.clientWidth === wide && (!latest().fixed || root.clientHeight === tall) && plot.width) return;
    quick = true;
    redraw();
  });
  sized.observe(root);
  const stops = [view.subscribe(redraw), edges.subscribe(redraw), reading.subscribe(() => void askMove(point)), onCard(() => {
    textures = null;
    everyTile();
  })];
  redraw();

  return {
    get facts() { return facts.facts; },
    subscribe: facts.subscribe,
    get keyed() { return reading.keyed && reading.by === me; },
    get columns() { return columns; },
    order: () => order,
    get scale() { return scale; },
    scaled(listener) {
      scaled.add(listener);
      return () => void scaled.delete(listener);
    },
    leave() {
      if (!reading.keyed) return;
      reading.read(null);
      look(null);
    },
    redraw(anew = false) {
      if (anew) {
        quick = true;
        orderKey = "";
        bases = [];
        edition = -1;
        buttons = [];
        columns = null;
      }
      listen();
      redraw();
    },
    key(event) {
      if (!columns?.length || event.altKey) return false;
      const told = latest();
      const { at, stretch } = reading;
      if (viewKeys(event, view, at ?? undefined)) return true;
      if (event.ctrlKey || event.metaKey) return false;
      if (event.key === "Escape") {
        if (stretch) reading.pick(null, me, true);
        else if (told.stretch) told.onStretch?.(null);
        else if (at !== null) {
          reading.read(null);
          look(null);
        } else return false;
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      if (event.key === "Enter" && focus !== null) {
        event.preventDefault();
        told.onOpen(focus);
        return true;
      }
      const upright = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      const rank = focus === null ? -1 : order.indexOf(focus);
      if (upright) {
        event.preventDefault();
        look(order[between(rank + upright, 0, order.length - 1)]);
        reading.read(at ?? columns.time(columns.nearest(view.to)), me, true);
        void askMove(point);
        const spot = spots[focus!];
        // The page goes along with the keys.
        const box = root.getBoundingClientRect();
        const [top, foot] = [box.top + plot.top + spot.top, box.top + plot.top + spot.top + spot.high];
        if (top < 80 || foot > innerHeight - 40) scrollBy({ top: top < 80 ? top - 80 : foot - innerHeight + 40 });
        return true;
      }
      const now = columns.nearest(at ?? (view.from + view.to) / 2);
      const page = Math.max(1, Math.round((columns.before(view.to) - columns.before(view.from)) / 10));
      const little = Math.max(1, Math.round((columns.before(view.to) - columns.before(view.from)) / plot.width));
      const by = { ArrowLeft: turned ? little : -little, ArrowRight: turned ? -little : little, PageUp: page, PageDown: -page, Home: -columns.length, End: columns.length }[event.key];
      if (by === undefined) return false;
      event.preventDefault();
      if (focus === null) look(order[0]);
      const time = columns.time(between(at === null && Math.abs(by) < columns.length ? now : now + by, 0, columns.length - 1));
      if (event.shiftKey) {
        begun ??= at ?? time;
        if (told.onStretch) told.onStretch({ from: Math.min(begun, time), to: Math.max(begun, time) + columns.step });
        else reading.pick([begun, time], me, true);
      } else {
        begun = null;
        if (stretch) reading.pick(null, me, true);
      }
      const wide = view.to - view.from;
      if (time < view.from || time > view.to) view.go(time - wide / 2, time + wide / 2, true);
      hand = null;
      reading.read(time, me, true);
      return true;
    },
    stop() {
      detach();
      clearTimeout(rest);
      down.stop();
      sized.disconnect();
      unhear?.();
      unwatch?.();
      stops.forEach((stop) => stop());
      asked?.();
      tally?.tally.stop();
      forget(openCard());
      tiles.forEach(({ host, side, stage, values }) => {
        stage.stop();
        values.stop();
        host.remove();
        side.remove();
      });
      tiles = [];
      edges.leave(me);
      view.reach(me);
      if (reading.by === me) {
        reading.pick(null);
        reading.read(null);
      }
      card.stop();
      marks.clear();
      front.remove();
      words.clear();
      void doing;
    },
  };
}
