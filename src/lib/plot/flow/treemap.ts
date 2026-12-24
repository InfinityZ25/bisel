import { still } from "../../flip.js";
import { between } from "../../steps.js";

import { createCard } from "../card.js";
import { teller, type Parts, type Works, RIM } from "../dense/stand.js";
import { attachHands, type Spot } from "../hands.js";
import { forcedColors, RAMP, rampColor, rampTable, type Ink } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp } from "../scale.js";
import { createStage, type Layer } from "../stage.js";

import { settle } from "./flock.js";
import { inksOn, light } from "./legible.js";
import { BARE, camera, HIDDEN, NAMED, TILE, tilesOf, type Among, type Box, type TileMemory, type Tiles, type Tree } from "./tiles.js";
import { fitted, letters, widthOf } from "../widths.js";
import { broken } from "./words.js";

/*
 * The works of a Treemap. Whichever part fills it, all the others are still
 * somewhere: stepping into one, it grows out of where it stands until it fills
 * the frame, and takes everything round it along and out of sight.
 */

export type TreemapOf = {
  tree: Tree | null;
  /** The one that fills it all, by id. */
  root: string;
  /** From a second figure to where it is on the ramp, from 0 to 1. null without one. */
  shade: { split: boolean; share: (value: number) => number } | null;
  /** How much of each is among the colours that are looked at. null when that's all of them. */
  among: Among | null;
  /** What's written under a name. */
  figure: (index: number) => string;
  onRoot: (id: string) => void;
  onPick?: (id: string) => void;
  /** Escape, with nothing left to step out of. False when there was nothing to let go of either. */
  onClear: () => boolean;
};
/** One it's in: its name, how much of it this one is, and how that has done. */
export type TreemapWay = { name: string; share: number; shade: number | null; gained: number | null };
export type TreemapFacts = {
  id: string;
  name: string;
  value: number;
  /** Of what fills the frame. */
  share: number;
  /** Whatever it's in between the frame and itself, the outermost first. */
  way: TreemapWay[];
  shade: number | null;
  /** How much of its size is new, and the same of what fills the frame. */
  gained: number | null;
  whole: { shade: number | null; gained: number | null };
  /** How much of it is among the colours that are looked at, and how many. null when nobody asked. */
  among: { value: number; inside: number } | null;
  /** How many it has in it, if it has any. */
  inside: number;
  /** What a press would step into, by name. */
  into: string | null;
};
export type Treemap = Works<TreemapFacts> & { readonly keyed: boolean; leave: () => void };

/** Of each one: where it is, how large, how much it's there, its place on the ramp and how much it's one tile. The last three in hundredths, so one measure of near enough does for all. */
const EACH = 7;
const PACE = 0.52;
export const HEAD = 19;
/** More names than this and nobody reads any. */
const NAMES = 180;
const TINY = { name: "500 11px", figure: "400 11px", line: 14, under: 13 };
const SMALL = { name: "500 12px", figure: "400 11px", line: 16, under: 14 };
const LARGE = { name: "500 15px", figure: "400 13px", line: 20, under: 18 };
/** How far from its edges a tile's words are. */
const [ASIDE, OVER] = [5, 4];

/** In less than this no name that's been cut short says anything. */
const CUT = 40;

/** How wide words are in a font, and as many of them as go in so many pixels. */
export type Ruler = { wide: (text: string, font: string) => number; cut: (text: string, font: string, room: number) => string };
export type Naming = { index: number; text: string; after: string; size: "tiny" | "small" | "large"; head: boolean; wide: number; tall: number };
/**
 * The names there's room for, those of the largest first. Over its parts one is
 * cut short sooner than left out, since those are nowhere without it. On a tile
 * it's whole, or its shorter name, or none.
 */
export function namingOf(tree: Tree, root: number, { boxes, state }: Tiles, figure: (index: number) => string, { wide, cut }: Ruler): Naming[] {
  const all: Naming[] = [];
  const shown = tree.ids.map((_, index) => index).filter((index) => index !== root && state[index] !== HIDDEN && state[index] !== BARE && boxes[index * 4 + 2] > 22 && boxes[index * 4 + 3] > 17);
  shown.sort((one, other) => Number(state[other] === NAMED) - Number(state[one] === NAMED) || boxes[other * 4 + 2] * boxes[other * 4 + 3] - boxes[one * 4 + 2] * boxes[one * 4 + 3]);
  for (const index of shown) {
    if (all.length >= NAMES) break;
    const [w, h] = [boxes[index * 4 + 2], boxes[index * 4 + 3]];
    const [name, short] = [tree.names[index], tree.shorts[index]];
    const after = figure(index);
    if (state[index] === NAMED) {
      const room = w - 10;
      const text = wide(name, SMALL.name) <= room ? name : short && wide(short, SMALL.name) <= room ? short : cut(name, SMALL.name, room);
      if (!text) continue;
      const [alone, both] = [wide(text, SMALL.name), wide(text, SMALL.name) + 5 + wide(after, SMALL.figure)];
      const fits = after && both <= room;
      all.push({ index, text, after: fits ? after : "", size: "small", head: true, wide: fits ? both : alone, tall: HEAD });
      continue;
    }
    const room = w - ASIDE - 3;
    const write = (name: string, size: typeof SMALL, called: Naming["size"]): Naming | null => {
      const whole = wide(name, size.name) <= room ? name : broken(name, (text) => wide(text, size.name), room, 3);
      if (!whole) return null;
      const lines = whole.split("\n");
      const tall = lines.length * size.line + OVER * 2 - 2;
      if (tall > h) return null;
      const under = after && tall + size.under <= h && wide(after, size.figure) <= room ? after : "";
      return { index, text: whole, after: under, size: called, head: false, wide: Math.max(...lines.map((line) => wide(line, size.name)), under ? wide(under, size.figure) : 0), tall: tall + (under ? size.under : 0) };
    };
    const either = (name: string) => (w > 104 && h > 62 ? write(name, LARGE, "large") : null) ?? write(name, SMALL, "small") ?? write(name, TINY, "tiny");
    // With its figure, if either has room for that.
    let found = either(name);
    if (short && !(found?.after || !after)) {
      const other = either(short);
      if (!found || other?.after) found = other;
    }
    if (found) all.push(found);
  }
  return all;
}

/** So faint is a tile that isn't among the colours that are looked at. */
const FAINT = 0.06;
/** So many levels have a floor of their own. */
const FLOORS = 4;

export function createTreemap(parts: Parts, latest: () => TreemapOf): Treemap {
  const { root } = parts;
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<TreemapFacts>();
  let tree: Tree | null = null;
  let top = 0;
  let tiles: Tiles | null = null;
  let memory: TileMemory | null = null;
  let planned = "";
  let shading: TreemapOf["shade"] = null;
  /** The colours that are looked at, or were a moment ago, and how far the others have stepped back. */
  let among: Among | null = null;
  const [faint, fainter, fading] = [new Float64Array(1), new Float64Array(1), new Float64Array(1)];
  /** Everybody who's drawn: by number, those who are leaving included, and where they are in the row of figures. */
  let cast: number[] = [];
  let place = new Map<number, number>();
  let [now, goal, speed] = [new Float64Array(0), new Float64Array(0), new Float64Array(0)];
  let going = new Set<number>();
  let naming: Naming[] = [];
  let size = { width: 0, height: 0 };
  let mirrored = false;
  let quick = true;
  let moving = false;
  let pointed: string | null = null;
  let keyed = false;
  let hand: Spot | null = null;
  let touched: string | null = null;
  /** Which it was among them all before a step, for the keyboard to go on from there. */
  let after: string | null = null;
  let table: { of: string; colors: Uint8ClampedArray; words: string[] } | null = null;

  const boxNow = (index: number): Box | null => {
    const at = place.get(index);
    return at === undefined ? null : { x: now[at], y: now[at + 1], w: now[at + 2], h: now[at + 3] };
  };
  /** Itself, or whichever it's in that can be seen. */
  const seen = (index: number, by: (index: number) => boolean) => {
    let at = index;
    while (at > 0 && !by(at)) at = tree!.parent[at];
    return at;
  };
  const isIn = (index: number, other: number) => {
    for (let at = index; at >= 0; at = tree!.parent[at]) if (at === other) return true;
    return false;
  };
  /** The one of those directly in the frame that this one is, or is in. */
  const branch = (index: number) => {
    let at = index;
    while (at > 0 && tree!.parent[at] !== top) at = tree!.parent[at];
    return at > 0 ? at : index;
  };

  const arrange = (ask: TreemapOf, family: string) => {
    const next = ask.tree;
    const { width, height } = size;
    if (!next || !next.value[0]) {
      tree = tiles = null;
      cast = [];
      place.clear();
      naming = [];
      return;
    }
    const ruler: Ruler = { wide: (text, font) => widthOf(`${font} ${family}`, text), cut: (text, font, room) => (room < CUT ? "" : fitted(`${font} ${family}`, text, room)) };
    const was = { tree, top, cast, now, speed, place, going };
    const at = next.at.get(ask.root) ?? 0;
    const made = tilesOf({ tree: next, root: at, width, height, memory, head: HEAD, mirrored });
    memory = made.memory;
    // By name, whoever was there before.
    const old = new Map<number, number>();
    if (was.tree)
      for (const index of was.cast) {
        const same = was.tree === next ? index : next.at.get(was.tree.ids[index]);
        if (same !== undefined && !was.going.has(index)) old.set(same, was.place.get(index)!);
      }
    const oldTop = was.tree ? (was.tree === next ? was.top : (next.at.get(was.tree.ids[was.top]) ?? 0)) : at;
    [tree, top, tiles] = [next, at, made];
    // The deeper of the two frames is what grows, or shrinks back to its place.
    const full = { x: 0, y: 0, w: width, h: height };
    let [from, to] = [full, full];
    const deep = isIn(at, oldTop) ? at : isIn(oldTop, at) ? oldTop : -1;
    if (deep >= 0 && at !== oldTop) {
      const before = seen(deep, (index) => old.has(index));
      const later = seen(deep, (index) => made.state[index] !== HIDDEN);
      const start = old.get(before);
      if (start !== undefined) from = { x: was.now[start], y: was.now[start + 1], w: was.now[start + 2], h: was.now[start + 3] };
      to = { x: made.boxes[later * 4], y: made.boxes[later * 4 + 1], w: made.boxes[later * 4 + 2], h: made.boxes[later * 4 + 3] };
    }
    const [ahead, back] = [camera(from, to), camera(to, from)];
    const all = new Set<number>(old.keys());
    next.ids.forEach((_, index) => made.state[index] !== HIDDEN && all.add(index));
    cast = [...all].sort((one, other) => one - other);
    place = new Map(cast.map((index, order) => [index, order * EACH]));
    [now, goal, speed, going] = [new Float64Array(cast.length * EACH), new Float64Array(cast.length * EACH), new Float64Array(cast.length * EACH), new Set()];
    const colored = (index: number) => {
      const shade = next.shade[index];
      return ask.shade && shade === shade ? between(ask.shade.share(shade), 0, 1) * 100 : -100;
    };
    for (const index of cast) {
      const spot = place.get(index)!;
      const known = old.get(index);
      const state = made.state[index];
      const box = { x: made.boxes[index * 4], y: made.boxes[index * 4 + 1], w: made.boxes[index * 4 + 2], h: made.boxes[index * 4 + 3] };
      const figures = [index === at ? 0 : 100, colored(index), state === TILE ? 100 : 0];
      if (known !== undefined) {
        now.set(was.now.subarray(known, known + EACH), spot);
        speed.set(was.speed.subarray(known, known + EACH), spot);
      } else {
        const start = back(box);
        now.set([start.x, start.y, start.w, start.h, 0, figures[1], figures[2]], spot);
      }
      if (state === HIDDEN) {
        going.add(index);
        const end = ahead({ x: now[spot], y: now[spot + 1], w: now[spot + 2], h: now[spot + 3] });
        goal.set([end.x, end.y, end.w, end.h, 0, now[spot + 5], now[spot + 6]], spot);
      } else goal.set([box.x, box.y, box.w, box.h, ...figures], spot);
      // From no colour to one there's nothing in between.
      if (now[spot + 5] < 0 !== goal[spot + 5] < 0) now[spot + 5] = goal[spot + 5];
    }
    naming = namingOf(next, at, made, ask.figure, ruler);
    if (after !== null) {
      pointed = keyed ? after : null;
      after = null;
    }
    if (pointed !== null && !(made.state[next.at.get(pointed) ?? 0] && isIn(next.at.get(pointed)!, at))) pointed = null;
  };

  /** The colours there are, and the words that can be read on each. */
  const colors = (ink: Ink, split: boolean) => {
    const of = `${split}|${ink("split-1")}|${ink("split-4")}|${ink("ramp-1")}|${ink("ramp-7")}|${ink("ink")}|${ink("surface")}`;
    if (table?.of === of) return table;
    const list = rampTable(ink, split ? "split" : "ramp");
    const { on } = inksOn(ink);
    return (table = { of, colors: list, words: Array.from({ length: RAMP }, (_, index) => on(light(list.subarray(index * 3, index * 3 + 3)))) });
  };

  const base = (layer: Layer, elapsed: number) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 };
    const plan = `${size.width}|${size.height}|${ask.root}|${ask.shade?.split}|${letters()}`;
    if (ask.tree !== tree || plan !== planned || ask.shade !== shading) {
      if (planned.split("|", 2).join() !== plan.split("|", 2).join()) quick = true;
      [planned, shading] = [plan, ask.shade];
      arrange(ask, ink.family);
    }
    root.toggleAttribute("data-awake", true);
    if (quick || still()) {
      now.set(goal);
      speed.fill(0);
      moving = false;
    } else moving = settle(now, goal, speed, elapsed, PACE, 0.06);
    // A colour that's taken away is gone at once under the hand, and only the first and the last of it are eased.
    if (ask.among) among = ask.among;
    fainter[0] = ask.among ? 100 : 0;
    if (quick || still()) faint.set(fainter);
    const dimming = settle(faint, fainter, fading, elapsed, 0.24, 0.5);
    if (!ask.among && !dimming) among = null;
    const [away, looked] = [faint[0] / 100, among?.value.length === ask.tree?.value.length ? among : null];
    if (!moving && going.size) {
      cast = cast.filter((index) => !going.has(index));
      const kept = cast.map((index) => place.get(index)!);
      [now, goal, speed] = [now, goal, speed].map((list) => Float64Array.from(kept.flatMap((spot) => [...list.subarray(spot, spot + EACH)])));
      place = new Map(cast.map((index, order) => [index, order * EACH]));
      going.clear();
    }
    quick = false;
    if (!tree) {
      labels.set([], still());
      stage.redraw(1);
      return false;
    }
    const plain = forcedColors();
    const palette = colors(ink, ask.shade?.split ?? false);
    const { width, height } = size;
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    context.beginPath();
    context.rect(0, 0, width, height);
    context.clip();
    const sharp = (value: number) => (moving ? value : crisp(value, ratio));
    // All of a colour one after another. The small ones are plain rectangles: a path of thousands takes the browser twice as long.
    type Heap = { path: Path2D; small: number[] };
    const [heaps, back] = [new Map<number, Heap>(), new Map<number, Heap>()];
    const heapOf = (some: Map<number, Heap>, heap: number) => {
      let all = some.get(heap);
      if (!all) some.set(heap, (all = { path: new Path2D(), small: [] }));
      return all;
    };
    const tile = (path: Path2D | CanvasRenderingContext2D, small: number[] | null, x: number, y: number, w: number, h: number) => {
      const gap = Math.min(0.5, w * 0.12, h * 0.12);
      const [left, top, right, bottom] = [sharp(x + gap), sharp(y + gap), sharp(x + w - gap), sharp(y + h - gap)];
      if (right - left < 0.1 || bottom - top < 0.1) return;
      if (right - left > 14 && bottom - top > 14) path.roundRect(left, top, right - left, bottom - top, 2.5);
      else if (small) small.push(left, top, right - left, bottom - top);
      else path.rect(left, top, right - left, bottom - top);
    };
    const colorOf = (heap: number) => (heap < 0 ? ink("ink") : rampColor(palette.colors, heap / (HEAPS - 1)));
    for (let order = 0; order < cast.length; order += 1) {
      const spot = order * EACH;
      const [x, y, w, h, there, shade, one] = [now[spot], now[spot + 1], now[spot + 2], now[spot + 3], now[spot + 4] / 100, now[spot + 5], now[spot + 6] / 100];
      if (there < 0.01 || w < 0.05 || h < 0.05 || x > width || y > height || x + w < 0 || y + h < 0) continue;
      if (one < 0.99 && tree.depth[cast[order]] - tree.depth[top] <= FLOORS) {
        // The floor its parts stand on. One on another they get darker, so it's only the first few.
        context.globalAlpha = there * (1 - one) * (plain ? 0.12 : 0.055);
        context.fillStyle = ink("ink");
        context.beginPath();
        context.roundRect(sharp(x + 1), sharp(y + 1), Math.max(0, sharp(x + w - 1) - sharp(x + 1)), Math.max(0, sharp(y + h - 1) - sharp(y + 1)), Math.min(5, w * 0.1, h * 0.1));
        context.fill();
      }
      if (one < 0.01) continue;
      const heap = shade < 0 ? -1 : Math.round((shade / 100) * (HEAPS - 1));
      const out = looked !== null && looked.value[cast[order]] < tree.value[cast[order]] / 2;
      if (there * one > 0.985 && (heap >= 0 || out)) {
        const { path, small } = heapOf(out ? back : heaps, heap);
        tile(path, small, x, y, w, h);
        continue;
      }
      context.globalAlpha = there * one * (out ? FAINT + (1 - FAINT) * (1 - away) : heap < 0 ? 0.16 : 1);
      context.fillStyle = colorOf(out && away > 0.5 ? -1 : heap);
      context.beginPath();
      tile(context, null, x, y, w, h);
      context.fill();
    }
    const fill = ({ path, small }: Heap, color: string, strength: number) => {
      context.globalAlpha = strength;
      context.fillStyle = color;
      context.fill(path);
      for (let index = 0; index < small.length; index += 4) context.fillRect(small[index], small[index + 1], small[index + 2], small[index + 3]);
    };
    for (const [heap, all] of heaps) fill(all, colorOf(heap), 1);
    for (const [heap, all] of back) {
      if (away > 0) fill(all, ink("ink"), FAINT * away);
      if (away < 1 && heap >= 0) fill(all, colorOf(heap), 1 - away);
    }
    context.globalAlpha = 1;

    const said: Label[] = [];
    for (const { index, text, after, size: letters, head, wide, tall } of naming) {
      const spot = place.get(index);
      if (spot === undefined) continue;
      const [x, y, w, h] = [now[spot], now[spot + 1], now[spot + 2], now[spot + 3]];
      // On the way it's there from when there's room for it.
      if (w < wide + (head ? 4 : ASIDE) || h < tall - 2 || x < -1 || y < -1 || x + w > width + 1 || now[spot + 4] < 40) continue;
      const shade = now[spot + 5];
      const out = away > 0.5 && looked !== null && (head ? !looked.inside[index] : looked.value[index] < tree.value[index] / 2);
      const aside = head ? 5 : ASIDE;
      said.push({ key: tree.ids[index], text, after, x: mirrored ? x + w - aside : x + aside, y: y + (head ? 2 : OVER - 1), align: mirrored ? "end" : "start", kind: `tile ${head ? "head" : letters}`, color: out ? "var(--bisel-ink-2)" : head ? undefined : shade < 0 ? "var(--bisel-ink)" : palette.words[Math.round((shade / 100) * (RAMP - 1))] });
    }
    labels.set(said, still());
    stage.redraw(1);
    return moving || dimming;
  };

  const over = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    told.say(factsOf());
    const index = tree && pointed !== null ? tree.at.get(pointed) : undefined;
    const box = index === undefined ? null : boxNow(index);
    if (!tree || !box || index === undefined || !told.facts) return card.hide();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const ring = ({ x, y, w, h }: Box, color: string, width: number, strength: number, round: number) => {
      const [left, top, right, bottom] = [crisp(x, ratio), crisp(y, ratio), crisp(x + w, ratio), crisp(y + h, ratio)];
      context.globalAlpha = strength;
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      context.roundRect(left, top, right - left, bottom - top, Math.min(round, w / 2, h / 2));
      context.stroke();
    };
    // Whatever it's in as well, and the nearer it is the clearer.
    for (let [at, strength] = [tree.parent[index], 0.7]; at >= 0 && at !== top; [at, strength] = [tree.parent[at], strength * 0.72]) {
      const outside = boxNow(at);
      if (outside && tiles!.state[at] !== TILE) ring(outside, ink("ink"), 1, strength, 5);
    }
    ring(box, ink("surface"), 4, 0.9, 4);
    ring(box, keyed ? ink("focus") : ink("ink"), 2, 1, 4);
    context.globalAlpha = 1;
    if (moving) return card.hide();
    if (hand && !keyed) return card.place({ from: hand.x, width: size.width, height: size.height, y: hand.y, finger: hand.touch ? hand : null });
    card.place({ from: Math.max(0, box.x), to: Math.min(size.width, box.x + box.w), width: size.width, height: size.height, busy: () => [box.y, box.y + box.h] });
  };

  const factsOf = (): TreemapFacts | null => {
    const index = tree && pointed !== null ? tree.at.get(pointed) : undefined;
    if (!tree || index === undefined) return null;
    const { names, value, shade, gained, parent, kids, inside } = tree;
    const target = into(index);
    const [colored, more] = [(at: number) => (shade[at] === shade[at] ? shade[at] : null), (at: number) => gained && gained[at]];
    const way: TreemapWay[] = [];
    for (let at = parent[index]; at >= 0 && at !== top; at = parent[at]) way.unshift({ name: names[at], share: value[at] ? value[index] / value[at] : 0, shade: colored(at), gained: more(at) });
    const { among } = latest();
    return {
      id: pointed!, name: names[index], value: value[index],
      share: value[top] ? value[index] / value[top] : 0,
      way,
      shade: colored(index),
      gained: more(index),
      whole: { shade: colored(top), gained: more(top) },
      among: among && kids[index].length ? { value: among.value[index], inside: among.inside[index] } : null,
      inside: kids[index].length ? inside[index] : 0,
      into: target > 0 ? names[target] : null,
    };
  };

  /* ---- In the hand ---- */

  /** The innermost one under a hand, or the one whose name is. */
  const hit = (x: number, y: number): number => {
    if (!tree || !tiles) return -1;
    let at = top;
    for (;;) {
      const next = tree.kids[at].find((kid) => {
        const box = tiles!.state[kid] !== HIDDEN && boxNow(kid);
        return box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      });
      if (next === undefined) return at === top ? -1 : at;
      if (tiles.state[next] === TILE) return next;
      at = next;
    }
  };
  /** Where a press on it leads: into itself if it was its name that was pressed, or else one step on the way to it. */
  const into = (index: number): number => {
    if (!tree || !tiles) return -1;
    if (tree.kids[index].length && (tiles.state[index] === NAMED || tiles.state[index] === BARE)) return index;
    const near = branch(index);
    return tree.kids[near].length ? near : -1;
  };
  const step = (id: string, from: string | null) => {
    after = from;
    latest().onRoot(id);
  };
  const press = (index: number) => {
    if (!tree || index < 0) return;
    const target = into(index);
    if (target < 0) return latest().onPick?.(tree.ids[index]);
    const { kids, value } = tree;
    step(tree.ids[target], tree.ids[kids[target].reduce((best, kid) => (value[kid] > value[best] ? kid : best), kids[target][0])]);
  };
  const outward = () => {
    if (!tree) return false;
    // From where it's been asked to be: a quick hand is ahead of the picture.
    const from = tree.at.get(latest().root) ?? top;
    if (from <= 0) return false;
    step(tree.ids[tree.parent[from]], tree.ids[from]);
    return true;
  };

  const stage = createStage(parts.picture, [base, over], {
    sharp: 2,
    onSize() {
      mirrored = getComputedStyle(root).direction === "rtl";
      quick = true;
    },
  });
  const detach = attachHands(root, {
    drag: () => "read",
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot;
      keyed = false;
      const index = spot && !moving ? hit(spot.x, spot.y) : -1;
      pointed = index > 0 ? tree!.ids[index] : null;
      const target = index > 0 ? into(index) : -1;
      root.style.cursor = target > 0 || (index > 0 && latest().onPick) ? "pointer" : "";
      stage.redraw(1);
    },
    onTap(spot) {
      const index = hit(spot.x, spot.y);
      const id = index > 0 ? tree!.ids[branch(index)] : null;
      // A finger reads first. The same one touched again is meant.
      const again = !spot.touch || id === touched;
      touched = again ? null : id;
      if (again) press(index);
    },
    // Two quick presses are two steps.
    onBack() {},
  });

  return {
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    subscribe: told.subscribe,
    redraw(anew = false) {
      if (anew) planned = "";
      stage.redraw();
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      pointed = null;
      stage.redraw(1);
    },
    key(event) {
      if (!tree || !tiles || event.ctrlKey || event.metaKey || event.altKey) return false;
      const { kids, value, ids } = tree;
      const mine = kids[top].filter((kid) => tiles!.state[kid] !== HIDDEN).sort((one, other) => value[other] - value[one]);
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const current = pointed === null ? -1 : branch(tree.at.get(pointed) ?? -1);
      if (event.key === "Escape" || event.key === "-" || event.key === "Backspace") {
        if (outward()) {
          keyed = true;
          return took();
        }
        if (event.key !== "Escape") return false;
        if (latest().onClear()) return took();
        if (pointed === null) return false;
        pointed = null;
        stage.redraw(1);
        return took();
      }
      if (!mine.length) return false;
      let to = -1;
      if (event.key === "Enter" || event.key === "+" || event.key === "=") {
        if (current < 0) return false;
        keyed = true;
        press(current);
        return took();
      }
      if (event.key === "Home") to = mine[0];
      else if (event.key === "End") to = mine[mine.length - 1];
      else {
        const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
        if (!way) return false;
        const box = current > 0 ? boxNow(current) : null;
        if (!box) to = mine[0];
        else {
          const [x, y] = [box.x + box.w / 2, box.y + box.h / 2];
          let nearest = Number.POSITIVE_INFINITY;
          for (const kid of mine) {
            const other = boxNow(kid);
            if (kid === current || !other) continue;
            // Past the edge on that side, and as little to the side of it as can be.
            const edge = way[0] > 0 ? other.x - box.x - box.w : way[0] < 0 ? box.x - other.x - other.w : way[1] > 0 ? other.y - box.y - box.h : box.y - other.y - other.h;
            if (edge < -1) continue;
            const aside = way[0] ? Math.max(0, other.y - y, y - other.y - other.h) : Math.max(0, other.x - x, x - other.x - other.w);
            const far = edge + aside * 3;
            if (far < nearest) [nearest, to] = [far, kid];
          }
          if (to < 0) to = current;
        }
      }
      keyed = true;
      hand = null;
      pointed = ids[to];
      stage.redraw(1);
      return took();
    },
    stop() {
      detach();
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
/** So many colours are drawn, and no eye tells two that are next to each other apart. */
const HEAPS = 64;
