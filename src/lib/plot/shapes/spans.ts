import { still } from "../../flip.js";
import { between } from "../../steps.js";
import { TIME_ROWS, timeLabels } from "../axis.js";
import { createCard } from "../card.js";
import { cursorOf, fade, grip, takeHold, waysAt, type Band, type Hold } from "../dense/brush.js";
import type { Crossfilter } from "../dense/cross.js";
import { alongLabels, lastDown, NARROW, RIM, teller, type Parts, type Works } from "../dense/stand.js";
import { bar, hairline } from "../draw.js";
import { askMove, askWrite } from "../frame.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import type { ChartLink } from "../hooks.js";
import { forcedColors, kindToken, type Ink } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp, linear, type Scale } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { Clock } from "../time.js";
import { fitted, widthOf } from "../widths.js";
import { coverOf, sortedLanes, type Lanes, type SpanColumns } from "./lanes.js";

/*
 * The works of Spans: a lane for each thing, and in it the stretches of time it
 * has. All the lanes are always in view. With a few of them each stretch is a
 * box of its own; with thousands several share a pixel, which is then as deep
 * as there's something in it. What lines up when they're put in another order
 * is what the chart is for.
 */

export type SpansOf = {
  spans: SpanColumns;
  lanes: Lanes;
  /** What each lane is called. */
  nameOf: (lane: number) => string;
  /** Whether they have names worth writing beside them. */
  named: boolean;
  kinds: readonly string[];
  /** What puts them in order, the least first. null is as they came. */
  by: ArrayLike<number> | null;
  /** Things of which each is a lane: those that don't pass are left out. */
  from: Crossfilter | null;
  /** A stretch of time that's drawn is a filter on this column of theirs, or is only told. */
  stretch: { from: number; to: number } | null;
  onStretch: ((stretch: { from: number; to: number } | null) => void) | null;
  /** The next of the orders there are to choose from. */
  onTurn: () => void;
  /** Moments that mean something for all of them. */
  marks: readonly { at: number; to?: number; name: string }[];
  /** null when time is counted from something and isn't a date. */
  clock: Clock | null;
  say: (time: number, decimals?: number) => string;
  picked: number | null;
  onPick?: (lane: number | null) => void;
  onPass: () => void;
};
export type SpansFacts =
  | { kind: "span"; lane: number; place: number; of: number; from: number; to: number; what: number }
  | { kind: "lane"; lane: number; place: number; of: number; many: number; at: number }
  | { kind: "stretch"; from: number; to: number; lanes: number; of: number };
export type SpansWorks = Works<SpansFacts> & { readonly keyed: boolean; leave: () => void; order: () => Uint32Array };

/** From so many pixels on a lane is drawn by itself, and from so many it has its name beside it. */
const CRISP = 3;
const NAMED = 13;
const NAME = "400 11px";
const BESIDE = "500 12px";

export function createSpans(parts: Parts, latest: () => SpansOf, link: ChartLink): SpansWorks {
  const { root, frame } = parts;
  const { view, reading, edges } = link;
  const me = {};
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<SpansFacts>();
  const down = lastDown(root);
  let size = { width: 0, height: 0 };
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let x: Scale = linear(0, 1, 0, 1);
  /** The lanes that are there, in their order, and where each of all of them is in it. */
  let order: Uint32Array = new Uint32Array(0);
  let made: { lanes: Lanes | null; by: ArrayLike<number> | null; failed: number; from: Crossfilter | null } = { lanes: null, by: null, failed: -1, from: null };
  let passes = 0;
  let heard: { of: Crossfilter; stop: () => void } | null = null;
  let picture: { key: string; lanes: Lanes; order: Uint32Array; kinds: ArrayLike<number> | undefined; canvas: HTMLCanvasElement } | null = null;
  /** The lanes before they were put in another order, fading out while the new ones come. */
  let before: { canvas: HTMLCanvasElement; since: number } | null = null;
  let pointed: { place: number; at: number; span: number } | null = null;
  let keyed = false;
  let hand: Spot | null = null;
  let hold: Hold | null = null;
  let reads: { from: number; to: number } | null = null;
  let quick = true;

  const heed = ({ from }: SpansOf) => {
    if (heard?.of === from || (!heard && !from)) return;
    heard?.stop();
    heard = from ? { of: from, stop: from.subscribe(() => {
      passes += 1;
      stage.redraw();
    }) } : null;
  };
  const sort = ({ lanes, by, from }: SpansOf) => {
    if (made.lanes === lanes && made.by === by && made.from === from && (!from || made.failed === passes)) return false;
    // A hand on a filter elsewhere takes lanes out and in many times a second. That's quick: they're only left out.
    const whole = sortedLanes(lanes.count, by);
    const failed = from?.failed;
    order = failed && from!.filters.size ? whole.filter((lane) => failed[lane] === 0) : whole;
    const other = made.lanes === lanes && made.by !== by;
    made = { lanes, by, failed: passes, from };
    return other;
  };
  const tall = () => plot.height / Math.max(1, order.length);

  const settle = (ask: SpansOf) => {
    const narrow = size.width < NARROW;
    const own = ask.named && !narrow && plot.height / Math.max(1, order.length) >= NAMED ? Math.min(150, size.width * 0.24) : 0;
    const { before: start, after: end } = edges.ask(me, own, 0);
    const top = ask.marks.length ? 20 : 4;
    plot = { left: start, top, width: Math.max(1, size.width - start - end), height: Math.max(1, size.height - top - TIME_ROWS) };
    x = linear(view.from, view.to, plot.left, plot.left + plot.width);
    askWrite(() => {
      frame.style.insetInlineStart = `${plot.left}px`;
      frame.style.insetInlineEnd = `${size.width - plot.left - plot.width}px`;
      frame.style.top = `${plot.top}px`;
      frame.style.bottom = `${TIME_ROWS}px`;
    });
  };

  const tone = (ink: Ink, kinds: number) => Array.from({ length: Math.max(1, kinds) }, (_, kind) => ink.rgb(kindToken(kind)));
  /** A picture of all of them, as many pixels as the screen has. While somebody goes closer it's of half as many: it's another one with each frame. */
  const paint = (ask: SpansOf, { ratio: sharp, ink }: Layer): HTMLCanvasElement => {
    const { spans, lanes } = ask;
    const ratio = view.moving ? Math.min(1, sharp) : sharp;
    const colors = tone(ink, ask.kinds.length);
    const key = [view.from, view.to, plot.width, plot.height, ratio, colors.join(";")].join("|");
    // Every step of a hand that draws a stretch has the page drawn again, and these are still the same.
    if (picture?.key === key && picture.lanes === lanes && picture.order === order && picture.kinds === spans.kind) return picture.canvas;
    const canvas = picture?.canvas ?? document.createElement("canvas");
    const [wide, high] = [Math.max(1, Math.round(plot.width * ratio)), Math.max(1, Math.round(plot.height * ratio))];
    // One kind less than a pixel high each: what they do together is all there is to see, and half as many rows say it as well.
    const rows = Math.min(high, Math.max(1, order.length >= high ? high : order.length));
    canvas.width = wide;
    canvas.height = rows;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(wide, rows);
    const { share, kinds } = coverOf(spans, lanes, order, (time) => ((time - view.from) / (view.to - view.from)) * wide, wide, rows, colors.length, 1.25 * ratio);
    const { data } = image;
    for (let at = 0; at < wide * rows; at += 1) {
      let [red, green, blue, all] = [0, 0, 0, 0];
      for (let kind = 0; kind < kinds; kind += 1) {
        const part = share[at * kinds + kind];
        if (!part) continue;
        const color = colors[kind];
        red += color[0] * part;
        green += color[1] * part;
        blue += color[2] * part;
        all += part;
      }
      if (!all) continue;
      data[at * 4] = red / all;
      data[at * 4 + 1] = green / all;
      data[at * 4 + 2] = blue / all;
      // One of many is a third there already. In proportion nobody would see it.
      data[at * 4 + 3] = 255 * Math.min(1, all) ** 0.6;
    }
    context.putImageData(image, 0, 0);
    picture = { key, lanes, order, kinds: spans.kind, canvas };
    return canvas;
  };
  const base = (layer: Layer, _: number, now: number) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 };
    root.toggleAttribute("data-awake", true);
    heed(ask);
    const old = picture?.canvas;
    const other = sort(ask);
    view.reach(me, ask.lanes.range, (ask.lanes.range[1] - ask.lanes.range[0]) / 400);
    settle(ask);
    if (other) {
      if (old && !quick && !still() && old.width > 1) {
        const kept = document.createElement("canvas");
        kept.width = old.width;
        kept.height = old.height;
        kept.getContext("2d")!.drawImage(old, 0, 0);
        before = { canvas: kept, since: now };
      }
      pointed = null;
    }
    quick = false;
    const plain = forcedColors();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const [left, top, right, bottom] = [plot.left, plot.top, plot.left + plot.width, plot.top + plot.height];
    const { labels: along, lines } = scaleOf(ask);
    for (const { at, big } of lines) if (at > left && at < right) hairline(layer, "down", at, top, bottom, ink("line"), big ? 1 : 0.5);
    for (const { at, to } of ask.marks) {
      if (to === undefined) continue;
      const [from, until] = [between(x(at), left, right), between(x(to), left, right)];
      if (until <= from) continue;
      context.fillStyle = ink("ink");
      context.globalAlpha = 0.055;
      context.fillRect(from, top, until - from, bottom - top);
      context.globalAlpha = 1;
    }
    const high = tall();
    let coming = 1;
    if (before) {
      coming = Math.min(1, (now - before.since) / 260);
      if (coming >= 1) before = null;
    }
    context.save();
    context.beginPath();
    context.rect(left, top, plot.width, plot.height);
    context.clip();
    if (before) {
      context.globalAlpha = 1 - coming;
      context.imageSmoothingEnabled = false;
      context.drawImage(before.canvas, left, top, plot.width, plot.height);
    }
    context.globalAlpha = coming;
    if (high >= CRISP) {
      const { from, to, kind } = ask.spans;
      const gap = high > 8 ? 1.5 : high > 5 ? 1 : 0.5;
      const round = Math.min(4, (high - gap * 2) / 3);
      for (let place = 0; place < order.length; place += 1) {
        const lane = order[place];
        const y = top + place * high;
        if (ask.named && high >= NAMED && place % 2 === 0 && !plain) {
          context.save();
          context.globalAlpha = 0.035;
          context.fillStyle = ink("ink");
          context.fillRect(left, y, plot.width, high);
          context.restore();
        }
        for (let index = ask.lanes.starts[lane]; index < ask.lanes.starts[lane + 1]; index += 1) {
          const span = ask.lanes.of[index];
          let [a, b] = [x(from[span]), x(to[span])];
          if (b < left || a > right) continue;
          if (b - a < 3) [a, b] = [(a + b) / 2 - 1.5, (a + b) / 2 + 1.5];
          context.fillStyle = ink(kindToken(kind ? kind[span] : 0));
          // Two that follow each other have a line of the page between them.
          bar(layer, a, y + gap, Math.max(a + 2, b - 0.75), y + high - gap, round, "all");
          if (plain || high < 9) continue;
          context.save();
          context.globalAlpha = coming * 0.3;
          context.fillStyle = "#fff";
          context.fillRect(a + round, crisp(y + gap, ratio), Math.max(0, b - a - 0.75 - round * 2), 1);
          context.restore();
        }
      }
    } else if (order.length) {
      const drawn = paint(ask, layer);
      context.imageSmoothingEnabled = false;
      context.drawImage(drawn, crisp(left, ratio), crisp(top, ratio), drawn.width / ratio, crisp(plot.height, ratio));
    }
    context.restore();
    context.globalAlpha = 1;
    const stretch = stretched(ask);
    if (stretch) {
      const [from, to] = [between(x(stretch.from), left, right), between(x(stretch.to), left, right)];
      fade(layer, 0.62, () => {
        context.fillRect(left, top, from - left, plot.height);
        context.fillRect(to, top, right - to, plot.height);
      });
    }
    for (const { at, to } of ask.marks) if (to === undefined && x(at) >= left - 1 && x(at) <= right + 1) hairline(layer, "down", x(at), top - 4, bottom, ink("ink-2"), 1);
    hairline(layer, "across", bottom, left, right, ink("line"));
    if (stretch) for (const at of [stretch.from, stretch.to]) if (x(at) >= left && x(at) <= right) {
      hairline(layer, "down", x(at), top, bottom, ink("ink"), 1.5);
      if (ask.onStretch) grip(layer, x(at), (top + bottom) / 2);
    }
    write(ask, along);
    stage.redraw(1);
    // Once more when it lies still, as sharp as it can be.
    return before !== null || view.moving;
  };
  const stretched = (ask: SpansOf) => ask.stretch ?? reads;

  /** Days, or steps from where it's counted. */
  const scaleOf = (ask: SpansOf): { labels: Label[]; lines: { at: number; big: boolean }[] } => {
    const bottom = plot.top + plot.height;
    if (ask.clock) {
      const { labels, lines } = timeLabels(ask.clock, x);
      return { labels: labels.map((label) => ({ ...label, y: label.y + bottom })), lines: lines.map((line) => ({ at: line.x, big: line.big })) };
    }
    const { labels, ticks } = alongLabels(x, (value, decimals) => ask.say(value, decimals), { y: bottom + 6 });
    return { labels, lines: ticks.map((tick) => ({ at: x(tick), big: tick === 0 })) };
  };
  const write = (ask: SpansOf, along: Label[]) => {
    const said = [...along];
    const family = stage.ink.family;
    const high = tall();
    if (ask.named && plot.left > 20 && high >= NAMED) order.forEach((lane, place) => said.push({ key: `l${lane}`, text: fitted(`${NAME} ${family}`, ask.nameOf(lane), plot.left - 12), x: 0, y: plot.top + (place + 0.5) * high - 8, kind: lane === ask.picked ? "strong" : "" }));
    // On a phone they'd take a third of it. There each stands after what's in its lane, or before it.
    if (ask.named && plot.left <= 20 && high >= NAMED + 2) order.forEach((lane, place) => {
      const [left, right] = [plot.left, plot.left + plot.width];
      let [first, end] = [right, left];
      for (let index = ask.lanes.starts[lane]; index < ask.lanes.starts[lane + 1]; index += 1) {
        const span = ask.lanes.of[index];
        const [a, b] = [x(ask.spans.from[span]), x(ask.spans.to[span])];
        if (b < left || a > right) continue;
        [first, end] = [Math.min(first, a), Math.max(end, b)];
      }
      if (end <= left) return;
      const [text, y] = [ask.nameOf(lane), plot.top + (place + 0.5) * high - 8];
      const wide = widthOf(`${BESIDE} ${family}`, text) + 6;
      if (end + wide <= right) said.push({ key: `l${lane}`, text, x: end + 6, y, kind: "node" });
      else if (first - wide >= left) said.push({ key: `l${lane}`, text, x: first - 6, y, align: "end", kind: "node" });
    });
    let last = Number.NEGATIVE_INFINITY;
    for (const { at, to, name } of [...ask.marks].sort((one, other) => one.at - other.at)) {
      const middle = between(x(at), plot.left, plot.left + plot.width);
      if ((to === undefined ? x(at) : x(to)) < plot.left || x(at) > plot.left + plot.width) continue;
      const text = fitted(`500 11px ${family}`, name, plot.left + plot.width - middle);
      if (!text || middle < last + 8) continue;
      said.push({ key: `m${at}${name}`, text, x: middle, y: 0, kind: "note" });
      last = middle + text.length * 6.2;
    }
    labels.set(said, view.moving || still());
  };

  const spansAt = (lane: number, at: number, reach: number) => {
    const { spans: { from, to }, lanes } = latest();
    let [best, near] = [-1, reach];
    for (let index = lanes.starts[lane]; index < lanes.starts[lane + 1]; index += 1) {
      const span = lanes.of[index];
      const far = Math.max(from[span] - at, at - to[span], 0);
      if (far < near || (far === 0 && near === 0 && best >= 0)) [best, near] = [span, far];
    }
    return best;
  };
  const factsOf = (ask: SpansOf): SpansFacts | null => {
    if (hold && ask.stretch === null && reads === null) return null;
    const { spans, lanes } = ask;
    if (hold || (!pointed && reads)) {
      const stretch = stretched(ask);
      if (!stretch) return null;
      let many = 0;
      for (const lane of order) for (let index = lanes.starts[lane]; index < lanes.starts[lane + 1]; index += 1) {
        const span = lanes.of[index];
        if (spans.from[span] >= stretch.to || spans.to[span] < stretch.from) continue;
        many += 1;
        break;
      }
      return { kind: "stretch", ...stretch, lanes: many, of: order.length };
    }
    if (!pointed || pointed.place >= order.length) return null;
    const lane = order[pointed.place];
    const whole = { lane, place: pointed.place + 1, of: order.length };
    if (pointed.span < 0) return { kind: "lane", ...whole, many: lanes.starts[lane + 1] - lanes.starts[lane], at: pointed.at };
    const { span } = pointed;
    return { kind: "span", ...whole, from: spans.from[span], to: spans.to[span], what: spans.kind ? spans.kind[span] : 0 };
  };

  const over = (layer: Layer) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    const facts = factsOf(ask);
    told.say(facts);
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const [left, top, right] = [plot.left, plot.top, plot.left + plot.width];
    const high = tall();
    const row = (lane: number, color: string, width: number) => {
      const place = order.indexOf(lane);
      if (place < 0) return;
      const y = top + place * high;
      // One less than a pixel high wouldn't be found again.
      const [from, to] = high < 6 ? [y + high / 2 - 3, y + high / 2 + 3] : [y, y + high];
      context.strokeStyle = ink(color);
      context.lineWidth = width;
      context.beginPath();
      context.roundRect(left - 2, from - 1, plot.width + 4, to - from + 2, 3);
      context.stroke();
    };
    if (ask.picked !== null) row(ask.picked, "ink", 1.5);
    const shared = reading.at;
    if (shared !== null && x(shared) >= left && x(shared) <= right) hairline(layer, "down", x(shared), top, top + plot.height, ink("ink-3"), 1);
    if (!facts) return card.hide();
    if (facts.kind === "stretch") {
      const [from, to] = [x(facts.from) - left, x(facts.to) - left];
      return card.place({ from, to, width: plot.width, height: plot.height });
    }
    row(facts.lane, keyed ? "focus" : "ink", keyed ? 2 : 1);
    let [from, to] = [x(facts.kind === "lane" ? facts.at : facts.from), x(facts.kind === "lane" ? facts.at : facts.to)];
    if (facts.kind === "span") {
      const y = top + (facts.place - 1) * high;
      [from, to] = [between(from, left, right), between(to, left, right)];
      const [up, under] = high < 6 ? [y + high / 2 - 3, y + high / 2 + 3] : [y + 1, y + high - 1];
      context.fillStyle = ink(kindToken(facts.what));
      bar(layer, from, up, Math.max(from + 3, to), under, Math.min(4, high / 3), "all");
      context.strokeStyle = ink("ink");
      context.lineWidth = 1.5;
      context.beginPath();
      context.roundRect(from - 1, up - 1, Math.max(3, to - from) + 2, under - up + 2, 4);
      context.stroke();
    }
    const y = top + (facts.place - 0.5) * high - plot.top;
    if (hand && !keyed) return card.place({ from: hand.x - left, y: hand.y - plot.top, finger: hand.touch ? { x: hand.x - left, y: hand.y - plot.top } : null, width: plot.width, height: plot.height });
    card.place({ from: from - left, to: to - left, width: plot.width, height: plot.height, busy: () => [y - Math.max(6, high), y + Math.max(6, high)] });
  };

  /* ---- In the hand ---- */

  const point = (spot: Spot | null) => {
    if (!spot || !order.length || spot.x < plot.left - RIM || spot.x > plot.left + plot.width + RIM || spot.y < plot.top || spot.y > plot.top + plot.height) return null;
    const at = x.back(between(spot.x, plot.left, plot.left + plot.width));
    const place = between(Math.floor((spot.y - plot.top) / tall()), 0, order.length - 1);
    const near = Math.abs(x.back(plot.left + (spot.touch ? 14 : 5)) - x.back(plot.left));
    return { place, at, span: spansAt(order[place], at, near) };
  };
  const band = (ask: SpansOf): Band | null => {
    const stretch = stretched(ask);
    return stretch && [x(stretch.from), x(stretch.to)];
  };
  const stretchTo = (ask: SpansOf, next: { from: number; to: number } | null) => {
    if (ask.onStretch) ask.onStretch(next);
    else reads = next;
    stage.redraw();
  };
  const stage = createStage(parts.picture, [base, over], { sharp: 2, onSize: () => void (quick = true) });
  const detach = attachHands(root, {
    x: view,
    plot: () => plot,
    drag: (event, rested) => (event.pointerType === "touch" && !rested && !waysAt([down.x], band(latest()) && [band(latest())!], 14).some((way) => way !== "new") ? (down.sideways(event) ? "stretch" : "read") : "stretch"),
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot && { ...spot, x: spot.x + plot.left, y: spot.y + plot.top };
      keyed = false;
      pointed = point(hand);
      const ask = latest();
      const near = hand && band(ask) ? waysAt([hand.x], [band(ask)!], hand.touch ? 14 : 5) : null;
      root.style.cursor = near && near[0] !== "new" ? cursorOf(near, "") : pointed ? "crosshair" : "";
      reading.read(pointed ? pointed.at : null, me);
      stage.redraw(1);
    },
    onStretch(from, to, done) {
      const ask = latest();
      const own = band(ask);
      hold ??= takeHold([from.x + plot.left], own && [own], [[plot.left, plot.left + plot.width]], from.touch ? 14 : 5);
      if (ask.from) ask.from.held = !done;
      const [[a, b]] = hold.to(to.x + plot.left);
      pointed = null;
      stretchTo(ask, b - a < 3 ? null : { from: x.back(a), to: x.back(b) });
      if (done) hold = null;
    },
    onTap(spot) {
      const ask = latest();
      const now = point({ ...spot, x: spot.x + plot.left, y: spot.y + plot.top });
      if (stretched(ask)) return stretchTo(ask, null);
      pointed = now;
      if (now && ask.onPick) ask.onPick(ask.picked === order[now.place] ? null : order[now.place]);
      stage.redraw(1);
    },
    onPass: () => latest().onPass(),
  });
  const stops = [view.subscribe(() => stage.redraw()), edges.subscribe(() => stage.redraw()), reading.subscribe(() => void askMove(() => stage.redraw(1)))];

  return {
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    order: () => {
      sort(latest());
      return order;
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
      reading.read(null, me);
      stage.redraw(1);
    },
    key(event) {
      if (!order.length || event.ctrlKey || event.metaKey || event.altKey) return false;
      const ask = latest();
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const show = (place: number, span: number, at: number) => {
        keyed = true;
        hand = null;
        pointed = { place, span, at };
        if (at < view.from || at > view.to) view.pan(at - (view.from + view.to) / 2);
        reading.read(at, me, true);
        stage.redraw(1);
        return took();
      };
      const middle = (span: number) => (ask.spans.from[span] + ask.spans.to[span]) / 2;
      if (event.key === "Escape") {
        if (stretched(ask)) stretchTo(ask, null);
        else if (ask.picked !== null && ask.onPick) ask.onPick(null);
        else if (pointed) {
          pointed = null;
          reading.read(null, me);
          stage.redraw(1);
        } else return false;
        return took();
      }
      if (event.key === "Enter" || event.key === " ") {
        if (!pointed || !ask.onPick) return false;
        const lane = order[pointed.place];
        ask.onPick(ask.picked === lane ? null : lane);
        return took();
      }
      if (event.key.toLowerCase() === "o") {
        ask.onTurn();
        return took();
      }
      if (viewKeys(event, view, pointed?.at)) return true;
      const of = (place: number) => {
        const lane = order[place];
        return Array.from(ask.lanes.of.subarray(ask.lanes.starts[lane], ask.lanes.starts[lane + 1]));
      };
      const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -Math.max(1, Math.round(order.length / 10)), PageDown: Math.max(1, Math.round(order.length / 10)) }[event.key];
      if (by !== undefined || event.key === "Home" || event.key === "End" || !pointed) {
        if (by === undefined && !["Home", "End", "ArrowLeft", "ArrowRight"].includes(event.key)) return false;
        const place = event.key === "End" ? order.length - 1 : event.key === "Home" || !pointed ? 0 : between(pointed.place + by!, 0, order.length - 1);
        const all = of(place);
        // At about the same time, in the next one.
        const at = pointed?.at ?? (all.length ? middle(all[0]) : view.from);
        const span = all.length ? all.reduce((best, each) => (Math.abs(middle(each) - at) < Math.abs(middle(best) - at) ? each : best)) : -1;
        return show(place, span, span < 0 ? at : middle(span));
      }
      const all = of(pointed.place);
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return false;
      if (event.shiftKey) {
        // A stretch from where one is, a little more with each press.
        const little = (view.to - view.from) / 40;
        const now = stretched(ask) ?? { from: pointed.at, to: pointed.at };
        const to = event.key === "ArrowRight" ? now.to + little : now.to - little;
        keyed = true;
        stretchTo(ask, to > now.from ? { from: now.from, to } : null);
        return took();
      }
      if (!all.length) return took();
      const at = all.indexOf(pointed.span);
      const next = all[between(at + (event.key === "ArrowRight" ? 1 : -1), 0, all.length - 1)];
      return show(pointed.place, next, middle(next));
    },
    stop() {
      detach();
      down.stop();
      stops.forEach((stop) => stop());
      heard?.stop();
      view.reach(me);
      edges.leave(me);
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
