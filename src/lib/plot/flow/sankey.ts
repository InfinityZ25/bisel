import { still } from "../../flip.js";
import { between } from "../../steps.js";

import { attachHands, type Spot } from "../hands.js";
import { forcedColors, kindToken, KINDS } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { inksOf } from "../lines.js";
import { crisp } from "../scale.js";
import { createStage, type Layer } from "../stage.js";

import { createFlock, settle, type Bird } from "./flock.js";
import { planOf, type Memory, type Plan } from "./layers.js";
import { bandId, endId, nameOf, partOf, type Model } from "./model.js";
import { BAR, boxOfName, endNotes, formOf, namesOf, ROOM, saidAfter, type EndNote, type Figures, type Form, type Margins, type Name, type Wide } from "./naming.js";
import { amountIn, blendOf, endAt, everThrough, sizeAt, through } from "./network.js";
import { createPerch } from "./perch.js";
import { alongLane, awayFrom, bendsOf, middleAt, ribbon, roundRibbon, type Bend, type Pen, type Round } from "./ribbon.js";
import { traceOf, type Hue, type Kept, type Trace } from "./tracing.js";
import { fitted, letters, widthOf } from "../widths.js";
import { spaced, type Box } from "./words.js";

/*
 * The works of a Sankey: what it draws, how it's traced, and what a hand does
 * to it. It's drawn as if everything flowed from left to right; for a phone the
 * paper is turned on its side, and for who reads from the right it's mirrored.
 */

export type SankeyOf = {
  model: Model | null;
  /** The order they stood in before there was a browser, so it isn't looked for twice. */
  order?: Memory;
  /** By what the bands are coloured: nothing, where they began, or where they end. */
  colors: "none" | "from" | "to";
  /** How much fills the height. */
  whole?: number;
  /** Those that have been pressed, in that order: places by id, bands as "from → to". And what each is drawn in. */
  kept: readonly string[];
  tokens: ReadonlyMap<string, string>;
  say: (value: number) => string;
  sayShare: (share: number) => string;
  /** With its sign: +12%. */
  sayChange: (share: number) => string;
  /** A share that has to say what of: 45% of all. And what's written where some go no further: 13,400 leave. */
  ofAll: (share: string) => string;
  ends: (amount: string) => string;
  /** What several are called together. */
  others: (count: number) => string;
  onKeep: (id: string) => void;
  onOpen: (id: string) => void;
  /** Lets go of the last thing there is to let go of. false when there's nothing. */
  onClear: (all: boolean) => boolean;
  /** Whether a hand has moved anything. */
  onMoved: (moved: boolean) => void;
};

export type SankeyRow = { id: string; name: string; amount: number; share: number; then: number | null };
/** What one that's been kept has to do with what's pointed at. */
export type SankeyTie = { id: string; name: string; token: string; amount: number; share: number };
/** One colour's part of what's pointed at: where it began, or where it will end. */
export type SankeyMix = { name: string; token: string; amount: number; share: number };
/** What a key has just done, to be said before anything else. */
export type SankeyNews = { kind: "kept" | "let go" } | { kind: "opened"; count: number } | { kind: "closed" };
export type SankeyFacts = { id: string; amount: number; then: number | null; /** Of all there is, once each. */ share: number; ties: SankeyTie[]; /** What it's made of, when bands have colours by that. The largest first. */ mix: SankeyMix[]; news?: SankeyNews } & (
  | { kind: "place"; name: string; into: SankeyRow[]; out: SankeyRow[]; /** Whether everything it comes from and goes to is on the drawing with its figures. */ told: boolean; /** What comes here and goes nowhere. */ ends: number; /** What came through, once each, when that's less than what it has: some of it came round again. */ once: number | null }
  | { kind: "band"; from: string; to: string; /** Of what leaves the one, and of what comes to the other. */ ofFrom: number; ofTo: number; back: boolean }
  | { kind: "end"; name: string; /** Of what comes to the place it ends at. */ ofPlace: number }
);

export type SankeyParts = {
  root: HTMLElement;
  picture: HTMLElement;
  words: HTMLElement;
  card: HTMLElement;
};

export type Sankey = {
  redraw: (anew?: boolean) => void;
  readonly facts: SankeyFacts | null;
  /** Whether it's the keyboard that reads. */
  readonly keyed: boolean;
  subscribe: (listener: () => void) => () => void;
  key: (event: KeyboardEvent | React.KeyboardEvent) => boolean;
  /** Points at something from outside: a name in a row of them. */
  point: (id: string | null) => void;
  leave: () => void;
  /** Everything back to where it was before a hand moved it. */
  arrange: () => void;
  stop: () => void;
};

/** Narrower than this it stands up. */
export const UPRIGHT = 540;
const RIM = 8;
/** A group's button, and how far its middle has to be from the next one's for a finger to tell the two apart. */
const [BUTTON, APART] = [20, 24];
const SMOOTH = 0.46;
const NAME = "500 12px";
const FIGURE = "400 11px";
/** So many places are a crowd, and not everything about them is looked into sixty times a second. */
const CROWD = 60;
/** What goes no further is written about from this share of the whole on. */
const TOLD = 0.02;

/** Place 0…3 of a band's figures: where it leaves, where it arrives, how wide it is, how much of it is there. After them come what it's made of, and where it passes. */
const HEAD = 4;

/** How a flow is laid out across the room there is. Lying down, what's between the ends has room over it for its words. */
export const layOut = ({ network, drawn, layerOf, open, clusters, kin }: Model, { room, upright, form, ...more }: { room: number; upright: boolean; form: Form } & Pick<Parameters<typeof planOf>[0], "whole" | "memory" | "put">): Plan =>
  planOf({ network, amounts: drawn, height: room, layerOf, clusters: open.length ? clusters : undefined, gap: between(room * 0.035, 6, 18), pitch: upright ? 0 : 17, over: upright ? undefined : () => ROOM[form], kin, ...more });

export function createSankey(parts: SankeyParts, latest: () => SankeyOf): Sankey {
  const { root } = parts;
  const labels = createLabels(parts.words);
  const card = createPerch(parts.card);
  const listeners = new Set<() => void>();
  const places = createFlock();
  const bands = createFlock();
  let model: Model | null = null;
  let plan: Plan | null = null;
  let memory: Memory | null = null;
  let planned = "";
  /** And with which letters its names were measured. */
  let lettered = 0;
  /** Where a hand has put some, as a share of the room across. */
  const put = new Map<string, number>();
  let order: number[] = [];
  /** How many figures each band has for what it's made of, and what each is drawn in. */
  let made: { mode: "plain" | "tones" | "blend" | "both"; tokens: string[]; hues?: Hue[] } = { mode: "plain", tokens: [] };
  let upright = false;
  let turned = false;
  let quick = true;
  let margins: Margins = { before: 0, after: 0 };
  let paper = { width: 0, height: 0, room: 0, first: 0, last: 0 };
  /** How wide words are, in the letters there are. */
  let wide: Wide = () => 0;
  let form: Form = "row";
  let names: Name[] = [];
  let notes: EndNote[] = [];
  /** Where something ends or begins on the way, how much of its place that is, and how far it fades. */
  let fades: { place: number; id: string; out: boolean; tall: number; reach: number }[] = [];
  /** Where words are, and whether they belong to what's traced. */
  let boxes: { id: string; place: number; box: Box; off: boolean; told: boolean }[] = [];
  /** The name each band has among the birds. */
  let keys: string[] = [];

  let pointed: string | null = null;
  let keyed = false;
  let news: SankeyNews | undefined;
  /** The place whose bands the arrows go through, and on which side of it. */
  let walk: { id: string; side: "out" | "into" } | null = null;
  let hand: Spot | null = null;
  let dragging: { id: string; from: Plan; middle: number; first: number } | null = null;
  let traced: Trace | null = null;
  let asked = "";
  let facts: SankeyFacts | null = null;
  let known = "";
  /** How far what's traced has spread from where it's pointed at, and how far everything else has stepped back. */
  const spread = { now: new Float64Array(1), speed: new Float64Array(1), about: 0 };
  const dim = { now: new Float64Array(1), speed: new Float64Array(1) };

  const across = (spot: { x: number; y: number }) => (upright ? spot.x : spot.y);
  const along = (spot: { x: number; y: number }) => (upright ? spot.y : turned ? paper.width - spot.x : spot.x);
  /** Along the flow, the near edge of a place that's so far on. */
  const xOf = (share: number) => paper.first + share * (paper.last - paper.first);
  const keyOf = (band: number) => keys[band];

  /* ---- What there is, and where ---- */

  /** What a band is made of, for its colours: shares of its width, one after another. */
  const makeup = (told: SankeyOf, of: Model): Float64Array[] => {
    const { network, now, then, drawn } = of;
    const count = now.length;
    if (then) {
      made = { mode: "both", tokens: [] };
      return Array.from({ length: count }, (_, band) => Float64Array.of(drawn[band] ? now[band] / drawn[band] : 0, drawn[band] ? then[band] / drawn[band] : 0));
    }
    if (told.colors !== "none") {
      const ahead = told.colors === "to";
      const mine = network.ids.map((_, place) => place).filter((place) => (ahead ? network.out : network.into)[place].every((band) => network.back[band]));
      const kinds = network.ids.map(() => KINDS);
      mine.slice(0, KINDS).forEach((place, kind) => (kinds[place] = kind));
      const blend = blendOf(network, now, kinds, KINDS + 1, ahead);
      const tokens = Array.from({ length: KINDS + 1 }, (_, kind) => (of.tones[mine[kind]] ? inksOf[of.tones[mine[kind]]!] : kindToken(kind)));
      made = { mode: "blend", tokens, hues: tokens.map((token, kind) => ({ token, places: kind < KINDS ? mine.slice(kind, kind + 1) : mine.slice(KINDS) })).filter(({ places }) => places.length) };
      return Array.from({ length: count }, (_, band) => Float64Array.from(blend.subarray(band * (KINDS + 1), (band + 1) * (KINDS + 1))));
    }
    const toned = network.ids.flatMap((_, place) => (of.tones[place] ? [place] : []));
    made = { mode: toned.length ? "tones" : "plain", tokens: toned.map((place) => inksOf[of.tones[place]!]) };
    let left = now.slice();
    const each = toned.map((place) => {
      const part = through(network, left, { place });
      left = left.map((value, band) => Math.max(0, value - part[band]));
      return part;
    });
    return Array.from({ length: count }, (_, band) => Float64Array.from(each, (part) => (now[band] ? part[band] / now[band] : 0)));
  };

  /** Where a band is at a share of the way along, from its figures. For when it has to pass elsewhere than it did. */
  const passing = (now: Float64Array, head: number, from: number, to: number, share: number) => {
    const points = [[from, now[0]], ...Array.from({ length: (now.length - head) / 2 }, (_, index) => [now[head + index * 2], now[head + index * 2 + 1]]), [to, now[1]]];
    const next = points.findIndex(([at]) => at >= share);
    if (next <= 0) return next ? now[1] : now[0];
    const [[a, y0], [b, y1]] = [points[next - 1], points[next]];
    const gone = b > a ? (share - a) / (b - a) : 1;
    return y0 + (y1 - y0) * gone * gone * (3 - 2 * gone);
  };

  const aim = (of: Model, next: Plan, told: SankeyOf) => {
    const { network } = of;
    keys = Array.from(network.from, (from, band) => `${network.ids[from]}\n${network.ids[network.to[band]]}`);
    const { layer, start, size, width, leaves, arrives, ways } = next;
    const share = (at: number) => (next.layers > 1 ? at / (next.layers - 1) : 0);
    const here = new Set(network.ids);
    /** Takes slots one after another out of something larger that it was, or will be, a part of. */
    const slots = () => {
      const used = new Map<string, number>();
      return (key: string, whole: number, piece: number) => {
        const from = used.get(key) ?? 0;
        used.set(key, from + piece);
        return whole > 0 ? [from / whole, piece / whole] : [0, 1];
      };
    };
    const kinsOf = (id: string) => [...(model?.kin(id) ?? []), ...of.kin(id)];
    const makes = makeup(told, of);
    /** What a place is made of is what comes to it, or what leaves it if nothing does. */
    const stands = network.ids.map((_, place) => {
      const count = made.mode === "both" ? 0 : made.tokens.length;
      const list = network.into[place].some((band) => of.now[band] > 0) ? network.into[place] : network.out[place];
      const whole = list.reduce((sum, band) => sum + of.now[band], 0);
      return Array.from({ length: count }, (_, kind) => (whole ? list.reduce((sum, band) => sum + of.now[band] * makes[band][kind], 0) / whole : 0));
    });
    const birth = slots();
    const total = (members: readonly string[]) => members.reduce((sum, id) => sum + (network.at.has(id) ? size[network.at.get(id)!] : 0), 0);
    network.ids.forEach((id, place) => {
      const goal = [start[place], size[place], share(layer[place]), 1, ...stands[place]];
      let from: number[] | null = null;
      if (!places.all.has(id)) {
        const kin = kinsOf(id).filter((other) => places.all.has(other));
        if (kin.length === 1 && !of.groups.has(id)) {
          // Out of the group it was in, from the part of it that was its own.
          const was = places.all.get(kin[0])!.now;
          const [at, piece] = birth(kin[0], total(of.groups.get(kin[0]) ?? model?.groups.get(kin[0]) ?? [id]), size[place]);
          from = [was[0] + at * was[1], piece * was[1], was[2], 0, ...stands[place]];
        } else from = [start[place] + size[place] / 2, 0, share(layer[place]), 0, ...stands[place]];
      }
      places.aim(id, goal, from, (now) => [...now.subarray(0, 4), ...stands[place]]);
    });
    for (const id of places.others(here)) {
      const home = kinsOf(id).find((other) => here.has(other) && of.groups.has(other));
      places.leave(id, (now) => {
        if (!home) return [now[0] + now[1] / 2, 0, now[2], 0, ...now.subarray(4)];
        const place = network.at.get(home)!;
        const members = of.groups.get(home)!.map((each) => places.all.get(each)?.now[1] ?? 0);
        const before = members.slice(0, of.groups.get(home)!.indexOf(id)).reduce((sum, each) => sum + each, 0);
        const whole = members.reduce((sum, each) => sum + each, 0) || 1;
        return [start[place] + (before / whole) * size[place], (now[1] / whole) * size[place], share(layer[place]), 0, ...now.subarray(4)];
      });
    }
    const present = new Set<string>();
    const home = (id: string) => (here.has(id) ? id : (kinsOf(id).find((other) => here.has(other)) ?? id));
    const born = slots();
    const sums = new Map<string, number>();
    const mother = (from: string, to: string) => {
      const [a, b] = [bandsHave(from), bandsHave(to)];
      const key = `${a}\n${b}`;
      return bands.all.has(key) ? key : null;
    };
    const bandsHave = (id: string) => (places.all.get(id)?.now[3] ? id : (kinsOf(id).find((other) => places.all.has(other) && model?.network.at.has(other)) ?? id));
    for (let band = 0; band < width.length; band += 1) {
      const [from, to] = [network.ids[network.from[band]], network.ids[network.to[band]]];
      const key = mother(from, to);
      if (key && !bands.all.has(`${from}\n${to}`)) sums.set(key, (sums.get(key) ?? 0) + width[band]);
    }
    for (let band = 0; band < width.length; band += 1) {
      const [from, to] = [network.ids[network.from[band]], network.ids[network.to[band]]];
      const key = `${from}\n${to}`;
      present.add(key);
      const first = layer[network.from[band]] + 1;
      const parts = makes[band];
      const passes = ways[band].flatMap((at, index) => [share(first + index), at]);
      const goal = [leaves[band], arrives[band], width[band], 1, ...parts, ...passes];
      let begin: number[] | null = null;
      if (!bands.all.has(key)) {
        const source = mother(from, to);
        const was = source && bands.all.get(source)!.now;
        if (was) {
          const [at, piece] = born(source, sums.get(source) ?? 0, width[band]);
          const slot = (middle: number) => middle + (at + piece / 2 - 0.5) * was[2];
          begin = [slot(was[0]), slot(was[1]), piece * was[2], 0, ...parts, ...passes.map((value, index) => (index % 2 ? slot(passing(was, HEAD + parts.length, 0, 1, passes[index - 1])) : value))];
        } else begin = [leaves[band], arrives[band], 0, 0, ...parts, ...passes];
      }
      const [a, b] = [places.all.get(from)?.now[2] ?? 0, places.all.get(to)?.now[2] ?? 1];
      bands.aim(key, goal, begin, (now) => {
        // A different number of figures: what it's made of has changed, or it passes other layers.
        const head = now.length - 2 * Math.max(0, Math.floor((now.length - HEAD - parts.length) / 2));
        return [now[0], now[1], now[2], now[3], ...parts, ...passes.map((value, index) => (index % 2 ? passing(now, head, a, b, passes[index - 1]) : value))];
      });
    }
    const gone = slots();
    for (const key of bands.others(present)) {
      const [from, to] = key.split("\n");
      const into = network.band(home(from), home(to));
      bands.leave(key, (now) => {
        const goal = [...now];
        goal[3] = 0;
        if (into < 0) goal[2] = 0;
        else {
          const all = bands.others(present).filter((other) => other.split("\n").every((id, end) => home(id) === home(end ? to : from))).reduce((sum, other) => sum + bands.all.get(other)!.now[2], 0);
          const [at, piece] = gone(String(into), all, now[2]);
          const slot = (middle: number) => middle + (at + piece / 2 - 0.5) * width[into];
          [goal[0], goal[1], goal[2]] = [slot(leaves[into]), slot(arrives[into]), piece * width[into]];
        }
        return goal;
      });
    }
    order = Array.from(width.keys()).sort((one, other) => network.back[one] - network.back[other] || width[other] - width[one] || one - other);
  };
  /** The same things somewhere else in their layers: while one is dragged, nothing comes, goes or grows. */
  const shift = ({ start, leaves, arrives, ways }: Plan) => {
    model!.network.ids.forEach((id, place) => (places.all.get(id)!.goal[0] = start[place]));
    const head = HEAD + bandParts();
    keys.forEach((key, band) => {
      const { goal } = bands.all.get(key)!;
      [goal[0], goal[1]] = [leaves[band], arrives[band]];
      ways[band].forEach((at, index) => (goal[head + index * 2 + 1] = at));
    });
  };

  /** Makes sure that what's drawn is what was last asked for, at the size there is. */
  const settleIn = ({ width: all, height: tall, ink }: Pick<Layer, "width" | "height" | "ink">) => {
    const told = latest();
    const [width, height] = [all - RIM * 2, tall - RIM * 2];
    upright = width < UPRIGHT;
    root.toggleAttribute("data-upright", upright);
    const room = upright ? width : height;
    const next = told.model;
    if (!next?.network.ids.length) {
      if (plan) {
        places.all.forEach((_, id) => places.leave(id, (at) => [at[0], at[1], at[2], 0, ...at.subarray(4)]));
        bands.all.forEach((_, id) => bands.leave(id, (at) => [at[0], at[1], at[2], 0, ...at.subarray(HEAD)]));
      }
      model = plan = null;
      return;
    }
    wide = wideIn(ink.family);
    if (!planned || next !== model || paper.width !== width || lettered !== letters()) form = upright ? "row" : formOf(next, (place) => widestOf(told, next, place), wide, width);
    // Room that was kept for words in other letters isn't kept any longer.
    if (lettered !== letters()) [lettered, margins, quick] = [letters(), { before: 0, after: 0 }, true];
    const now = `${room}|${upright}|${told.whole}|${told.colors}|${form}`;
    if (next !== model || now !== planned) {
      if (now.split("|", 2).join() !== planned.split("|", 2).join()) quick = true;
      planned = now;
      plan = layOut(next, { room, upright, form, whole: told.whole, memory: memory ?? told.order, put: new Map([...put].map(([id, share]) => [id, share * room])) });
      memory = plan.memory;
      aim(next, plan, told);
      model = next;
      asked = "";
      if (pointed !== null && !partOf(next, pointed)) {
        // Opened or closed under the keys, they go on from what has come out of it, or what it went into.
        pointed = keyed ? (next.kin(pointed).find((id) => next.network.at.has(id)) ?? null) : null;
        walk = null;
      }
    }
    if (paper.width !== width || paper.height !== height || paper.room !== room) paper = { ...paper, width, height, room };
    measure(told, (text, room) => fitted(`${NAME} ${ink.family}`, text, room));
    trace(told);
    if (quick) {
      places.jump();
      bands.jump();
    }
  };

  const wideIn = (family: string) => (text: string, figure: boolean) => widthOf(`${figure ? FIGURE : NAME} ${family}`, text);
  /** The most that's ever said of a place, whatever is traced. */
  const widestOf = (told: SankeyOf, { network, now, then, whole, ever }: Model, place: number): Figures => {
    const value = told.say(network.size[place]);
    if (!then) return { value, share: told.sayShare(1), long: told.ofAll(told.sayShare(whole ? ever[place] / whole : 0)) };
    const was = sizeAt(network, then, place);
    const change = was ? told.sayChange(sizeAt(network, now, place) / was - 1) : "";
    return { value, share: change.length > 5 ? change : told.sayChange(1) };
  };
  /** And what's said of it now. */
  const figuresOf = (told: SankeyOf, place: number): Figures => {
    const { network, now, then, whole, ever } = model!;
    const amount = sizeAt(network, traced?.amounts ?? now, place);
    const was = then ? sizeAt(network, traced?.then ?? then, place) : 0;
    if (traced && amount <= traced.of * 1e-6 && was <= traced.was * 1e-6) return { value: "", share: "" };
    const value = told.say(amount);
    if (then) {
      return { value, share: was ? told.sayChange(amount / was - 1) : "" };
    }
    const all = told.sayShare(whole ? ever[place] / whole : 0);
    if (!traced) return { value, share: all };
    // What it's about says how much of everything it is. The others say how much of that is theirs.
    return traced.parts.some((part) => "place" in part && part.place === place) ? { value, share: all, long: all && told.ofAll(all) } : { value, share: told.sayShare(traced.of ? amount / traced.of : 0) };
  };
  const keptOf = (told: SankeyOf) =>
    told.kept.flatMap((id): Kept[] => {
      const part = partOf(model!, id);
      return part ? [{ id, part, token: told.tokens.get(id)! }] : [];
    });

  /** The words, and how much room they need before the flow and after it. None of it depends on what's pointed at, so nothing moves under a hand. */
  let measured: unknown[] = [];
  const measure = (told: SankeyOf, cut: (text: string, room: number) => string) => {
    // Among very many, the names go along with their bars while one is dragged, and look for better places once it's let go.
    if (!plan || !model || (dragging && names.length && model.network.ids.length > CROWD)) return;
    const about = [plan, model, paper.width, paper.height, upright, told.say, told.kept.join("\n"), letters()];
    if (about.every((each, index) => each === measured[index])) return;
    measured = about;
    const [of, at] = [model, plan];
    const { network, now, then, whole, groups, clusters } = of;
    const kept = keptOf(told);
    const amounts = kept.length ? traceOf(of, null, null, kept)!.amounts : null;
    const most = amounts && Math.max(1e-12, ...amounts);
    const matter = amounts && ((place: number) => {
      const mine = sizeAt(network, amounts, place);
      return mine > most! * 1e-6 ? mine : 0;
    });
    const length = upright ? paper.height : paper.width;
    /** Beside one that can be opened there's what opens it, and the others keep in line with it. */
    const opens = new Set(network.ids.flatMap((id, place) => (groups.has(id) || clusters[place] >= 0 ? [at.layer[place]] : [])));
    const figures = network.ids.map((_, place) => widestOf(told, of, place));
    ({ names, margins } = namesOf({ plan: at, model: of, upright, form, length, widest: (place) => figures[place], wide, cut, matter, opens: (layer) => opens.has(layer), least: margins }));
    paper.first = margins.before;
    paper.last = Math.max(paper.first, length - margins.after - BAR);
    const step = (paper.last - paper.first) / Math.max(1, at.layers - 1);
    const near = (place: number) => paper.first + at.layer[place] * step;
    const bars = network.ids.map((_, place) => ({ along: near(place), start: at.start[place], size: at.size[place] }));
    notes = [];
    fades = [];
    if (then) return;
    const ending = network.ids.flatMap((_, place) => {
      const amount = endAt(network, now, place);
      return amount > 0 && network.into[place].length ? [{ place, amount, tall: amount * at.scale }] : [];
    });
    const boxesOf = (list: typeof bars) => list.map(({ along, start, size }): Box => (upright ? { left: start, right: start + size, top: along, bottom: along + BAR } : { left: along, right: along + BAR, top: start, bottom: start + size }));
    notes = endNotes(at, upright, ending.filter(({ amount }) => amount > whole * TOLD).map(({ place, amount, tall }) => ({ place, tall, ways: [told.ends(told.say(amount)), told.say(amount)] })), [...boxesOf(bars), ...names.map((name) => boxOfName(name, upright, bars[name.place]))], near, wide, length);
    const far = Math.max(12, step - BAR - 4);
    fades = [
      ...ending.map(({ place, tall }) => ({ place, id: endId(network.ids[place]), out: true, tall, reach: Math.min(far, upright ? 40 : Math.max(44, (notes.find((note) => note.place === place)?.wide ?? 0) + 18)) })),
      ...network.ids.flatMap((id, place) => {
        const [came, went] = [network.came[place], network.went[place]];
        return came > 0 && went - came > went * 0.004 ? [{ place, id, out: false, tall: (went - came) * at.scale, reach: Math.min(far, 44) }] : [];
      }),
    ];
  };

  /** What's lit, once for each time it's something else. */
  const trace = (told: SankeyOf) => {
    if (!model || !plan) return;
    const kept = keptOf(told);
    const now = `${pointed}|${kept.map(({ id }) => id).join("|")}|${told.colors}`;
    if (now === asked) return;
    asked = now;
    traced = traceOf(model, partOf(model, pointed), pointed, kept, made.hues);
  };

  /* ---- Drawing ---- */

  type Shape = { bird: Bird; bends: Bend[] | null; round: Round | null; width: number; alpha: number; /** What it was made from, and all of it as one path. */ from: Float64Array; path?: Path2D };
  /** A band as it is this moment. Most of them stand still while one is dragged, and are what they were. */
  const shapes = new Map<string, { frame: number; shape: Shape | null }>();
  let frame = 0;
  const shapeOf = (key: string, band: number): Shape | null => {
    const known = shapes.get(key);
    if (known?.frame === frame) return known.shape;
    const shape = shaped(key, band, known?.shape);
    if (known) [known.frame, known.shape] = [frame, shape];
    else shapes.set(key, { frame, shape });
    return shape;
  };
  const shaped = (key: string, band: number, was?: Shape | null): Shape | null => {
    const bird = bands.all.get(key);
    if (!bird) return null;
    const { now } = bird;
    const [leaves, arrives, width, alpha] = now;
    if (width <= 0 || alpha <= 0.01) return null;
    const [from, to] = band >= 0 ? [model!.network.ids[model!.network.from[band]], model!.network.ids[model!.network.to[band]]] : key.split("\n");
    const [a, b] = [places.all.get(from), places.all.get(to)];
    if (!a || !b) return null;
    const [x0, x1] = [xOf(a.now[2]) + BAR, xOf(b.now[2])];
    if (was?.from.length === now.length + 2 && was.from[0] === x0 && was.from[1] === x1 && !model?.network.back[band]) {
      let index = 0;
      while (index < now.length && was.from[index + 2] === now[index]) index += 1;
      if (index === now.length) return was;
    }
    const loop = band >= 0 && model?.network.back[band] ? plan!.loops.find((each) => each.band === band) : undefined;
    const about = { bird, width, alpha, from: Float64Array.of(x0, x1, ...now) };
    if (loop) return { ...about, bends: null, round: { x0, y0: leaves, right: x0 + loop.out, left: x1 - loop.into, lane: loop.lane, x1, y1: arrives, side: loop.side } };
    const points: [number, number][] = [[x0, leaves]];
    for (let index = HEAD + bandParts(); index + 1 < now.length; index += 2) points.push([xOf(now[index]), now[index + 1]]);
    points.push([x1, arrives]);
    return { ...about, bends: bendsOf(points, BAR, width), round: null };
  };
  const pathOf = (shape: Shape) => {
    if (!shape.path) paint((shape.path = new Path2D()), shape, 0, 1);
    return shape.path;
  };
  const bandParts = () => (made.mode === "both" ? 2 : made.tokens.length);
  /** Draws the part of a band between two shares of its width. */
  const paint = (context: Pen, shape: Shape, from: number, to: number) => {
    const [a, b] = [(from - 0.5) * shape.width, (to - 0.5) * shape.width];
    if (shape.round) roundRibbon(context, shape.round, a, b);
    else ribbon(context, shape.bends!, a, b);
  };
  const turn = ({ context, ratio }: Layer) => {
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    if (upright) context.transform(0, 1, 1, 0, 0, 0);
    else if (turned) context.transform(-1, 0, 0, 1, paper.width, 0);
  };
  const box = (context: CanvasRenderingContext2D, ratio: number, x: number, y: number, wide: number, tall: number, round: number) => {
    const [left, top] = [crisp(x, ratio), crisp(y, ratio)];
    const [right, bottom] = [crisp(x + wide, ratio), Math.max(crisp(y, ratio) + 1 / ratio, crisp(y + tall, ratio))];
    context.beginPath();
    context.roundRect(left, top, right - left, bottom - top, Math.min(round, (bottom - top) / 2));
    context.fill();
  };
  /** Lines leaning across what's no longer there. */
  const hatching = (context: CanvasRenderingContext2D, color: string) => {
    const tile = document.createElement("canvas");
    [tile.width, tile.height] = [12, 12];
    const pen = tile.getContext("2d")!;
    pen.strokeStyle = color;
    pen.lineWidth = 3.4;
    for (const shift of [-12, 0, 12]) {
      pen.moveTo(shift - 2, 14);
      pen.lineTo(shift + 14, -2);
    }
    pen.stroke();
    const pattern = context.createPattern(tile, "repeat")!;
    pattern.setTransform(new DOMMatrix().scale(0.5));
    return pattern;
  };
  /** Where what goes no further is by now: from the edge of its bar, `reach` along. */
  const fadeAt = ({ place, out, tall, reach }: (typeof fades)[number]) => {
    const bird = places.all.get(model!.network.ids[place]);
    if (!bird || bird.now[3] <= 0.01) return null;
    const times = plan!.size[place] ? bird.now[1] / plan!.size[place] : 0;
    return { x: xOf(bird.now[2]) + (out ? BAR : 0), top: bird.now[0] + plan!.gaps[place] * times, tall: tall * times, reach: out ? reach : -reach, alpha: bird.now[3] };
  };
  const fadeOut = (context: CanvasRenderingContext2D, color: string, { x, reach }: { x: number; reach: number }, top: number, tall: number) => {
    const fade = context.createLinearGradient(x, 0, x + reach, 0);
    fade.addColorStop(0, color);
    fade.addColorStop(1, "transparent");
    context.fillStyle = fade;
    context.fillRect(Math.min(x, x + reach), top, Math.abs(reach), tall);
  };

  const base = (layer: Layer, elapsed: number) => {
    const told = latest();
    const { context, ratio, ink } = layer;
    settleIn(layer);
    let moving = places.step(quick ? 1 : elapsed, SMOOTH);
    moving = bands.step(quick ? 1 : elapsed, SMOOTH) || moving;
    if (dragging) hold();
    frame += 1;
    if (shapes.size > bands.all.size * 2) shapes.clear();
    // All grey, it steps back as one: the graphics card does that, and nothing is drawn again.
    const soft = made.mode === "plain";
    const back = traced && !soft ? 1 : 0;
    if (quick || still() || soft) dim.now[0] = back;
    else moving = settle(dim.now, [back], dim.speed, elapsed, 0.24, 0.005) || moving;
    quick = false;
    turn(layer);
    const plain = forcedColors();
    const [grey, page] = [ink("ink"), ink("surface")];
    const faint = (plain ? 0.3 : 0.115) * (1 - 0.42 * dim.now[0]);
    const color = 0.62 * (1 - dim.now[0]);

    // An open group has a floor of its own under it.
    if (model)
      model.open.forEach((id) => {
        const members = (model!.groups.get(id) ?? []).flatMap((member) => places.all.get(member) ?? []).filter((bird) => !bird.leaving);
        if (!members.length) return;
        const [top, bottom] = [Math.min(...members.map(({ now }) => now[0])), Math.max(...members.map(({ now }) => now[0] + now[1]))];
        context.globalAlpha = Math.max(...members.map(({ now }) => now[3]));
        context.fillStyle = ink("surface-3");
        box(context, ratio, xOf(members[0].now[2]) - 5, top - 6, BAR + 10, bottom - top + 12, 7);
        context.globalAlpha = 1;
      });

    const draw = (key: string, band: number) => {
      const shape = shapeOf(key, band);
      if (!shape) return;
      const { bird, width, alpha } = shape;
      const piece = (from: number, to: number, token: string, much: number, hatch = false) => {
        if ((to - from) * width < 0.05 || much <= 0.004) return;
        context.globalAlpha = much * alpha;
        context.fillStyle = hatch ? hatching(context, token) : token;
        if (from <= 0 && to >= 1) return context.fill(pathOf(shape));
        context.beginPath();
        paint(context, shape, from, to);
        context.fill();
      };
      const count = bandParts();
      if (made.mode === "both") {
        const [now, was] = [bird.now[HEAD], bird.now[HEAD + 1]];
        const low = Math.min(now, was);
        piece(0, low, grey, faint);
        if (now > was) piece(low, now, ink("split-6"), 0.85 * (1 - 0.8 * dim.now[0]));
        else piece(low, was, ink("split-2"), 0.85 * (1 - 0.8 * dim.now[0]), true);
      } else {
        piece(0, 1, grey, made.mode === "blend" ? faint * dim.now[0] : faint);
        if (color > 0.01) {
          let at = made.mode === "blend" ? 0 : 1 - bird.now.subarray(HEAD, HEAD + count).reduce((sum, each) => sum + each, 0);
          for (let index = 0; index < count; index += 1) {
            const some = bird.now[HEAD + index];
            piece(at, at + some, ink(made.tokens[index]), color);
            at += some;
          }
        }
      }
      // A hair of the page along both its sides: which of two that cross is over the other is seen at once.
      if (width > 2.5) {
        context.globalAlpha = 0.9 * alpha;
        context.strokeStyle = page;
        context.lineWidth = 1;
        context.stroke(pathOf(shape));
      }
    };
    const drawn = new Set<string>();
    for (const band of model ? order : []) {
      const key = keyOf(band);
      drawn.add(key);
      draw(key, band);
    }
    for (const key of bands.all.keys()) if (!drawn.has(key)) draw(key, -1);
    context.globalAlpha = 1;

    if (model && plan) {
      // What comes and goes no further fades out where it stops.
      for (const fade of fades) {
        const at = fadeAt(fade);
        if (!at) continue;
        context.globalAlpha = Math.min(1, faint * 1.9) * at.alpha;
        fadeOut(context, grey, at, at.top, at.tall);
      }
      for (const loop of plan.loops) {
        const shape = shapeOf(keyOf(loop.band), loop.band);
        if (!shape?.round) continue;
        const size = between(shape.width * 0.28, 2.5, 5);
        context.strokeStyle = ink("ink-3");
        context.lineWidth = 1.5;
        context.lineCap = context.lineJoin = "round";
        context.globalAlpha = shape.alpha * (0.9 - 0.4 * dim.now[0]);
        context.beginPath();
        for (const { x, y } of alongLane(shape.round, 72)) {
          context.moveTo(x + size / 2, y - size);
          context.lineTo(x - size / 2, y);
          context.lineTo(x + size / 2, y + size);
        }
        context.stroke();
        context.globalAlpha = 1;
      }
    }
    for (const { now } of places.all.values()) {
      const [start, size, share, alpha] = now;
      if (alpha <= 0.01) continue;
      const kinds = now.length > 4 ? made.tokens : [];
      const colored = kinds.reduce((sum, _, kind) => sum + now[4 + kind], 0);
      // With colours of its own there's grey under them only for what has none.
      context.globalAlpha = alpha * (plain ? 1 : 0.62 - 0.3 * dim.now[0]) * (colored > 0.99 ? dim.now[0] : 1);
      context.fillStyle = grey;
      box(context, ratio, xOf(share), start, BAR, size, 2.5);
      if (colored <= 0.001 || dim.now[0] >= 1) continue;
      context.save();
      context.beginPath();
      context.roundRect(xOf(share), start, BAR, Math.max(1, size), Math.min(2.5, size / 2));
      context.clip();
      context.globalAlpha = alpha * (1 - dim.now[0]);
      let at = made.mode === "blend" ? 0 : 1 - colored;
      kinds.forEach((token, kind) => {
        const some = now[4 + kind];
        context.fillStyle = ink(token);
        if (some > 0) context.fillRect(xOf(share), start + at * size, BAR, Math.max(some * size, 1));
        at += some;
      });
      context.restore();
    }
    context.globalAlpha = 1;
    name(told);
    if (!moving) rested += 1;
    stage.redraw(1);
    return moving;
  };
  /** What's pointed at is another, and nothing has moved: only what's over it is drawn again. */
  const again = () => stage.redraw(made.mode === "plain" && plan && !dragging ? 1 : undefined);

  /** What each name and each note says, worked out again only when what's traced is something else. */
  let words = new Map<string, { text: string; after: string; off: boolean }>();
  let worded: unknown[] = [];
  const word = (told: SankeyOf) => {
    const about = [names, traced, model];
    if (about.every((each, index) => each === worded[index])) return;
    worded = about;
    const { network, drawn } = model!;
    words = new Map(names.map((name) => {
      const figures = figuresOf(told, name.place);
      return [network.ids[name.place], { text: name.text, after: saidAfter(name, figures, wide), off: traced ? !figures.value : sizeAt(network, drawn, name.place) <= 0 }];
    }));
    for (const { place, way } of notes) {
      const amount = traced ? Math.max(0, network.into[place].reduce((sum, band) => sum + traced!.amounts[band], 0) - network.out[place].reduce((sum, band) => sum + traced!.amounts[band], 0)) : endAt(network, model!.now, place);
      if (!traced || amount > traced.of * 1e-3) words.set(endId(network.ids[place]), { text: way ? told.say(amount) : told.ends(told.say(amount)), after: "", off: false });
    }
  };
  /** What's drawn from the left is there from the right when that's how it's read. */
  const mirror = (box: Box): Box => (turned && !upright ? { ...box, left: paper.width - box.right, right: paper.width - box.left } : box);
  const barOf = (bird: Bird) => ({ along: xOf(bird.now[2]), start: bird.now[0], size: bird.now[1] });
  const boxAt = (from: number, to: number, top: number, bottom: number) => mirror(upright ? { left: top, right: bottom, top: from, bottom: to } : { left: from, right: to, top, bottom });

  /** Puts the names and the buttons where everything is now. */
  const name = (told: SankeyOf) => {
    const quiet = still();
    boxes = [];
    if (!model || !plan) return labels.set([], quiet);
    word(told);
    const { network } = model;
    const said: Label[] = [];
    const put = (key: string, at: Box, align: Name["align"], kind: string) => {
      const box = mirror(at);
      const side = box === at || align === "middle" ? align : align === "start" ? "end" : "start";
      const { text, after } = words.get(key)!;
      said.push({ key, text, after, x: side === "end" ? box.right : side === "middle" ? (box.left + box.right) / 2 : box.left, y: box.top, align: side, kind });
      return box;
    };
    for (const each of names) {
      const id = network.ids[each.place];
      const bird = places.all.get(id);
      if (!bird) continue;
      const { off, after } = words.get(id)!;
      const amid = plan.layer[each.place] > 0 && plan.layer[each.place] < plan.layers - 1;
      const box = put(id, boxOfName(each, upright, barOf(bird)), each.align, `flow${each.rows === 1 ? " row" : ""}${amid ? " amid" : ""}${off ? " off" : ""}${id === pointed || told.tokens.has(id) ? " on" : ""}`);
      boxes.push({ id, place: each.place, box, off, told: Boolean(after) });
    }
    for (const note of notes) {
      const id = endId(network.ids[note.place]);
      const fade = fades.find((each) => each.id === id);
      const at = fade && words.has(id) && fadeAt(fade);
      if (!at) continue;
      const [x, y] = [at.x + note.along, at.top - plan.gaps[note.place] + note.across];
      const left = upright ? (note.align === "end" ? y - note.wide : y) : x;
      const top = upright ? x : y;
      boxes.push({ id, place: note.place, box: put(id, { left, right: left + note.wide, top, bottom: top + note.tall }, note.align, `flow leaves${id === pointed || told.tokens.has(id) ? " on" : ""}`), off: false, told: true });
    }
    labels.set(said, quiet);
    const columns = new Map<number, { button: HTMLElement; at: number }[]>();
    for (const button of root.querySelectorAll<HTMLElement>("[data-group]")) {
      const id = button.dataset.group!;
      const own = places.all.get(id);
      const members = own && !own.leaving ? [own] : (model.groups.get(id) ?? []).flatMap((member) => places.all.get(member) ?? []);
      button.style.visibility = members.length ? "visible" : "hidden";
      if (!members.length) continue;
      const [first, next] = members.toSorted((one, other) => one.now[0] - other.now[0]);
      const x = xOf(members[0].now[2]) + BAR / 2;
      // On the place itself while it's shut, and between the first two of its parts once it's open.
      const at = !next ? first.now[0] + first.now[1] / 2 : (first.now[0] + first.now[1] + next.now[0]) / 2;
      columns.set(x, [...(columns.get(x) ?? []), { button, at }]);
    }
    for (const [x, column] of columns) {
      column.sort((one, other) => one.at - other.at);
      const stand = spaced(column.map(({ at }) => at), APART);
      column.forEach(({ button }, index) => {
        const at = stand[index];
        // Not as a transform: that comes after it's made a little smaller under a press, and would be made smaller with it.
        const [left, top] = upright ? [at, x] : [turned ? paper.width - x : x, at];
        button.style.translate = `calc(${left.toFixed(1)}px - 50%) calc(${top.toFixed(1)}px - 50%)`;
        // It can be pressed a little beyond its edge, and no further than halfway to the next.
        const near = Math.min(at - (stand[index - 1] ?? -Infinity), (stand[index + 1] ?? Infinity) - at);
        button.style.setProperty("--beside", `${Math.min(99, (near - BUTTON) / 2).toFixed(1)}px`);
      });
    }
  };

  const over = (layer: Layer, elapsed: number) => {
    const told = latest();
    const { context, ratio, ink } = layer;
    if (!model || !plan) return publish(null), card.hide(), false;
    const was = asked;
    trace(told);
    if (was !== asked) name(told);
    floor.style.transition = still() ? "none" : "opacity 180ms ease-out";
    floor.style.opacity = traced && made.mode === "plain" ? "0.54" : "";
    publish(told);
    let moving = false;
    context.save();
    turn(layer);
    if (traced) {
      const all = Math.max(paper.width, paper.height) * 1.2;
      if (still() || pointed === null || spread.now[0] >= all) spread.now[0] = all;
      else {
        moving = settle(spread.now, [all], spread.speed, elapsed, 0.62, 1);
        context.beginPath();
        context.rect(spread.about - spread.now[0], -RIM * 2, spread.now[0] * 2, paper.room + RIM * 4);
        context.clip();
      }
      const { network } = model;
      const lit = ink.glow;
      for (const mark of traced.marks) {
        const color = ink(mark.token);
        const paper = mark.hatch ? hatching(context, color) : color;
        for (const band of order) {
          const [from, to] = [mark.from[band], mark.to[band]];
          if (!(to > from)) continue;
          const shape = shapeOf(keyOf(band), band);
          if (!shape) continue;
          context.beginPath();
          // What's there is seen, however little of it there is.
          const least = 0.8 / shape.width;
          paint(context, shape, from, Math.min(1, Math.max(to, from + least)));
          if (lit && mark.token !== "ink" && mark.alpha > 0.5) {
            context.globalAlpha = 0.16 * lit * shape.alpha;
            context.strokeStyle = color;
            context.lineWidth = 6;
            context.stroke();
          }
          context.globalAlpha = mark.alpha * shape.alpha;
          context.fillStyle = paper;
          context.fill();
          if (mark.alpha > 0.5 && (to - from) * shape.width > 3) {
            context.globalAlpha = 0.55 * shape.alpha;
            context.strokeStyle = ink("surface");
            context.lineWidth = 0.75;
            context.stroke();
          }
        }
        for (const fade of fades) {
          const [from, to] = [mark.above[fade.place], mark.below[fade.place]];
          const at = fade.out && to > from ? fadeAt(fade) : null;
          if (!at) continue;
          context.globalAlpha = mark.alpha * 0.9 * at.alpha;
          fadeOut(context, color, at, at.top + from * at.tall, Math.max(0.8, (to - from) * at.tall));
        }
        network.ids.forEach((id, place) => {
          const bird = places.all.get(id);
          const [top, bottom] = [mark.over[place], mark.under[place]];
          if (!bird || !(bottom > top)) return;
          context.globalAlpha = mark.token === "ink" ? 0.7 : Math.min(1, mark.alpha * 1.25);
          context.fillStyle = paper;
          box(context, ratio, xOf(bird.now[2]), bird.now[0] + top * bird.now[1], BAR, Math.max(1, (bottom - top) * bird.now[1]), bottom - top > 0.98 ? 2.5 : 0);
        });
      }
    }
    // A line from a thing to its name, when the name has had to step away.
    context.fillStyle = ink("ink-3");
    for (const { place, stem, of } of names) {
      const bird = stem && places.all.get(model.network.ids[place]);
      if (!bird) continue;
      const [x, y] = [xOf(bird.now[2]), bird.now[0] + of * bird.now[1]];
      const [left, top] = [crisp(x + Math.min(stem[0], stem[2]), ratio), crisp(y + Math.min(stem[1], stem[3]), ratio)];
      context.globalAlpha = 0.55 * bird.now[3];
      context.fillRect(left, top, Math.max(1 / ratio, Math.abs(stem[2] - stem[0])), Math.max(1 / ratio, Math.abs(stem[3] - stem[1])));
    }
    context.globalAlpha = 1;
    // What's pointed at from the keyboard has the ring of what has the focus.
    const here = keyed ? partOf(model, pointed) : null;
    if (here) {
      context.strokeStyle = ink("focus");
      context.lineWidth = 2;
      context.beginPath();
      if ("band" in here) {
        const shape = shapeOf(keyOf(here.band), here.band);
        const air = shape && 2.5 / shape.width;
        if (shape) paint(context, shape, -air!, 1 + air!);
      } else if ("place" in here) {
        const bird = places.all.get(model.network.ids[here.place]);
        if (bird) context.roundRect(xOf(bird.now[2]) - 3, bird.now[0] - 3, BAR + 6, bird.now[1] + 6, 5);
      } else {
        const fade = fades.find(({ place, out }) => out && place === here.end);
        const at = fade && fadeAt(fade);
        if (at) context.roundRect(at.x + 2, at.top - 3, at.reach, Math.max(at.tall, 1) + 6, 5);
      }
      context.stroke();
    }
    context.restore();
    tell();
    return moving;
  };

  /* ---- What's said of it ---- */

  const factsOf = (told: SankeyOf): SankeyFacts | null => {
    const part = model && !dragging ? partOf(model, pointed) : null;
    if (!part || !model) return null;
    const { network, now, then, names: called, whole, ever } = model;
    const amount = amountIn(network, now, part);
    const ties = keptOf(told).flatMap(({ id, part: kept, token }): SankeyTie[] => {
      if (id === pointed) return [];
      const all = amountIn(network, now, kept);
      const common = amountIn(network, through(network, through(network, now, kept), part), part);
      return [{ id, name: nameOf(model!, kept), token, amount: common, share: all ? common / all : 0 }];
    });
    const mix = (traced?.mix ?? []).flatMap((some, index): SankeyMix[] => {
      const { token, places } = made.hues![index];
      const much = amountIn(network, some, part);
      return much > amount * 1e-3 ? [{ name: places.length === 1 ? called[places[0]] : told.others(places.length), token, amount: much, share: amount ? much / amount : 0 }] : [];
    }).sort((one, other) => other.amount - one.amount);
    const about = { mix: mix.length > 1 ? mix : [], id: pointed!, amount, then: then ? amountIn(network, then, part) : null, ties, news };
    if ("band" in part) {
      const { band } = part;
      const [from, to] = [network.from[band], network.to[band]];
      return { ...about, kind: "band", share: whole ? everThrough(network, now, part) / whole : 0, from: called[from], to: called[to], ofFrom: network.went[from] ? amount / network.went[from] : 0, ofTo: network.came[to] ? amount / network.came[to] : 0, back: network.back[band] === 1 };
    }
    if ("end" in part) return { ...about, kind: "end", share: whole ? amount / whole : 0, name: called[part.end], ofPlace: network.came[part.end] ? amount / network.came[part.end] : 0 };
    const { place } = part;
    const rows = (list: readonly number[], other: ArrayLike<number>) => list.map((band): SankeyRow => ({ id: network.ids[other[band]], name: called[other[band]], amount: now[band], share: amount ? now[band] / amount : 0, then: then ? then[band] : null })).filter((row) => row.amount || row.then).sort((one, other) => other.amount - one.amount);
    const [into, out] = [rows(network.into[place], network.from), rows(network.out[place], network.to)];
    const written = new Set(boxes.flatMap(({ id, told }) => (told ? [id] : [])));
    return {
      ...about, kind: "place", name: called[place], share: whole ? ever[place] / whole : 0, into, out, told: [...into, ...out].every(({ id }) => id === pointed || written.has(id)),
      ends: then ? 0 : endAt(network, now, place), once: ever[place] < amount * 0.996 ? ever[place] : null,
    };
  };
  let published: unknown[] = [];
  const publish = (told: SankeyOf | null) => {
    const about = told ? [asked, model, names, keyed, news, dragging] : [null];
    if (about.every((each, index) => each === published[index]) && about.length === published.length) return;
    published = about;
    const next = told && factsOf(told);
    const key = next ? `${keyed}|${JSON.stringify(next)}` : "";
    if (key === known) return;
    known = key;
    facts = next;
    listeners.forEach((listener) => listener());
  };
  /** The card stands beside what it's about, and on nothing that belongs to it. Looked for once for each thing, or it would run about under a hand. */
  let rested = 0;
  let seated = "";
  const tell = () => {
    const part = model && facts ? partOf(model, pointed) : null;
    if (!part || !model) {
      seated = "";
      return card.hide();
    }
    const now = `${known}|${rested}|${paper.width}|${paper.height}`;
    if (now === seated) return;
    const { network } = model;
    let about: Box;
    if ("band" in part) {
      const shape = shapeOf(keyOf(part.band), part.band);
      if (!shape) return card.hide();
      const x = hand ? along(hand) : shape.round ? (shape.round.left + shape.round.right) / 2 : (shape.bends![0].x0 + shape.bends![shape.bends!.length - 1].x1) / 2;
      const y = heightAt(shape, x);
      about = boxAt(x - 5, x + 5, y - shape.width / 2, y + shape.width / 2);
    } else if ("end" in part) {
      const fade = fades.find(({ place, out }) => out && place === part.end);
      const at = fade && fadeAt(fade);
      if (!at) return card.hide();
      about = boxAt(at.x, at.x + at.reach, at.top, at.top + at.tall);
    } else {
      const bar = places.all.get(network.ids[part.place]);
      if (!bar) return card.hide();
      about = boxAt(xOf(bar.now[2]), xOf(bar.now[2]) + BAR, bar.now[0], bar.now[0] + bar.now[1]);
    }
    seated = now;
    const wide = traced!.amounts;
    // The names of all it's about are part of the answer, with their figures. So are the bars, a little less.
    const never = [about, ...boxes.filter(({ off }) => !off).map(({ box }) => box)];
    if (hand) never.push(hand.touch ? { left: hand.x - 28, right: hand.x + 28, top: hand.y - 34, bottom: hand.y + 28 } : { left: hand.x - 6, right: hand.x + 14, top: hand.y - 6, bottom: hand.y + 20 });
    const rather = network.ids.flatMap((id, place) => {
      const bird = places.all.get(id);
      return bird && sizeAt(network, wide, place) > traced!.of * 1e-6 ? [boxAt(xOf(bird.now[2]), xOf(bird.now[2]) + BAR, bird.now[0], bird.now[0] + bird.now[1])] : [];
    });
    card.place({ about, never, rather, width: paper.width, height: paper.height });
  };

  /* ---- In the hand ---- */

  /** Where the middle of a band is, across, at a place along it. */
  const heightAt = (shape: Shape, x: number) => {
    if (shape.round) return shape.round.lane;
    const bend = shape.bends!.find((each) => x <= each.x1) ?? shape.bends![shape.bends!.length - 1];
    return middleAt(bend, x).y;
  };
  /** What's under a hand: a place by itself or by its name, what ends there, or the band that's nearest. */
  const partAt = (spot: Spot): string | null => {
    if (!model || !plan) return null;
    const [x, y] = [along(spot), across(spot)];
    const slack = spot.touch ? 14 : 5;
    const { network } = model;
    const named = boxes.find(({ box }) => spot.x >= box.left - 3 && spot.x <= box.right + 3 && spot.y >= box.top && spot.y <= box.bottom);
    let [best, near] = [null as string | null, Number.POSITIVE_INFINITY];
    for (const [id, bird] of places.all) {
      if (bird.leaving) continue;
      const at = xOf(bird.now[2]);
      const beside = Math.max(at - x, x - at - BAR, 0);
      const past = Math.max(bird.now[0] - y, y - bird.now[0] - bird.now[1], 0);
      if (beside > slack || past > slack || beside + past > near) continue;
      [best, near] = [id, beside + past];
    }
    if (best && near < 2) return best;
    if (named) return named.id;
    for (const fade of fades) {
      const at = fade.out ? fadeAt(fade) : null;
      if (at && x >= at.x && x <= at.x + at.reach && y >= at.top - 2 && y <= at.top + at.tall + 2) return fade.id;
    }
    if (best) return best;
    // Thin ones are drawn over wide ones, so they're also asked first. Of the hundreds there are, only those that pass here.
    const gap = ((x - paper.first) / Math.max(1, paper.last - paper.first)) * (plan.layers - 1);
    for (let index = order.length - 1; index >= 0; index -= 1) {
      const band = order[index];
      if (!network.back[band] && (plan.layer[network.from[band]] > gap + 0.2 || plan.layer[network.to[band]] < gap - 0.2)) continue;
      const shape = shapeOf(keyOf(band), band);
      if (!shape || !model.drawn[band]) continue;
      let away = Number.POSITIVE_INFINITY;
      if (shape.round) away = awayFrom(shape.round, x, y);
      else if (x >= shape.bends![0].x0 && x <= shape.bends![shape.bends!.length - 1].x1) {
        const bend = shape.bends!.find((each) => x <= each.x1)!;
        const { y: middle, slope } = middleAt(bend, x);
        away = Math.abs(y - middle) * Math.cos(slope);
      }
      const over = Math.max(0, away - shape.width / 2);
      if (over > (spot.touch ? 10 : 3) || over >= near) continue;
      [best, near] = [bandId(network.ids[network.from[band]], network.ids[network.to[band]]), over];
      if (!over) break;
    }
    return best;
  };
  const point = (id: string | null, about?: number) => {
    if (id === pointed) return;
    pointed = id;
    news = undefined;
    const part = model && partOf(model, id);
    if (part) {
      const bird = "band" in part ? null : places.all.get(model!.network.ids["place" in part ? part.place : part.end]);
      const shape = "band" in part && about === undefined ? shapeOf(keyOf(part.band), part.band) : null;
      spread.about = bird ? xOf(bird.now[2]) + BAR / 2 : (about ?? shape?.bends?.[0].x0 ?? shape?.round?.x0 ?? 0);
      spread.now[0] = Math.max(paper.width, paper.height) * 0.12;
      spread.speed[0] = 0;
    }
    again();
  };
  /** The one in the hand is where the hand is. */
  const hold = () => {
    const bird = dragging && places.all.get(dragging.id);
    if (!bird || !model || !plan) return;
    const was = bird.now[0];
    const now = dragging!.middle - bird.now[1] / 2;
    bird.now[0] = now;
    bird.speed[0] = 0;
    const place = model.network.at.get(dragging!.id)!;
    // Its bands are held by it, and don't come after.
    for (const [list, end] of [[model.network.out[place], 0], [model.network.into[place], 1]] as const)
      for (const band of list) {
        const mine = bands.all.get(keyOf(band));
        if (!mine) continue;
        const inside = mine.goal[end] - bird.goal[0];
        mine.now[end] += now - was;
        mine.now[end] += (now + inside - mine.now[end]) * 0.35;
        mine.speed[end] = 0;
      }
  };
  const take = (id: string) => {
    const bird = places.all.get(id)!;
    const middle = bird.now[0] + bird.now[1] / 2;
    dragging = { id, from: plan!, middle, first: middle };
  };
  const move = (middle: number) => {
    if (!dragging || !model) return;
    dragging.middle = between(middle, 0, paper.room);
    plan = dragging.from.move(model.network.at.get(dragging.id)!, dragging.middle);
    shift(plan);
    stage.redraw();
  };
  const drop = () => {
    if (!dragging || !plan || !model) return;
    // A hand that shook a little has moved nothing.
    if (Math.abs(dragging.middle - dragging.first) > 4) {
      const place = model.network.at.get(dragging.id)!;
      shift((plan = dragging.from.move(place, dragging.middle, true)));
      put.set(dragging.id, (plan.start[place] + plan.size[place] / 2) / paper.room);
      memory = plan.memory;
      latest().onMoved(true);
    } else shift((plan = dragging.from));
    dragging = null;
    stage.redraw();
  };

  const stage = createStage(parts.picture, [base, over], {
    sharp: 2,
    onSize() {
      turned = getComputedStyle(root).direction === "rtl";
      quick = true;
      margins = { before: 0, after: 0 };
      measured = [];
    },
  });
  const floor = parts.picture.querySelector("canvas")!;
  let pressed = { id: null as string | null, at: 0 };
  let tapped: string | null = null;
  const spotIn = (event: PointerEvent): Spot => {
    const box = root.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top, touch: event.pointerType === "touch" };
  };
  const pull = (from: Spot, to: Spot, done: boolean) => {
    hand = to;
    if (!dragging && !done && plan && model && pressed.id !== null && places.all.has(pressed.id)) {
      take(pressed.id);
      pressed.at = dragging!.middle;
      root.dataset.held = "";
    }
    if (!dragging) return;
    move(pressed.at + across(to) - across(from));
    if (!done) return;
    delete root.dataset.held;
    drop();
  };
  /** A group's button stands on its bar, and on a low one there's nothing else to take it by. So it's pulled by that too. */
  let grip: Spot | null = null;
  const down = (event: PointerEvent) => {
    const group = (event.target as Element).closest<HTMLElement>("[data-group]")?.dataset.group;
    const spot = spotIn(event);
    pressed = { id: group ?? partAt(spot), at: 0 };
    grip = group && !spot.touch && event.button === 0 && model?.network.at.has(group) ? spot : null;
  };
  const pulled = (event: PointerEvent) => {
    if (!grip) return;
    const spot = spotIn(event);
    if (!(event.buttons & 1)) grip = null;
    else if (dragging || Math.hypot(spot.x - grip.x, spot.y - grip.y) > 5) {
      if (!dragging) (event.target as Element).closest("[data-group]")?.setPointerCapture(event.pointerId);
      pull(grip, spot, false);
    }
  };
  const up = (event: PointerEvent) => {
    if (!grip) return;
    if (dragging) {
      pull(grip, spotIn(event), true);
      // It was moved and not pressed.
      const swallow = (click: Event) => click.stopPropagation();
      root.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => root.removeEventListener("click", swallow, true));
    }
    grip = null;
  };
  root.addEventListener("pointerdown", down, { passive: true });
  root.addEventListener("pointermove", pulled, { passive: true });
  root.addEventListener("pointerup", up, { passive: true });
  root.addEventListener("pointercancel", up, { passive: true });
  const detach = attachHands(root, {
    // A finger that sets off is on its way through the page, whichever way the flow goes. One that has rested on a place first means that place.
    drag: (event, rested) => (pressed.id !== null && model?.network.at.has(pressed.id) && (event.pointerType !== "touch" || rested) ? "stretch" : "read"),
    onRead(spot) {
      if (dragging) return;
      hand = spot;
      if (!spot && keyed) return;
      keyed = false;
      walk = null;
      point(spot && partAt(spot), spot ? along(spot) : undefined);
      stage.redraw(1);
    },
    onStretch: pull,
    onTap(spot) {
      const id = partAt(spot);
      // A finger reads first. The same thing touched again is meant.
      const again = !spot.touch || id === tapped;
      tapped = id;
      if (!again) return;
      if (id === null) latest().onClear(true);
      else latest().onKeep(id);
    },
    onBack() {
      const id = pointed;
      if (id !== null && model?.groups.has(id)) latest().onOpen(id);
      // Touched twice in a row, it's meant just as much.
      else if (id !== null && hand?.touch) latest().onKeep((tapped = id));
    },
  });

  return {
    redraw(anew = false) {
      if (anew) {
        // Something else altogether is there at once, and remembers nothing.
        quick = true;
        memory = null;
        put.clear();
        margins = { before: 0, after: 0 };
        measured = [];
        asked = planned = "";
      }
      stage.redraw();
    },
    get facts() { return facts; },
    get keyed() { return keyed; },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    point(id) {
      if (dragging) return;
      hand = null;
      keyed = false;
      walk = null;
      point(id);
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      walk = null;
      point(null);
      stage.redraw(1);
    },
    arrange() {
      put.clear();
      memory = null;
      planned = "";
      latest().onMoved(false);
      stage.redraw();
    },
    key(event) {
      if (!model || !plan || event.ctrlKey || event.metaKey) return false;
      const { network } = model;
      const current = plan;
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const go = (id: string | null) => {
        keyed = true;
        hand = null;
        point(id);
        stage.redraw(1);
        return took();
      };
      if (event.key === "Escape") {
        walk = null;
        if (pointed !== null && keyed) return go(null);
        return latest().onClear(false) ? took() : false;
      }
      if (event.key === "Enter" && pointed !== null) {
        const { kept } = latest();
        if (kept.includes(pointed)) news = { kind: "let go" };
        else if (kept.length < KINDS) news = { kind: "kept" };
        keyed = true;
        latest().onKeep(pointed);
        stage.redraw(1);
        return took();
      }
      if (event.key === " " && pointed !== null && model.kin(pointed).length) {
        const group = model.groups.has(pointed) ? pointed : model.kin(pointed)[0];
        news = model.open.includes(group) ? { kind: "closed" } : { kind: "opened", count: model.groups.get(group)!.length };
        keyed = true;
        latest().onOpen(group);
        return took();
      }
      const arrow = { ArrowRight: turned ? "back" : "on", ArrowLeft: turned ? "on" : "back", ArrowDown: "next", ArrowUp: "before" }[event.key];
      const way = upright ? { ArrowDown: "on", ArrowUp: "back", ArrowRight: "next", ArrowLeft: "before" }[event.key] : arrow;
      const row = (layer: number) => network.ids.map((_, place) => place).filter((place) => current.layer[place] === layer).sort((one, other) => current.start[one] - current.start[other]);
      const largest = (list: readonly number[]) => list.reduce((best, place) => (network.size[place] > network.size[best] ? place : best), list[0]);
      const part = partOf(model, pointed);
      const at = part ? ("place" in part ? part.place : "end" in part ? part.end : (walk && network.at.get(walk.id)) ?? network.from[part.band]) : -1;
      if (event.altKey) {
        if ((way !== "next" && way !== "before") || at < 0) return false;
        take(network.ids[at]);
        move(plan.start[at] + plan.size[at] / 2 + (way === "next" ? 16 : -16));
        drop();
        return took();
      }
      if (event.key === "Home" || event.key === "End") {
        walk = null;
        return go(network.ids[largest(row(event.key === "Home" ? 0 : plan.layers - 1))]);
      }
      if (!way) return false;
      if (at < 0) return go(network.ids[largest(row(way === "back" ? plan.layers - 1 : 0))]);
      /** What leaves a place or comes to it, from its one edge to the other, and what goes no further among it. */
      const fan = (place: number, side: "out" | "into") => {
        const spots = side === "out" ? current.leaves : current.arrives;
        const all = (side === "out" ? network.out : network.into)[place].filter((band) => model!.drawn[band] > 0).map((band) => ({ id: bandId(network.ids[network.from[band]], network.ids[network.to[band]]), at: spots[band], much: model!.drawn[band] }));
        const fade = side === "out" ? fades.find((each) => each.out && each.place === place) : undefined;
        if (fade) all.push({ id: fade.id, at: current.start[place] + current.gaps[place] + fade.tall / 2, much: fade.tall / current.scale });
        return all.sort((one, other) => one.at - other.at);
      };
      if (part && !("place" in part)) {
        const side = walk?.side ?? "out";
        if (way === "next" || way === "before") {
          const all = fan(at, side);
          return go(all[between(all.findIndex(({ id }) => id === pointed) + (way === "next" ? 1 : -1), 0, all.length - 1)].id);
        }
        const to = "end" in part ? (way === "back" ? part.end : -1) : (way === "on" ? network.to : network.from)[part.band];
        if (to < 0) return took();
        walk = null;
        return go(network.ids[to]);
      }
      if (way === "next" || way === "before") {
        const all = row(plan.layer[at]);
        return go(network.ids[all[between(all.indexOf(at) + (way === "next" ? 1 : -1), 0, all.length - 1)]]);
      }
      // Along the widest band there is, and from there through the others beside it.
      const side = way === "on" ? "out" : "into";
      const all = fan(at, side);
      if (!all.length) return go(network.ids[at]);
      walk = { id: network.ids[at], side };
      return go(all.reduce((best, each) => (each.much > best.much ? each : best)).id);
    },
    stop() {
      detach();
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", pulled);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
