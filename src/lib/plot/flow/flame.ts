import { still } from "../../flip.js";
import { between } from "../../steps.js";

import { createCard } from "../card.js";
import { teller, type Parts, type Works, RIM } from "../dense/stand.js";
import { hairline } from "../draw.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { forcedColors, kindToken } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp, decimalsOf, linear, ticksOf } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { Range, View } from "../view.js";

import { callAt, firstAfter, inRow, type Callers, type Merged, type Profile } from "./calls.js";
import { settle } from "./flock.js";
import { inksOn, light, mixed, type Inks } from "./legible.js";
import { fitted, widthOf } from "../widths.js";

/*
 * The works of a Flame: a row for each level, who called on top and who was
 * called under it. There may be tens of thousands of calls, so what's narrower
 * than a pixel is drawn in heaps, and nothing goes over those out of view.
 * Added up, each call slides to its place among all that were made the same way;
 * and with one of them in the middle, to where it stands for whoever called that.
 */

export type FlameOf = {
  profile: Profile | null;
  /** The same added up, when that's what is shown. */
  merged: Merged | null;
  /** Or one of the names with who calls it over it and what it calls under it. */
  callers: Callers | null;
  view: View;
  /** For each name, whether it's one of those that are looked for. */
  match: Uint8Array | null;
  say: (time: number) => string;
  /** A figure of the ruler, with so many decimals. */
  tick: (time: number, decimals: number) => string;
  /** Somebody went into one of these. */
  onPress: (name: number) => void;
  /** Who calls it is asked for. */
  onAbout: (name: number) => void;
  /** Lets go of what's looked for. false when there's nothing. */
  onClear: () => boolean;
  onPass: () => void;
};
export type FlameFacts = {
  call: number;
  name: number;
  /** Of this one, or of these when they're added up. */
  time: number;
  self: number;
  times: number;
  /** When it began, from the first. null when it's many. */
  start: number | null;
  /** Of everything, or of the one in the middle. */
  share: number;
  /** What it is to the one in the middle. null when there's none, or it's that itself. */
  about: { name: number; calls: boolean } | null;
  /** Every one of that name, wherever it is. */
  all: { time: number; share: number; times: number };
};
export type Flame = Works<FlameFacts> & {
  readonly keyed: boolean;
  leave: () => void;
  /** Shows the next of those that are looked for. */
  next: (back?: boolean) => void;
  /** Lights every call of a name, as if it were pointed at. */
  point: (name: number | null) => void;
};

/** How high a level is, and the ruler over them all. */
export const ROW = 20;
export const RULER = 22;
const FONT = "400 11px";
/** Under so many pixels there's no name. */
const NAMED = 26;
/** How much of its colour a call has: as it is, when it's looked for, and how much is laid over one that's pointed at. */
export const TINT = 0.36;
const STRONG = 0.82;
const LIT = 0.4;

export function createFlame(parts: Parts, latest: () => FlameOf): Flame {
  const { root } = parts;
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<FlameFacts>();
  const { view } = latest();
  let size = { width: 0, height: 0 };
  let mirrored = false;
  let profile: Profile | null = null;
  /** What's shown and read: as it went, added up, or around one of them. */
  let shown: Profile | null = null;
  type Way = "order" | "added" | "callers";
  let way: Way = "order";
  /** Added up and around one, as they were last asked for: they're needed on the way back too. */
  let merged: Merged | null = null;
  let callers: Callers | null = null;
  /** From which way to which the calls go. From around one of them to around another it's from where each was there, and nowhere (NaN) for those that weren't. */
  type Trip = { from: Way; to: Way; old: { profile: Profile; start: Float64Array; long: Float64Array; row: Uint16Array } | null };
  let trip: Trip = { from: "order", to: "added", old: null };
  /** How far they've gone, from 0 to 1. */
  const mix = { now: new Float64Array(1), speed: new Float64Array(1) };
  /** How far down it has been moved, when there's more than fits. */
  const drop = { now: new Float64Array(1), goal: 0, speed: new Float64Array(1) };
  let pointed = -1;
  let lit: number | null = null;
  let keyed = false;
  let hand: Spot | null = null;
  let touched = -1;
  /** Where one was before going in, step by step, and which ones have been in the middle. */
  let trail: Range[] = [];
  let middles: number[] = [];
  let sums = new WeakMap<Profile, { time: Float64Array; times: Uint32Array; calls: Uint32Array[] }>();
  /** The two inks for words on the bars, for the colours there are now. */
  let words: { of: string; inks: Inks } | null = null;

  const scale = () => (mirrored ? linear(view.from, view.to, size.width, 0) : linear(view.from, view.to, 0, size.width));
  const pixel = () => (view.to - view.from) / Math.max(1, size.width);
  const rowsHigh = () => (shown?.rows.length ?? 0) * ROW;
  const spare = () => Math.max(0, rowsHigh() - (size.height - RULER));
  /** What a moment of the picture is worth. Around one of them, that one is as wide as everything was. */
  const worth = () => (way === "callers" && callers ? callers.stretch : 1);
  const topOf = (level: number) => RULER + level * ROW - drop.now[0];

  /** What every name comes to, and which calls are of it. Worked out the first time somebody points. */
  const byName = (of: Profile) => {
    const known = sums.get(of);
    if (known) return known;
    const [time, times, counts] = [new Float64Array(of.names.length), new Uint32Array(of.names.length), new Uint32Array(of.names.length)];
    for (let call = 0; call < of.name.length; call += 1) {
      const name = of.name[call];
      if (of.outer[call]) time[name] += of.end[call] - of.start[call];
      times[name] += of.times[call];
      counts[name] += 1;
    }
    const calls = Array.from(counts, (count) => new Uint32Array(count));
    const filled = new Uint32Array(counts.length);
    for (let call = 0; call < of.name.length; call += 1) calls[of.name[call]][filled[of.name[call]]++] = call;
    const made = { time, times, calls };
    sums.set(of, made);
    return made;
  };

  /** The words that can be read on so much of a colour over the page. */
  const legible = ({ ink }: Layer, token: string, alpha: number) => {
    const page = ink.rgb("surface");
    const of = `${page.join()}|${ink("ink")}`;
    if (words?.of !== of) words = { of, inks: inksOn(ink) };
    return words.inks.on(light(mixed(page, ink.rgb(token), alpha)));
  };
  /** A name on its call, stuck to the edge for as long as any of it is in view, and how long it took where there's room for both. That's a little fainter where it can be. */
  const called = ({ context, ink }: Layer, name: number, time: number, left: number, room: number, top: number, color: string, faint: number, strength = 1) => {
    const font = `${FONT} ${ink.family}`;
    context.font = font;
    context.textBaseline = "alphabetic";
    context.textAlign = mirrored ? "right" : "left";
    // A name of the program's and a figure are written the same whichever way the page is read.
    context.direction = "ltr";
    const begin = Math.max(left, 0);
    const space = Math.min(left + room, size.width) - begin - 9;
    const text = space < NAMED - 9 ? "" : fitted(font, profile!.names[name], space);
    if (!text) return;
    context.globalAlpha = strength;
    context.fillStyle = color;
    const at = mirrored ? begin + space + 5 : begin + 5;
    context.fillText(text, at, top + 13.5);
    if (!time || strength < 1 || text !== profile!.names[name]) return;
    const long = latest().say(time);
    const mine = widthOf(font, text);
    if (mine + widthOf(font, long) + 10 > space) return;
    context.globalAlpha = faint;
    context.fillText(long, mirrored ? at - mine - 6 : at + mine + 6, top + 13.5);
  };

  /** It's told to show something else. Sets out from where everything is. */
  const turn = (ask: FlameOf) => {
    const next = ask.callers?.profile ?? ask.merged?.profile ?? ask.profile;
    if (ask.profile !== profile) {
      // Nobody's where they were.
      if (profile) [pointed, trail, middles, drop.goal, drop.now[0]] = [-1, [], [], 0, 0];
      way = ask.callers ? "callers" : ask.merged ? "added" : "order";
      [profile, shown, merged, callers] = [ask.profile, next, ask.merged, ask.callers];
      trip = way === "order" ? { from: "order", to: "added", old: null } : { from: "order", to: way, old: null };
      mix.now[0] = way === "order" ? 0 : 1;
      mix.speed[0] = 0;
      if (callers) drop.goal = drop.now[0] = between((callers.row - 3) * ROW, 0, spare());
      return;
    }
    if (next === shown) return;
    const to: Way = ask.callers ? "callers" : ask.merged ? "added" : "order";
    if (to === way) {
      const count = profile!.name.length;
      const old = { profile: shown!, start: new Float64Array(count).fill(Number.NaN), long: new Float64Array(count), row: new Uint16Array(count) };
      const { call, start, long, row } = callers!.pieces;
      // Of one that was there more than once, where most of it was.
      call.forEach((call, index) => {
        if (long[index] > old.long[call] || old.start[call] !== old.start[call]) [old.start[call], old.long[call], old.row[call]] = [start[index], long[index], row[index]];
      });
      [trip, mix.now[0], mix.speed[0]] = [{ from: way, to, old }, 0, 0];
    }
    else {
      const [first, last] = way === "callers" || (way === "added" && to === "order") ? [to, way] : [way, to];
      if (trip.old || trip.from !== first || trip.to !== last) [trip, mix.now[0], mix.speed[0]] = [{ from: first, to: last, old: null }, to === last ? 0 : 1, 0];
    }
    if (ask.merged) merged = ask.merged;
    if (ask.callers) callers = ask.callers;
    if (to !== "callers") middles = [];
    [shown, way, trail, pointed, drop.goal] = [next, to, [], -1, 0];
    if (callers && to === "callers") {
      // From the keyboard one goes on from the one in the middle.
      if (keyed) pointed = callers.profile.rows[callers.row][0];
      drop.goal = between((callers.row - 3) * ROW, 0, spare());
    }
  };

  /** How much of each column those under a pixel take, for each row there's one on its way from and to. Used again from one frame to the next. */
  type Cells = { taken: Float32Array; whose: Uint32Array };
  const pool: Cells[] = [];
  const emptied = (index: number, columns: number) => {
    if (pool[index]?.taken.length !== columns) return (pool[index] = { taken: new Float32Array(columns), whose: new Uint32Array(columns) });
    pool[index].taken.fill(0);
    return pool[index];
  };

  const base = (layer: Layer, elapsed: number) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 };
    turn(ask);
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    root.toggleAttribute("data-awake", true);
    if (!profile || !shown) {
      labels.set([], still());
      stage.redraw(1);
      return false;
    }
    let moving = false;
    const goal = trip.old || way === trip.to ? 1 : 0;
    drop.goal = between(drop.goal, 0, spare());
    if (still()) [mix.now[0], drop.now[0]] = [goal, drop.goal];
    else {
      moving = settle(mix.now, [goal], mix.speed, elapsed, 0.62, 0.0008);
      moving = settle(drop.now, [drop.goal], drop.speed, elapsed, 0.34, 0.1) || moving;
    }

    const plain = forcedColors();
    const x = scale();
    const { width, height } = size;
    // The ruler, and its lines under everything.
    const own = [(view.from - profile.from) * worth(), (view.to - profile.from) * worth()] as const;
    const time = mirrored ? linear(own[0], own[1], width, 0) : linear(own[0], own[1], 0, width);
    const ticks = ticksOf(time, Math.max(2, Math.floor(width / 92)));
    const decimals = decimalsOf(ticks);
    const said: Label[] = [];
    for (const at of ticks) {
      const text = ask.tick(at, decimals);
      const wide = widthOf(`${FONT} ${ink.family}`, text);
      const middle = time(at);
      context.globalAlpha = 0.8;
      hairline(layer, "down", middle, RULER - 5, height, ink("line"));
      context.globalAlpha = 1;
      if (middle - wide / 2 > -6 && middle + wide / 2 < width + 6) said.push({ key: `t${at}`, text, x: middle, y: 1, align: "middle", kind: "tick" });
      else if (middle > -1 && middle < width + 1) said.push({ key: `t${at}`, text, x: middle < width / 2 ? 0 : width, y: 1, align: middle < width / 2 ? "start" : "end", kind: "tick" });
    }
    labels.set(said, still());

    context.save();
    context.beginPath();
    context.rect(0, RULER, width, height - RULER);
    context.clip();
    const looking = ask.match;
    // Everything of a colour one after another, as plain rectangles: one path of thousands takes the browser twice as long. What stays behind goes under what's on its way.
    type Heap = { at: number[]; token: string; alpha: number };
    const [under, front] = [new Map<string, Heap>(), new Map<string, Heap>()];
    /** What goes past both sides is only where one is, and stands back. */
    const beyond = (from: number, to: number) => (from < view.from && to > view.to ? 1 - 0.55 * Math.min(1, ((view.from - from + to - view.to) / (view.to - view.from)) * 2) : 1);
    /** The one in the middle, in full colour. */
    const middle = way === "callers" ? callers!.name : -1;
    const paint = (name: number, clearly = 0) => {
      const kind = profile!.kindOf[name];
      const mine = looking ? looking[name] : clearly;
      const tint = plain ? 0.3 : TINT;
      return { token: looking && !mine ? "ink" : kind < 0 ? (mine ? "accent" : "chart-2") : kindToken(kind), alpha: looking && !mine ? 0.085 : tint + (STRONG - tint) * mine };
    };
    const put = (heaps: Map<string, Heap>, name: number, left: number, right: number, top: number, full: number, clearly = 0) => {
      const { token, alpha } = paint(name, clearly);
      // In steps, so there aren't as many strokes as calls.
      const much = alpha * (Math.ceil(full * 12) / 12);
      const key = `${token} ${much.toFixed(3)}`;
      let heap = heaps.get(key);
      if (!heap) heaps.set(key, (heap = { at: [], token, alpha: much }));
      heap.at.push(left, top, right - left);
    };
    const texts: { name: number; time: number; left: number; room: number; top: number; clearly: number; there: number }[] = [];
    const px = pixel();
    const edges = (from: number, to: number, gap = 1): [number, number] => {
      const [a, b] = mirrored ? [x(to), x(from)] : [x(from), x(to)];
      // What begins as everything ends is inside the edge and not past it.
      const [left, right] = [Math.max(-2, a < width ? Math.min(a, width - 2) : a), Math.min(width + 2, b)];
      // A pixel of the page between two that touch, while there's room for it.
      return [left, right - left > 2.5 ? right - gap : right];
    };
    /** What isn't on its way anywhere, so much of it as there is. */
    const rest = (of: Profile, heaps: Map<string, Heap>, there: number, about: number) => {
      const [first, last] = [Math.max(0, Math.floor(drop.now[0] / ROW)), Math.min(of.rows.length, Math.ceil((drop.now[0] + height - RULER) / ROW))];
      for (let level = first; level < last; level += 1) {
        const top = topOf(level);
        const clearly = about >= 0 && level === callers!.row ? 1 : 0;
        // Among few, one that takes no more than a moment is still there to be found.
        const few = of.rows[level].length < 100;
        inRow(of, of.rows[level], view.from, view.to, px, (call, from, to, full) => {
          const [left, end] = edges(from, to);
          const right = few ? Math.max(end, left + 2) : end;
          put(heaps, of.name[call], left, right, top, (few ? 1 : 0.3 + 0.7 * full) * beyond(from, to) * there, clearly);
          if (full === 1 && right - left > NAMED) texts.push({ name: of.name[call], time: of.end[call] - of.start[call], left, room: right - left, top, clearly, there });
        });
      }
    };
    /** Everybody somewhere between two places. What's under a pixel is on its way too: how much of each column they take, and a name of theirs. */
    const slide = (share: number, goal: { call?: ArrayLike<number>; start: ArrayLike<number>; long?: ArrayLike<number>; row: ArrayLike<number> }) => {
      const { start, end, name, depth } = profile!;
      const [begin, finish] = [view.from, view.to];
      const columns = Math.ceil(width);
      const small = new Map<number, Cells>();
      // So many under one pixel can't be told apart: of the smallest, one in four goes for all four, whichever it falls to.
      const crumb = px / 16;
      const { old } = trip;
      const before = old ? old.start : trip.from === "added" ? merged!.slot : start;
      const row = trip.to === "callers" ? callers!.row : -1;
      const place = (from: number, to: number) => topOf(from) + (topOf(to) - topOf(from)) * share;
      for (let index = 0; index < goal.start.length; index += 1) {
        const call = goal.call ? goal.call[index] : index;
        const ends = goal.long ? goal.long[index] : end[call] - start[call];
        // Whoever was nowhere before comes up where it belongs.
        const fresh = before[call] !== before[call];
        const wide = fresh ? ends : old ? old.long[call] : end[call] - start[call];
        const tiny = ends < crumb && wide < crumb;
        if (tiny && Math.imul(index, 0x9e3779b1) >>> 30) continue;
        const was = fresh ? goal.start[index] : before[call];
        const long = wide + (ends - wide) * share;
        const from = was + (goal.start[index] - was) * share;
        if (from > finish || from + long < begin) continue;
        const high = fresh ? goal.row[index] : old ? old.row[call] : depth[call];
        const there = fresh ? share : 1;
        if (long < px) {
          const key = high * 4096 + goal.row[index];
          let cells = small.get(key);
          if (!cells) small.set(key, (cells = emptied(small.size, columns)));
          const cell = between(Math.floor((from - begin) / px), 0, columns - 1);
          cells.taken[cell] += (long / px) * there * (tiny ? 4 : 1);
          cells.whose[cell] = name[call];
          continue;
        }
        const top = place(high, goal.row[index]);
        if (top > height || top < RULER - ROW) continue;
        // Where they'll be one there's less and less between them.
        const [left, right] = edges(from, from + long, trip.to === "callers" ? 1 - share : 1);
        const clearly = goal.row[index] === row ? share : 0;
        put(front, name[call], left, right, top, there, clearly);
        if (right - left > NAMED) texts.push({ name: name[call], time: 0, left, room: right - left, top, clearly, there });
      }
      for (const [key, { taken, whose }] of small) {
        const top = place(Math.floor(key / 4096), key % 4096);
        if (top > height || top < RULER - ROW) continue;
        // More than a column can hold is in the next one.
        for (let column = 1; column < columns; column += 1) if (taken[column - 1] > 1) taken[column] += taken[column - 1] - 1;
        // And once they're nearly one they're drawn as one, or it would come all at once at the end.
        const sure = trip.to === "callers" ? Math.max(0, share * 4 - 3) : 0;
        const fullOf = (column: number) => (taken[column] ? Math.min(4, Math.ceil((taken[column] + sure) * 4)) : 0);
        for (let from = 0, to = 0; from < columns; from = to) {
          const full = fullOf(from);
          for (to = from + 1; to < columns && fullOf(to) === full && profile!.kindOf[whose[to]] === profile!.kindOf[whose[from]]; ) to += 1;
          if (full) put(front, whose[from], mirrored ? width - to : from, mirrored ? width - from : to, top, 0.3 + 0.175 * full, key % 4096 === row ? share : 0);
        }
      }
    };
    const share = mix.now[0];
    const going = moving && share > 0 && share < 1;
    if (going && trip.to === "callers" && callers) {
      const left = trip.old?.profile ?? (trip.from === "added" && merged ? merged.profile : profile);
      if (share < 0.6) rest(left, under, 1 - share / 0.6, -1);
      slide(share, callers.pieces);
    } else if (going && merged) slide(share, { start: merged.slot, row: profile.depth });
    else rest(shown, front, 1, middle);
    // Mixed with what's behind them and not seen through, or the ruler's lines would cut them up.
    const page = ink.rgb("surface");
    for (const heaps of [under, front])
      for (const { at, token, alpha } of heaps.values()) {
        context.fillStyle = `rgb(${mixed(page, ink.rgb(token), alpha).join(" ")})`;
        for (let index = 0; index < at.length; index += 3) context.fillRect(at[index], at[index + 1], at[index + 2], ROW - 1);
      }
    // On their way they go over each other, and names on names can't be read.
    const clear = going ? 1 - Math.min(1, Math.min(share, 1 - share) * 8) : 1;
    for (const { name, time, left, room, top, clearly, there } of clear ? texts : []) {
      const { token, alpha } = paint(name, clearly);
      called(layer, name, moving ? 0 : time * worth(), left, room, top, looking && !looking[name] ? ink("ink-2") : legible(layer, token, alpha), looking && !looking[name] ? 0.88 : looking || clearly ? 1 : 0.78, clear * there);
    }
    context.restore();
    context.globalAlpha = 1;
    // Where there's more under the edge, it fades out there.
    for (const [more, at, way] of [[drop.now[0] > 0.5, RULER, 1], [spare() - drop.now[0] > 0.5, height, -1]] as const) {
      if (!more) continue;
      const fade = context.createLinearGradient(0, at, 0, at + way * 18);
      fade.addColorStop(0, ink("surface"));
      fade.addColorStop(1, `rgb(${page.join(" ")} / 0)`);
      context.fillStyle = fade;
      context.fillRect(-RIM, Math.min(at, at + way * 18), width + RIM * 2, 18);
    }
    stage.redraw(1);
    return moving;
  };

  const over = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    told.say(factsOf());
    if (!shown || mix.speed[0]) return card.hide();
    const { start, end, depth, name } = shown;
    const { width, height } = size;
    const x = scale();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const which = pointed >= 0 ? name[pointed] : lit;
    const within = (more: number) => {
      context.save();
      context.beginPath();
      context.rect(-more, RULER - more, width + more * 2, height - RULER + more * 2);
      context.clip();
    };
    const looking = latest().match;
    const edges = (call: number) => {
      const [a, b] = mirrored ? [x(end[call]), x(start[call])] : [x(start[call]), x(end[call])];
      const [left, right] = [Math.max(-4, a), Math.min(width + 4, b)];
      return [left, right - left > 2.5 ? right - 1 : Math.max(right, left + 1)];
    };
    if (which !== null) {
      // The same call wherever else it was made.
      const { calls } = byName(shown);
      const kind = shown.kindOf[which];
      const token = kind < 0 ? "accent" : kindToken(kind);
      const base = (looking ? looking[which] : way === "callers" && callers!.name === which) ? STRONG : looking ? 0 : TINT;
      const named: { call: number; left: number; right: number; top: number }[] = [];
      within(0);
      context.globalAlpha = LIT;
      context.fillStyle = ink(token);
      context.beginPath();
      let last = [-1, -1];
      for (const call of calls[which]) {
        if (end[call] < view.from || start[call] > view.to) continue;
        const [left, right] = edges(call);
        const top = topOf(depth[call]);
        // Thousands under one pixel are one.
        if (right <= last[0] && top === last[1]) continue;
        last = [right, top];
        context.rect(left, top, right - left, ROW - 1);
        if (right - left > NAMED) named.push({ call, left, right, top });
      }
      context.fill();
      // Their names again, over what lights them.
      const color = legible(layer, token, 1 - (1 - base) * (1 - LIT));
      for (const { call, left, right, top } of named) called(layer, which, (end[call] - start[call]) * worth(), left, right - left, top, color, 1);
      context.restore();
    }
    if (pointed >= 0) {
      const [left, right] = edges(pointed);
      const top = topOf(depth[pointed]);
      within(2);
      context.globalAlpha = 1;
      context.strokeStyle = keyed ? ink("focus") : ink("ink");
      context.lineWidth = keyed ? 2 : 1.5;
      context.beginPath();
      context.roundRect(left - 0.5, top - 0.5, Math.max(2, right - left + 1), ROW, 2);
      context.stroke();
      context.restore();
    }
    if (pointed < 0 || view.moving) return card.hide();
    const top = topOf(depth[pointed]);
    const [left, right] = edges(pointed);
    if (hand && !keyed) return card.place({ from: hand.x, width, height, y: Math.max(hand.y, top + ROW - 8), finger: hand.touch ? hand : null });
    card.place({ from: between((Math.max(0, left) + Math.min(width, right)) / 2, 0, width), width, height, y: top + ROW - 8 });
  };

  const factsOf = (): FlameFacts | null => {
    if (!shown || !profile || pointed < 0) return null;
    const { name, start, end, self, times, depth } = shown;
    const whole = profile.to - profile.from || 1;
    // What there is of a name in all is the same however it's shown.
    const all = byName(profile);
    const mine = name[pointed];
    const time = (end[pointed] - start[pointed]) * worth();
    const middle = way === "callers" ? callers : null;
    return {
      call: pointed, name: mine, time, self: self[pointed] * worth(), times: times[pointed],
      start: way === "order" ? start[pointed] - profile.from : null,
      share: time / (middle ? middle.time : whole),
      about: middle && depth[pointed] !== middle.row ? { name: middle.name, calls: depth[pointed] < middle.row } : null,
      all: { time: all.time[mine], share: all.time[mine] / whole, times: all.times[mine] },
    };
  };

  /* ---- In the hand ---- */

  const hit = (spot: Spot): number => {
    if (!shown || spot.y < RULER || spot.y > size.height) return -1;
    const level = Math.floor((spot.y - RULER + drop.now[0]) / ROW);
    return callAt(shown, shown.rows[level], scale().back(spot.x), pixel() * (spot.touch ? 12 : 3));
  };
  const near = (one: Range, other: Range) => Math.abs(one[0] - other[0]) + Math.abs(one[1] - other[1]) < (one[1] - one[0]) * 0.02;
  /** Keeps a level in sight when there are more than fit. */
  const reveal = (level: number, high = false) => {
    if (!spare()) return;
    const room = size.height - RULER;
    const top = level * ROW;
    if (high || top < drop.goal + ROW || top + ROW * 2 > drop.goal + room) drop.goal = between(high || top < drop.goal + ROW ? top - ROW * 2 : top + ROW * 3 - room, 0, spare());
    stage.redraw();
  };
  const back = () => {
    const last = trail.pop();
    if (last) view.go(last[0], last[1]);
    else if (way === "callers" && middles.length) {
      const middle = middles.pop()!;
      latest().onAbout(middle);
      return true;
    }
    else if (!view.isWhole) view.home();
    else return false;
    if (view.isWhole || !trail.length) drop.goal = 0;
    stage.redraw();
    return true;
  };
  const press = (call: number) => {
    if (!shown || call < 0) return;
    if (way === "callers") {
      // Then that one is in the middle, and the one in the middle goes back to who was there before.
      const name = shown.name[call];
      if (name === callers!.name) return void back();
      middles.push(callers!.name);
      if (!view.isWhole) view.home();
      return latest().onAbout(name);
    }
    latest().onPress(shown.name[call]);
    const target: Range = [shown.start[call], Math.max(shown.end[call], shown.start[call] + 1e-9)];
    // What already fills it goes back to where one was.
    if (near(target, view.goal)) return void back();
    trail.push([view.goal[0], view.goal[1]]);
    if (trail.length > 60) trail.shift();
    view.go(target[0], target[1]);
    reveal(shown.depth[call], true);
  };

  const stage = createStage(parts.picture, [base, over], {
    sharp: 2,
    onSize() {
      mirrored = getComputedStyle(root).direction === "rtl";
    },
  });
  const follow = view.subscribe(() => stage.redraw());
  let before: { trail: Range[]; goal: Range; time: number } | null = null;
  let held = { y: 0, drop: 0, down: false };
  const down = (event: PointerEvent) => (held = { y: event.clientY, drop: drop.now[0], down: event.pointerType !== "touch" && event.button === 0 });
  // Up and down it goes where there's more, along with a mouse that holds it. A finger scrolls the page.
  const along = (event: PointerEvent) => {
    if (!held.down || !(event.buttons & 1) || !spare()) return;
    drop.goal = drop.now[0] = between(held.drop - (event.clientY - held.y), 0, spare());
    drop.speed[0] = 0;
    stage.redraw();
  };
  root.addEventListener("pointerdown", down, { passive: true });
  root.addEventListener("pointermove", along, { passive: true });
  const detach = attachHands(root, {
    x: view,
    mirrored: () => mirrored,
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot;
      keyed = false;
      const call = spot && !mix.speed[0] ? hit(spot) : -1;
      root.style.cursor = call >= 0 ? "pointer" : "";
      if (call !== pointed || spot) stage.redraw(1);
      pointed = call;
    },
    onTap(spot) {
      const call = hit(spot);
      const again = !spot.touch || call === touched;
      touched = again ? -1 : call;
      if (!again) return;
      const now = performance.now();
      // The second of two quick presses isn't one more step in: together they mean back.
      if (before && now - before.time < 380) return;
      before = { trail: [...trail], goal: [view.goal[0], view.goal[1]], time: now };
      press(call);
    },
    onBack() {
      if (way === "callers") return void (view.isWhole ? back() : view.home());
      if (before && performance.now() - before.time < 900) {
        trail = before.trail;
        if (trail.length) return void back();
      }
      trail = [];
      drop.goal = 0;
      view.home();
    },
    onPass: () => latest().onPass(),
    onHold: (is) => is && (trail = trail.slice(-60)),
  });

  const choose = (call: number) => {
    if (!shown || call < 0) return;
    pointed = call;
    keyed = true;
    hand = null;
    const [from, to] = [shown.start[call], shown.end[call]];
    const [a, b] = view.goal;
    // Out of sight, it's brought into it, as close as one was.
    if (to <= a || from >= b) {
      const middle = (from + to) / 2;
      view.go(middle - (b - a) / 2, middle + (b - a) / 2);
    }
    reveal(shown.depth[call]);
    stage.redraw(1);
  };

  return {
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    subscribe: told.subscribe,
    redraw(anew = false) {
      if (anew) sums = new WeakMap();
      stage.redraw();
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      pointed = -1;
      stage.redraw(1);
    },
    point(name) {
      lit = name;
      stage.redraw(1);
    },
    next(backwards = false) {
      const { match } = latest();
      if (!shown || !match) return;
      const { name, start, end } = shown;
      const count = name.length;
      const from = pointed >= 0 ? pointed : backwards ? 0 : count - 1;
      for (let step = 1; step <= count; step += 1) {
        const call = (from + (backwards ? -step : step) + count * 2) % count;
        if (!match[name[call]]) continue;
        // Near enough to be read, with what's around it.
        const long = end[call] - start[call];
        if (long < (view.goal[1] - view.goal[0]) * 0.04) {
          const middle = (start[call] + end[call]) / 2;
          const wide = Math.max(long * 12, (view.whole[1] - view.whole[0]) * 1e-5);
          view.go(middle - wide / 2, middle + wide / 2);
        }
        return choose(call);
      }
    },
    key(event) {
      if (!shown) return false;
      const { parent, start, end, depth, rows } = shown;
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      if (event.key === "Escape") {
        if (back() || latest().onClear()) return took();
        if (pointed < 0) return false;
        pointed = -1;
        stage.redraw(1);
        return took();
      }
      if ((event.key === "c" || event.key === "C") && pointed >= 0 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const name = shown.name[pointed];
        if (way !== "callers") latest().onAbout(name);
        else if (name !== callers!.name) press(pointed);
        return took();
      }
      const about = pointed >= 0 ? between((start[pointed] + end[pointed]) / 2, view.goal[0], view.goal[1]) : undefined;
      if (viewKeys(event, view, about)) {
        if (event.key === "0") [trail, drop.goal] = [[], 0];
        return true;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      if (event.key === "Enter") {
        if (pointed < 0) return false;
        press(pointed);
        return took();
      }
      const step = { ArrowRight: mirrored ? -1 : 1, ArrowLeft: mirrored ? 1 : -1, ArrowUp: 0, ArrowDown: 0, Home: 0, End: 0 }[event.key];
      if (step === undefined || !rows.length) return false;
      /** Whether that way there's only one to go to: whoever called it, or around one of them, towards that. */
      const towards = (key: string) => (way !== "callers" ? key === "ArrowUp" : key === "ArrowUp" ? depth[pointed] > callers!.row : key === "ArrowDown" && depth[pointed] < callers!.row);
      if (event.key === "Home") choose(rows[pointed < 0 ? 0 : depth[pointed]][0]);
      else if (event.key === "End") choose(rows[pointed < 0 ? 0 : depth[pointed]].at(-1)!);
      else if (pointed < 0 && way === "callers") choose(rows[callers!.row][0]);
      else if (pointed < 0) choose(rows[0][Math.min(rows[0].length - 1, firstAfter(rows[0], end, view.goal[0]))]);
      else if (towards(event.key)) choose(parent[pointed]);
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        // The longest of those it called, or of those who called it.
        const under = rows[depth[pointed] + (event.key === "ArrowUp" ? -1 : 1)];
        let best = -1;
        for (let index = under ? firstAfter(under, end, start[pointed]) : 0; under && index < under.length && start[under[index]] < end[pointed]; index += 1) {
          const call = under[index];
          if (parent[call] === pointed && (best < 0 || end[call] - start[call] > end[best] - start[best])) best = call;
        }
        choose(best);
      } else {
        const row = rows[depth[pointed]];
        let [low, high] = [0, row.length - 1];
        while (low < high) {
          const middle = (low + high) >> 1;
          if (row[middle] < pointed) low = middle + 1;
          else high = middle;
        }
        // Past those too narrow to be seen, or going through a thousand of them would take all day.
        const least = pixel() * 1.5;
        for (let index = low + step; index >= 0 && index < row.length; index += step) {
          if (end[row[index]] - start[row[index]] < least && index > 0 && index < row.length - 1) continue;
          choose(row[index]);
          break;
        }
      }
      return took();
    },
    stop() {
      detach();
      follow();
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", along);
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
