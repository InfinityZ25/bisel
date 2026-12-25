import { still } from "../../flip.js";
import { between } from "../../steps.js";
import { createCard } from "../card.js";
import type { Crossfilter, Tally } from "../dense/cross.js";
import { NARROW, RIM, teller, type Parts, type Works } from "../dense/stand.js";
import { bar, hairline } from "../draw.js";
import { createFlock } from "../flow/flock.js";
import { attachHands, type Spot } from "../hands.js";
import { forcedColors } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import { fitted, widthOf } from "../widths.js";
import { allWith, combosOf, ordered, setsIn, type Combo, type ComboOrder, type Combos } from "./combos.js";

/*
 * The works of Overlaps: a column for each combination there is, a bar over it
 * for how many have exactly that, and under it a dot for each set it has. Two
 * circles can say this of two sets, and three of three. This says it of twelve.
 */

export type OverlapsOf = {
  names: readonly string[];
  /** For each thing its sets, a bit for each. */
  source: { masks: ArrayLike<number> } | { from: Crossfilter; members: string };
  order: ComboOrder;
  /** Fewer than this aren't drawn. */
  least: number;
  picked: readonly number[];
  say: (count: number) => string;
  /** "3.1×": so many times what chance gives. */
  sayTimes: (times: number) => string;
  onPick: (masks: number[]) => void;
  onPass: () => void;
};
export type OverlapsFacts =
  | { kind: "combo"; mask: number; count: number; due: number; all: number; picked: boolean; place: number; of: number }
  | { kind: "set"; set: number; count: number; all: number; alone: number };
export type OverlapsWorks = Works<OverlapsFacts> & { readonly keyed: boolean; leave: () => void; combos: () => Combos; /** How many combinations there's no room for. */ readonly hidden: number };

/** A row for each set, and the least a column needs. */
export const ROW = 26;
const COLUMN = 30;
const WIDEST = 58;
/** Over a bar: its count, and how many times chance that is. */
const HEAD = 34;
const LINE = 40;
const NAME = "500 12px";
const FIGURE = "400 11px";
/** So far from chance is worth a word: a third more or a third less, and not by one or two. */
const worthSaying = ({ count, due, surprise }: Combo) => (count > due * 1.33 || count < due * 0.67) && Math.abs(surprise) > 3;

type Column = { combo: Combo; at: number };

export function createOverlaps(parts: Parts, latest: () => OverlapsOf): OverlapsWorks {
  const { root } = parts;
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<OverlapsFacts>();
  let size = { width: 0, height: 0 };
  let combos: Combos = { combos: [], totals: [], all: 0 };
  let known: { of: object | null; sets: number; edition: number } = { of: null, sets: 0, edition: -1 };
  let tally: { of: Crossfilter; members: string; tally: Tally; stop: () => void } | null = null;
  let columns: Column[] = [];
  let hidden = 0;
  let gutter = 0;
  let narrow = false;
  /** x of a column, how high its bar is, and how high what chance gives. Upright on a phone: y, and how long. */
  const columnsNow = createFlock(0.1);
  const rowsNow = createFlock(0.1);
  let quick = true;
  let pointed: { mask: number } | { set: number } | null = null;
  let keyed = false;
  let hand: Spot | null = null;

  const measure = ({ names, source }: OverlapsOf) => {
    const sets = names.length;
    if ("from" in source) {
      const { from, members } = source;
      if (tally?.of !== from || tally.members !== members) {
        tally?.stop();
        const kept = from.tally({ places: Uint16Array.from(from.column(members).values), size: 1 << sets, ignoring: [members] });
        const over = from.subscribe(() => stage.redraw());
        tally = { of: from, members, tally: kept, stop: () => { kept.stop(); over(); } };
      }
      const { edition } = tally.tally;
      if (known.of === from && known.edition === edition && known.sets === sets) return;
      known = { of: from, sets, edition };
      combos = combosOf(tally.tally.counts, sets);
      return;
    }
    tally?.stop();
    tally = null;
    if (known.of === source.masks && known.sets === sets) return;
    known = { of: source.masks, sets, edition: -1 };
    const counts = new Int32Array(1 << sets);
    for (let thing = 0; thing < source.masks.length; thing += 1) counts[source.masks[thing] & ((1 << sets) - 1)] += 1;
    combos = combosOf(counts, sets);
  };

  /** Which have a column, and in which order. While a hand is on a filter elsewhere they stay where they are, or nothing could be followed. */
  const choose = (ask: OverlapsOf) => {
    const room = narrow ? Math.floor((size.height - 4) / LINE) : Math.max(1, Math.floor((size.width - gutter) / COLUMN));
    const kept = new Set(ask.picked);
    if ("from" in ask.source && ask.source.from.held && columns.length) {
      const now = new Map(combos.combos.map((combo) => [combo.mask, combo]));
      columns = columns.map(({ combo: { mask }, at }) => ({ at, combo: now.get(mask) ?? { mask, count: 0, due: 0, surprise: 0 } }));
      return;
    }
    const all = combos.combos.filter(({ count, mask }) => count >= ask.least || kept.has(mask)).length;
    columns = ordered(combos.combos, ask.order, room, ask.least, kept).map((combo, at) => ({ combo, at }));
    // One that's picked and has gone altogether still has its place, or nobody could let go of it.
    for (const mask of kept) if (!columns.some(({ combo }) => combo.mask === mask)) columns.push({ combo: { mask, count: 0, due: 0, surprise: 0 }, at: columns.length });
    hidden = Math.max(0, all - columns.length);
  };

  const matrix = () => size.height - latest().names.length * ROW;
  const step = () => between((size.width - gutter) / Math.max(1, columns.length), COLUMN * 0.9, WIDEST);
  const barWide = () => Math.min(26, step() * 0.6);
  const xAt = (at: number) => gutter + (at + 0.5) * step();
  const [low, high] = [() => matrix() - 12, () => HEAD];

  const base = (layer: Layer, elapsed: number) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 };
    const before = narrow;
    narrow = size.width < NARROW;
    if (narrow !== before) quick = true;
    root.toggleAttribute("data-awake", true);
    const family = stage.ink.family;
    measure(ask);
    const wide = Math.max(...ask.names.map((name) => widthOf(`${NAME} ${family}`, name)), 0);
    const figures = Math.max(...combos.totals.map((total) => widthOf(`${FIGURE} ${family}`, ask.say(total))), 20);
    gutter = narrow ? 0 : Math.min(size.width * 0.38, wide + figures + 82);
    choose(ask);
    const most = Math.max(1, ...columns.map(({ combo }) => Math.max(combo.count, combo.due)));
    const chosen = new Set(ask.picked);
    const reach = narrow ? size.width - 52 : low() - high();
    const keys = new Set<string>();
    for (const { combo, at } of columns) {
      const key = String(combo.mask);
      keys.add(key);
      const place = narrow ? at * LINE : xAt(at);
      columnsNow.aim(key, [place, (combo.count / most) * reach, (combo.due / most) * reach, 1], [place, 0, (combo.due / most) * reach, 0]);
    }
    for (const key of columnsNow.others(keys)) columnsNow.leave(key, (now) => [now[0], 0, 0, 0]);
    const largest = Math.max(1, ...combos.totals);
    combos.totals.forEach((total, set) => rowsNow.aim(String(set), [(total / largest) * 44]));
    let moving = false;
    if (quick || still()) {
      columnsNow.jump();
      rowsNow.jump();
    } else {
      const response = "from" in ask.source && ask.source.from.held ? 0.12 : 0.42;
      moving = columnsNow.step(elapsed, response);
      moving = rowsNow.step(elapsed, response) || moving;
    }
    quick = false;

    const plain = forcedColors();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    /** Pale as far as chance goes, solid past it: what's solid is what there is to explain. */
    const paint = (now: Float64Array, mask: number, draw: (from: number, to: number, round: boolean) => void, tick: (at: number) => void) => {
      const [, long, due, there] = now;
      const back = chosen.size > 0 && !chosen.has(mask);
      context.globalAlpha = there * (back ? 0.32 : 1);
      context.fillStyle = plain ? ink("ink") : ink("kind-1");
      if (long > due) {
        context.globalAlpha *= 0.38;
        draw(0, due, false);
        context.globalAlpha /= 0.38;
        draw(due, long, true);
      } else {
        context.globalAlpha *= 0.38;
        draw(0, long, true);
        context.globalAlpha /= 0.38;
      }
      context.fillStyle = ink("ink");
      if (due > 1.5) tick(due);
    };
    if (narrow) {
      for (const [key, { now }] of columnsNow.all) {
        const top = now[0] + 20;
        paint(now, Number(key), (from, to, round) => to > from && bar(layer, from, top, to, top + 9, round ? 2 : 0, "right"), (at) => bar(layer, at - 1, top - 2, at + 1, top + 11));
      }
    } else {
      const top = matrix();
      ask.names.forEach((_, set) => {
        // Every other row on a band, so a dot is read back to its name.
        if (set % 2 === 0 && !plain) {
          context.globalAlpha = 0.045;
          context.fillStyle = ink("ink");
          bar(layer, 0, top + set * ROW, size.width, top + (set + 1) * ROW, 4, "all");
        }
        context.globalAlpha = 1;
        context.fillStyle = ink("ink-3");
        const long = rowsNow.all.get(String(set))?.now[0] ?? 0;
        context.globalAlpha = 0.55;
        bar(layer, gutter - 14 - long, top + set * ROW + ROW / 2 - 3, gutter - 14, top + set * ROW + ROW / 2 + 3, 2, "left");
      });
      context.globalAlpha = 1;
      hairline(layer, "across", low(), gutter - 6, size.width, ink("line"));
      const half = barWide() / 2;
      const dot = Math.min(6, step() * 0.2);
      for (const [key, { now }] of columnsNow.all) {
        const [mask, x] = [Number(key), now[0]];
        paint(now, mask, (from, to, round) => to > from && bar(layer, x - half, low() - from, x + half, low() - to, round ? 3 : 0, "top"), (at) => bar(layer, x - half - 2, low() - at - 1, x + half + 2, low() - at + 1));
        const mine = setsIn(mask, ask.names.length);
        const back = chosen.size > 0 && !chosen.has(mask);
        const y = (set: number) => top + set * ROW + ROW / 2;
        context.globalAlpha = now[3] * 0.16;
        context.fillStyle = ink("ink");
        ask.names.forEach((_, set) => {
          if (mask & (1 << set)) return;
          context.beginPath();
          context.arc(x, y(set), dot * 0.72, 0, Math.PI * 2);
          context.fill();
        });
        context.globalAlpha = now[3] * (back ? 0.32 : 1);
        if (mine.length > 1) bar(layer, x - 1, y(mine[0]), x + 1, y(mine[mine.length - 1]));
        for (const set of mine) {
          context.beginPath();
          context.arc(x, y(set), dot, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    }
    write(ask, moving);
    stage.redraw(1);
    return moving;
  };

  const write = (ask: OverlapsOf, moving: boolean) => {
    const said: Label[] = [];
    const family = stage.ink.family;
    const chosen = new Set(ask.picked);
    for (const { combo } of columns) {
      const now = columnsNow.all.get(String(combo.mask))?.now;
      if (!now) continue;
      const [place, long, due] = now;
      // Less than half of one by chance is none. Then it's more often than any number says.
      const times = worthSaying(combo) ? `${combo.due < 0.5 ? ">" : ""}${ask.sayTimes(combo.count / Math.max(0.5, combo.due))}` : "";
      const off = chosen.size > 0 && !chosen.has(combo.mask) ? " off" : "";
      if (narrow) {
        const names = setsIn(combo.mask, ask.names.length).map((set) => ask.names[set]).join(" + ");
        said.push({ key: `n${combo.mask}`, text: fitted(`${NAME} ${family}`, names, size.width - 56 - (times ? 40 : 0)), after: times, x: 0, y: place + 1, kind: `combo row${off}` });
        said.push({ key: `c${combo.mask}`, text: ask.say(combo.count), x: size.width, y: place + 16, align: "end", kind: `combo figure${off}` });
        continue;
      }
      const text = ask.say(combo.count);
      // Over the tick too, when chance gives more.
      const y = low() - Math.max(long, due > 1.5 ? due + 2 : 0) - 16;
      const room = step() - 4;
      if (widthOf(`${FIGURE} ${family}`, text) <= room + 4) said.push({ key: `c${combo.mask}`, text, x: place, y, align: "middle", kind: `combo figure${off}` });
      if (times && widthOf(`${NAME} ${family}`, times) <= room + 6) said.push({ key: `t${combo.mask}`, text: times, x: place, y: y - 14, align: "middle", kind: `combo times${off}` });
    }
    if (!narrow) ask.names.forEach((name, set) => {
      const y = matrix() + set * ROW + ROW / 2 - 8;
      const figure = ask.say(combos.totals[set] ?? 0);
      said.push({ key: `s${set}`, text: fitted(`${NAME} ${family}`, name, gutter - 82 - widthOf(`${FIGURE} ${family}`, figure)), x: 8, y, kind: "combo set" });
      said.push({ key: `f${set}`, text: figure, x: gutter - 64, y, align: "end", kind: "combo figure" });
    });
    labels.set(said, moving || still());
  };

  const factsOf = (ask: OverlapsOf): OverlapsFacts | null => {
    if (!pointed) return null;
    if ("set" in pointed) {
      const { set } = pointed;
      if (set >= ask.names.length) return null;
      return { kind: "set", set, count: combos.totals[set] ?? 0, all: combos.all, alone: combos.combos.find(({ mask }) => mask === 1 << set)?.count ?? 0 };
    }
    const { mask } = pointed;
    const column = columns.find(({ combo }) => combo.mask === mask);
    if (!column) return null;
    return { kind: "combo", mask, count: column.combo.count, due: column.combo.due, all: combos.all, picked: ask.picked.includes(mask), place: column.at + 1, of: columns.length };
  };

  const over = (layer: Layer) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    const facts = factsOf(ask);
    told.say(facts);
    if (!facts) return card.hide();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const outline = (left: number, top: number, wide: number, tall: number) => {
      context.fillStyle = ink("ink");
      context.globalAlpha = 0.06;
      context.beginPath();
      context.roundRect(left, top, wide, tall, 5);
      context.fill();
      if (!keyed) return;
      context.globalAlpha = 1;
      context.lineWidth = 2;
      context.strokeStyle = ink("focus");
      context.stroke();
    };
    const all = { width: size.width, height: size.height };
    if (facts.kind === "set") {
      outline(0, matrix() + facts.set * ROW, narrow ? size.width : gutter - 6, ROW);
      const y = matrix() + (facts.set + 0.5) * ROW;
      // Every column that has it, picked out along its row.
      context.globalAlpha = 1;
      context.fillStyle = ink("kind-1");
      for (const { combo } of columns) {
        const now = columnsNow.all.get(String(combo.mask))?.now;
        if (!now || !(combo.mask & (1 << facts.set))) continue;
        context.beginPath();
        context.arc(now[0], y, Math.min(6, step() * 0.2) + 1, 0, Math.PI * 2);
        context.fill();
      }
      return card.place({ from: 0, to: gutter, ...all, busy: () => [y - ROW, size.height] });
    }
    const now = columnsNow.all.get(String(facts.mask))?.now;
    if (!now) return card.hide();
    if (narrow) {
      outline(-4, now[0] - 1, size.width + 8, LINE - 4);
      return card.place({ from: hand?.x ?? size.width / 2, y: now[0] + LINE / 2, finger: hand?.touch ? hand : null, ...all });
    }
    const half = Math.min(step() / 2, barWide() / 2 + 6);
    const top = low() - Math.max(now[1], now[2]) - (worthSaying({ ...facts, surprise: 99 }) ? 34 : 20);
    outline(now[0] - half, Math.max(-4, top), half * 2, size.height - Math.max(-4, top));
    card.place({ from: now[0] - half, to: now[0] + half, ...all, busy: () => [top, size.height] });
  };

  const hit = ({ x, y }: Spot): typeof pointed => {
    if (x < -RIM || y < 0 || x > size.width + RIM || y > size.height) return null;
    if (narrow) {
      const column = columns[Math.floor(y / LINE)];
      return column ? { mask: column.combo.mask } : null;
    }
    if (x < gutter - 6) {
      const set = Math.floor((y - matrix()) / ROW);
      return set >= 0 && set < latest().names.length ? { set } : null;
    }
    const column = columns[Math.floor((x - gutter) / step())];
    return column ? { mask: column.combo.mask } : null;
  };
  const press = () => {
    const { picked, onPick } = latest();
    if (!pointed) return;
    if ("set" in pointed) {
      // Everything that has it, whatever else it has. Again, and nothing is picked.
      const all = allWith(combos.combos, pointed.set);
      const same = all.length === picked.length && all.every((mask) => picked.includes(mask));
      return onPick(same ? [] : all);
    }
    const { mask } = pointed;
    onPick(picked.includes(mask) ? picked.filter((each) => each !== mask) : [...picked, mask]);
  };

  const stage = createStage(parts.picture, [base, over], { sharp: 3, onSize: () => void (quick = true) });
  const detach = attachHands(root, {
    drag: () => "read",
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot;
      keyed = false;
      pointed = spot && hit(spot);
      root.style.cursor = pointed ? "pointer" : "";
      stage.redraw(1);
    },
    onTap(spot) {
      pointed = hit(spot);
      press();
    },
  });

  return {
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    get hidden() { return hidden; },
    combos() {
      measure(latest());
      return combos;
    },
    subscribe: told.subscribe,
    redraw(anew = false) {
      if (anew) quick = true;
      stage.redraw();
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      pointed = null;
      stage.redraw(1);
    },
    key(event) {
      if (!columns.length || event.ctrlKey || event.metaKey || event.altKey) return false;
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const show = (next: NonNullable<typeof pointed>) => {
        keyed = true;
        hand = null;
        pointed = next;
        stage.redraw(1);
        return took();
      };
      const ask = latest();
      if (event.key === "Escape") {
        if (ask.picked.length) ask.onPick([]);
        else if (pointed) {
          pointed = null;
          stage.redraw(1);
        } else return false;
        return took();
      }
      if (event.key === "Enter" || event.key === " ") {
        if (!pointed) return false;
        keyed = true;
        press();
        return took();
      }
      const at = pointed && "mask" in pointed ? columns.findIndex(({ combo }) => combo.mask === (pointed as { mask: number }).mask) : -1;
      const column = (to: number) => show({ mask: columns[between(to, 0, columns.length - 1)].combo.mask });
      if (event.key === "Home") return column(0);
      if (event.key === "End") return column(columns.length - 1);
      const [next, back] = narrow ? ["ArrowDown", "ArrowUp"] : ["ArrowRight", "ArrowLeft"];
      if (event.key === next) return column(pointed && "set" in pointed ? 0 : at + 1);
      if (event.key === back) {
        // Past the first of them are the names of the sets.
        if (!narrow && at === 0) return show({ set: 0 });
        return pointed && "set" in pointed ? took() : column(at < 0 ? 0 : at - 1);
      }
      if (!narrow && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        const by = event.key === "ArrowDown" ? 1 : -1;
        return show({ set: between(pointed && "set" in pointed ? pointed.set + by : 0, 0, ask.names.length - 1) });
      }
      return false;
    },
    stop() {
      detach();
      tally?.stop();
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
