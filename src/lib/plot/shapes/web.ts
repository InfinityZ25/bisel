import { still } from "../../flip.js";
import { createCard } from "../card.js";
import { teller, type Parts, type Works, RIM } from "../dense/stand.js";
import { settle } from "../flow/flock.js";
import { inksOn, light } from "../flow/legible.js";
import { askDraw, askMove } from "../frame.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { forcedColors, kindToken } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { View } from "../view.js";
import { widthOf } from "../widths.js";
import { createPlane, nextTo } from "./plane.js";
import { apart, createPull, type Pull } from "./pull.js";
import { wayBetween, type Ties } from "./ties.js";

/*
 * The works of a Web. Where everybody stands is worked out while the page goes
 * on, a little in each frame, and then it's settled and nothing moves by
 * itself. What's read or kept is drawn over the rest on a canvas of its own,
 * and the rest only steps back: thousands of ties aren't drawn again for a hand
 * that passes over them.
 */

export type WebOf = {
  ties: Ties;
  /** The same one stands everybody in the same places. */
  seed: number;
  /** What stays, by id, in the order it was kept. */
  kept: readonly string[];
  /** The way through all that's kept, by their places. Empty when there's none. */
  way: { nodes: readonly number[]; ties: readonly number[] };
  /** Only these are picked out. null for all of them. */
  lit: number | null;
  /** The most names there are at rest. */
  names: number;
  onKeep: (ids: string[]) => void;
  onPass: () => void;
};
export type WebFacts = {
  node: number;
  /** How many it's tied to, and the strongest of them. */
  many: number;
  beside: { node: number; weight: number }[];
  /** How far it is from what was kept last: 1 for one it's tied to. null without one, or with no way there. */
  steps: number | null;
};
export type WebWorks = Works<WebFacts> & { readonly keyed: boolean; readonly views: readonly [View, View]; leave: () => void };

const NAME = "500 12px";
/** For so many milliseconds of a frame it works out where they stand. What's left of the 8.3 there are on a fast screen is for drawing it. */
const BUDGET = 3;
const WIDTHS = [0.75, 1.25, 2, 3, 4.5];

export function createWeb(parts: Parts, latest: () => WebOf): WebWorks {
  const { root, picture } = parts;
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<WebFacts>();
  const plane = createPlane();
  let ties: Ties | null = null;
  let [seed, known] = [Number.NaN, ""];
  let pull: Pull | null = null;
  let size = { width: 0, height: 0 };
  let laidFor = "";
  /** Where each is, in pixels when all of it is in view, and where it's going. */
  let at: Float64Array = new Float64Array(0);
  let goal: Float64Array = at;
  let speed = new Float64Array(0);
  let [discs, discsTo, discing] = [new Float64Array(0), new Float64Array(0), new Float64Array(0)];
  let widths = new Uint8Array(0);
  let byWidth: number[][] = [];
  let quick = true;
  let unsettled = false;
  /** Whether nothing is picked out, and the canvas for that is empty. */
  let bare = false;
  let pointed = -1;
  let keyed = false;
  let hand: Spot | null = null;

  /** The same things tied the same way stand where they stood, whatever else is said of them. */
  const keyOf = ({ nodes, from, to, weight }: Ties) => `${nodes.map(({ id }) => id).join("\n")}|${from.join()}|${to.join()}|${weight.join()}`;
  const radii = ({ nodes, beside }: Ties) => {
    const much = nodes.map(({ size: given }, node) => given ?? beside[node].length);
    const most = Math.max(...much, 0) || 1;
    // Together the discs take an eighth of the plot and no more, and none is too small to be pointed at.
    const all = much.reduce((sum, each) => sum + Math.max(0, each) / most, 0) || 1;
    const largest = Math.min(26, Math.sqrt((size.width * size.height) / 8 / Math.PI / all));
    return Float64Array.from(much, (each) => Math.max(Math.min(3.5, largest), Math.sqrt(Math.max(0, each) / most) * largest));
  };
  /** How often they're still to be moved apart. A few turns in each frame, or it would be the longest one there is. */
  let parting = 0;
  const part = (turns: number) => {
    goal = apart(goal, (node) => discsTo[node], 3, turns);
  };
  /** From where they were worked out to stand, to pixels. */
  const lay = () => {
    const { places: lying } = pull!;
    const many = lying.length / 2;
    // It lies down, as a page does. Where there's more height than width it stands up.
    const places = size.height > size.width * 1.1 ? lying.map((_, index) => (index % 2 ? lying[index - 1] : -lying[index + 1])) : lying;
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let node = 0; node < many; node += 1) {
      left = Math.min(left, places[node * 2]);
      right = Math.max(right, places[node * 2]);
      top = Math.min(top, places[node * 2 + 1]);
      bottom = Math.max(bottom, places[node * 2 + 1]);
    }
    const air = Math.min(34, size.width * 0.07);
    const [wide, tall] = [size.width - air * 2, size.height - air * 2 - 8];
    // A little more one way than the other is no harm: a page is rarely as wide as a web.
    const by = Math.min(wide / (right - left || 1), tall / (bottom - top || 1));
    const [bx, by2] = [Math.min(by * 1.35, wide / (right - left || 1)), Math.min(by * 1.35, tall / (bottom - top || 1))];
    const next = new Float64Array(many * 2);
    for (let node = 0; node < many; node += 1) {
      next[node * 2] = size.width / 2 + (places[node * 2] - (left + right) / 2) * bx;
      next[node * 2 + 1] = size.height / 2 - 4 + (places[node * 2 + 1] - (top + bottom) / 2) * by2;
    }
    goal = next;
    if (at.length !== goal.length) at = goal.slice();
    if (speed.length !== goal.length) speed = new Float64Array(goal.length);
  };

  const radiusOf = (node: number) => discs[node] * larger;
  const zoomed = () => (plane.x.whole[1] - plane.x.whole[0]) / (plane.x.to - plane.x.from || 1);
  /** The same on the screen, worked out once for each picture: it's asked for thousands of times. */
  let seen = new Float64Array(0);
  let larger = 1;
  const look = () => {
    if (seen.length !== at.length) seen = new Float64Array(at.length);
    const { scale } = plane;
    const [left, top] = [plane.toX(0), plane.toY(0)];
    for (let node = 0; node < seen.length; node += 2) {
      seen[node] = left + at[node] * scale;
      seen[node + 1] = top + at[node + 1] * scale;
    }
    larger = Math.min(2.2, Math.sqrt(zoomed()));
  };
  const xOf = (node: number) => seen[node * 2];
  const yOf = (node: number) => seen[node * 2 + 1];
  /** Each by itself, though there are hundreds: all of them in one path take two and a half times as long, with a graphics card and without. */
  const strokes = (context: CanvasRenderingContext2D, some: Iterable<number>) => {
    for (const tie of some) {
      context.beginPath();
      line(context, tie);
      context.stroke();
    }
  };
  const line = (context: CanvasRenderingContext2D, tie: number) => {
    context.moveTo(xOf(ties!.from[tie]), yOf(ties!.from[tie]));
    context.lineTo(xOf(ties!.to[tie]), yOf(ties!.to[tie]));
  };
  type Look = { plain: boolean; dark: boolean; /** They're on their way. */ going?: boolean };
  /** Each by itself: a circle is what a browser draws quickest, and a path of three hundred isn't one. */
  const round = (context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, surface: string, { plain, dark }: Look) => {
    const ring = (radius: number, fill: string, down = 0) => {
      context.beginPath();
      context.arc(x, y + down, radius, 0, Math.PI * 2);
      context.fillStyle = fill;
      context.fill();
    };
    if (!plain && r > 4) ring(r + 0.5, `rgb(0 0 0 / ${dark ? 0.5 : 0.18})`, 1.75);
    ring(r + 1.25, surface);
    ring(r, color);
    if (plain || r < 5) return;
    // Lit from above, as everything is: a line of light along its upper edge.
    context.beginPath();
    context.arc(x, y, r - 0.75, Math.PI * 1.12, Math.PI * 1.88);
    context.lineWidth = 1.25;
    context.strokeStyle = `rgb(255 255 255 / ${dark ? 0.35 : 0.55})`;
    context.stroke();
  };
  /**
   * While they're on their way every disc of a colour and a size is the same
   * picture put down again, to the half pixel. That's a tenth of the work of
   * drawing it, and nobody can tell until it's still. Then it's drawn.
   */
  const stamps = new Map<string, HTMLCanvasElement>();
  const disc = ({ context, ink, ratio }: Layer, node: number, how: Look) => {
    const [x, y, r] = [xOf(node), yOf(node), radiusOf(node)];
    if (r <= 0 || x < -r - RIM || y < -r - RIM || x > size.width + r + RIM || y > size.height + r + RIM) return;
    const { kind } = ties!.nodes[node];
    const [color, surface] = [ink(kind === undefined ? "ink-2" : kindToken(kind)), ink("surface")];
    if (!how.going) return round(context, x, y, r, color, surface, how);
    const near = Math.round(r * 2) / 2;
    const key = `${color} ${surface} ${near}`;
    let stamp = stamps.get(key);
    if (!stamp) {
      stamp = document.createElement("canvas");
      stamp.width = stamp.height = Math.ceil((near + 3) * 2 * ratio);
      const on = stamp.getContext("2d")!;
      on.scale(ratio, ratio);
      round(on, near + 3, near + 3, near, color, surface, how);
      stamps.set(key, stamp);
    }
    context.drawImage(stamp, x - near - 3, y - near - 3, stamp.width / ratio, stamp.width / ratio);
  };

  /** Works on it in the frames to come, and has it drawn as often as that takes no more of the time than working it out. */
  let thinking = false;
  const think = (drew: number) => {
    if (thinking) return;
    thinking = true;
    let left = Math.min(3, drew / BUDGET);
    askMove(() => {
      left -= 1;
      if (!stopped && pull?.work(BUDGET) && left > 0) return true;
      thinking = false;
      if (!stopped) stage.redraw(0);
      return false;
    });
  };
  let stopped = false;
  /** How many times it has been drawn, and for which of them and for whom there are names. */
  let drawn = 0;
  let [namedAt, named] = [0, ""];

  const base = (layer: Layer, elapsed: number) => {
    const began = performance.now();
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 };
    if (ask.ties !== ties || ask.seed !== seed) {
      ties = ask.ties;
      const key = keyOf(ties);
      if (key !== known || seed !== ask.seed) {
        // Somebody who was there and still is goes from where they were.
        const same = at.length === ties.nodes.length * 2;
        if (!same) at = new Float64Array(0);
        if (at.length === 0 || still()) quick = true;
        pull = createPull(ties, ask.seed);
        laidFor = "";
        pointed = -1;
      }
      [seed, known] = [ask.seed, key];
      const most = ties.weight.reduce((top, each) => Math.max(top, each), 0) || 1;
      widths = Uint8Array.from(ties.weight, (each) => Math.min(WIDTHS.length - 1, Math.floor(Math.sqrt(each / most) * WIDTHS.length)));
      byWidth = WIDTHS.map((_, width) => [...widths.keys()].filter((tie) => widths[tie] === width));
    }
    if (!ties || !pull || !ties.nodes.length) return labels.set([]);
    discsTo = radii(ties);
    if (discs.length !== discsTo.length) [discs, discing] = [discsTo.slice(), new Float64Array(discsTo.length)];
    // Where less motion is wanted nobody sees it come undone: it's there once it's done.
    if (still()) pull.work(BUDGET * 3);
    const working = (unsettled = pull.busy);
    if (working && still()) return true;
    // While it's being worked out one sees it come undone. Unless there was one before: that one waits, and then goes.
    const sized = `${size.width} ${size.height}`;
    if (working ? quick : laidFor !== sized) {
      const again = laidFor !== "" && laidFor !== sized;
      lay();
      const jump = again || still();
      parting = working || jump ? 0 : 8;
      if (jump && !working) part(40);
      if (working || jump) {
        at.set(goal);
        speed.fill(0);
      }
      if (!working) laidFor = sized;
    }
    if (!working) quick = false;
    plane.fit({ left: 0, top: 0, right: size.width, bottom: size.height }, size.width, size.height);
    let moving = false;
    if (still()) {
      at.set(goal);
      discs.set(discsTo);
    } else {
      if (parting) {
        part(5);
        parting -= 1;
      }
      if (!working) moving = settle(at, goal, speed, elapsed, 0.6, 0.1) || parting > 0;
      moving = settle(discs, discsTo, discing, elapsed, 0.42, 0.05) || moving;
    }
    look();
    drawn += 1;

    const plain = forcedColors();
    const dark = isDark(layer);
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    context.lineCap = "round";
    // Thin ties for thousands and a stronger grey for a few, or a few would hardly be there.
    const crowd = Math.min(1, 260 / ties.from.length);
    for (let width = 0; width < WIDTHS.length; width += 1) {
      context.strokeStyle = ink("ink-3");
      context.globalAlpha = plain ? 1 : (0.2 + 0.09 * width) * (0.45 + 0.55 * crowd);
      context.lineWidth = WIDTHS[width] * (0.6 + 0.4 * crowd);
      strokes(context, byWidth[width]);
    }
    context.globalAlpha = 1;
    const going = working || moving;
    for (const node of order()) disc(layer, node, { plain, dark, going });
    if (!going) stamps.clear();
    if (working) think(performance.now() - began);
    // What's over it is another canvas as large as the page. As long as there's nothing on it, only the names go along.
    if (bare && !ask.kept.length && ask.lit === null && pointed < 0) {
      names(ask, nobody);
      namedAt = drawn;
    } else stage.redraw(1);
    return moving;
  };
  const isDark = ({ ink }: Layer) => {
    const [red, green, blue] = ink.rgb("surface");
    return red + green + blue < 300;
  };
  /** The largest first, so a small one is never under them. */
  let ordered: { of: Ties | null; list: number[] } = { of: null, list: [] };
  const order = () => {
    if (ordered.of !== ties) ordered = { of: ties, list: ties!.nodes.map((_, node) => node).sort((one, other) => discsTo[other] - discsTo[one] || one - other) };
    return ordered.list;
  };

  /** Asked once for each two, and not for every frame a hand moves in. */
  let far: { of: Ties | null; from: number; to: number; steps: number } = { of: null, from: -1, to: -1, steps: 0 };
  const over = (layer: Layer) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    if (!ties || !ties.nodes.length) {
      told.say(null);
      card.hide();
      return;
    }
    const kept = ask.kept.flatMap((id) => ties!.at.get(id) ?? []);
    const about = pointed >= 0 ? [...new Set([pointed, ...kept])] : kept;
    const picked = about.length > 0 || ask.lit !== null;
    picture.toggleAttribute("data-back", picked);
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    context.lineCap = "round";
    const [plain, dark] = [forcedColors(), isDark(layer)];
    const members = new Map<number, number>();
    if (picked) {
      /** What a hand is on comes first. What's kept has the way between them, and only a lone one shows everybody it's tied to. */
      const open = pointed >= 0 ? [pointed] : kept.length === 1 || !ask.way.nodes.length ? kept : [];
      const mine = open.flatMap((node) => ties!.beside[node].map(({ tie }) => tie));
      context.strokeStyle = ink("ink-2");
      context.globalAlpha = 0.55;
      for (let width = 0; width < WIDTHS.length; width += 1) {
        context.lineWidth = WIDTHS[width] + 0.25;
        strokes(context, mine.filter((tie) => widths[tie] === width));
      }
      context.globalAlpha = 1;
      if (ask.way.ties.length) {
        for (const [color, wider] of [["surface", 5], ["kind-1", 1.75]] as const) {
          context.strokeStyle = ink(color);
          context.beginPath();
          context.lineWidth = Math.max(1.5, ...ask.way.ties.map((tie) => WIDTHS[widths[tie]] * 0.8)) + wider;
          for (const tie of ask.way.ties) line(context, tie);
          context.stroke();
        }
      }
      if (ask.lit !== null) ties.nodes.forEach(({ kind }, node) => kind === ask.lit && members.set(node, 1));
      for (const node of open) for (const { node: other } of ties.beside[node]) members.set(other, 2);
      for (const node of ask.way.nodes) members.set(node, 4);
      for (const node of about) members.set(node, 5);
      for (const node of order()) if (members.has(node)) disc(layer, node, { plain, dark });
      for (const node of kept) {
        context.beginPath();
        context.arc(xOf(node), yOf(node), radiusOf(node) + 3.5, 0, Math.PI * 2);
        context.lineWidth = 2;
        context.strokeStyle = ink("ink");
        context.stroke();
      }
    }
    bare = !picked;
    const whose = `${ask.kept} ${ask.lit} ${pointed}`;
    if (namedAt !== drawn) names(ask, members);
    // The same drawing, and another one is pointed at: its names come in the next frame. Nobody sees that, and with the card and the ties there's no time for them in this one.
    else if (named !== whose) askDraw(() => void (!stopped && named === whose && names(latest(), members)));
    [named, namedAt] = [whose, drawn];

    if (pointed < 0) {
      told.say(null);
      return card.hide();
    }
    const last = kept.filter((node) => node !== pointed).at(-1);
    if (last !== undefined && (far.of !== ties || far.from !== last || far.to !== pointed)) far = { of: ties, from: last, to: pointed, steps: wayBetween(ties, last, pointed).ties.length };
    const steps = last === undefined ? 0 : far.steps;
    told.say({ node: pointed, many: ties.beside[pointed].length, beside: ties.beside[pointed].slice(0, 5).map(({ node, tie }) => ({ node, weight: ties!.weight[tie] })), steps: steps || null });
    const [x, y, r] = [xOf(pointed), yOf(pointed), radiusOf(pointed)];
    if (keyed) {
      for (const [color, width] of [["surface", 5], ["focus", 2]] as const) {
        context.beginPath();
        context.arc(x, y, r + 4, 0, Math.PI * 2);
        context.lineWidth = width;
        context.strokeStyle = ink(color);
        context.stroke();
      }
    }
    if (hand && !keyed) return card.place({ from: hand.x, y: hand.y, finger: hand.touch ? hand : null, ...size });
    card.place({ from: x - r, to: x + r, ...size, busy: () => [y - r, y + r] });
  };

  const nobody: ReadonlyMap<number, number> = new Map();
  /** Names that are carried about with it can't be read. */
  const names = (ask: WebOf, members: ReadonlyMap<number, number>) => (unsettled ? labels.set([], true) : write(ask, members));
  /** Beside a disc, or over or under it: wherever it's clear of every other name, and of the larger discs. */
  const write = (ask: WebOf, members: ReadonlyMap<number, number>) => {
    const said: Label[] = [];
    const boxes: [number, number, number, number][] = [];
    const family = stage.ink.family;
    const all = order();
    const picked = members.size > 0;
    const wanted = picked ? [...members].sort((one, other) => other[1] - one[1] || discsTo[other[0]] - discsTo[one[0]]).map(([node]) => node) : all;
    // Closer there's room for more of them.
    const most = picked ? 60 : Math.round(ask.names * zoomed());
    const near = all.slice(0, 240);
    const { on } = inksOn(stage.ink);
    for (const node of wanted.slice(0, 400)) {
      if (said.length >= most) break;
      const [x, y, r] = [xOf(node), yOf(node), radiusOf(node)];
      if (x < 0 || y < 0 || x > size.width || y > size.height) continue;
      const { id, name = id, kind } = ties!.nodes[node];
      const wide = widthOf(`${NAME} ${family}`, name);
      const must = (members.get(node) ?? 0) >= 4;
      // In the middle of them all there's no room beside the largest, and in them there is.
      if (!must && wide <= r * 2 - 8) {
        said.push({ key: id, text: name, x, y: y - 8, align: "middle", kind: "node in", color: on(light(stage.ink.rgb(kind === undefined ? "ink-2" : kindToken(kind)))) });
        continue;
      }
      // Clear of the ring round one that's kept.
      const off = ask.kept.includes(id) ? 4 : 0;
      const spots = ([["start", x + r + 5 + off, y - 8], ["end", x - r - 5 - off, y - 8], ["middle", x, y + r + 2 + off], ["middle", x, y - r - 18 - off]] as const).map(([align, sx, sy]) => {
        const left = align === "start" ? sx : align === "end" ? sx - wide : sx - wide / 2;
        return { align, x: sx, y: sy, box: [left, sy + 1, left + wide, sy + 15] as [number, number, number, number] };
      }).filter(({ box: [left, top, right, bottom] }) => left >= -4 && right <= size.width + 4 && top >= -4 && bottom <= size.height + 4);
      const free = spots.find(({ box: [left, top, right, bottom] }) => boxes.every(([l, t, rr, b]) => right + 3 < l || left - 3 > rr || bottom < t || top > b)
        && near.every((other) => {
          if (other === node || (picked && !members.has(other)) || (discs[other] < 4 && !picked)) return true;
          const [ox, oy, or] = [xOf(other), yOf(other), radiusOf(other) + 1];
          return Math.hypot(ox - Math.max(left, Math.min(right, ox)), oy - Math.max(top, Math.min(bottom, oy))) > or;
        }));
      const spot = free ?? (must ? spots.find(({ box: [left, top, right, bottom] }) => boxes.every(([l, t, rr, b]) => right + 3 < l || left - 3 > rr || bottom < t || top > b)) : undefined);
      if (!spot) continue;
      boxes.push(spot.box);
      said.push({ key: id, text: name, x: spot.x, y: spot.y, align: spot.align, kind: must ? "node on" : "node" });
    }
    // At once: a hand goes over ten of them in a second, and twenty names that fade each time are twenty layers.
    labels.set(said, true);
  };

  const hit = ({ x, y, touch }: Spot) => {
    if (!ties || x < -RIM || y < -RIM || x > size.width + RIM || y > size.height + RIM) return -1;
    let [best, near] = [-1, touch ? 20 : 9];
    for (let node = 0; node < ties.nodes.length; node += 1) {
      const far = Math.hypot(xOf(node) - x, yOf(node) - y) - radiusOf(node);
      if (far < near) [best, near] = [node, far];
    }
    return best;
  };
  const press = () => {
    if (pointed < 0 || !ties) return;
    const { kept, onKeep } = latest();
    const { id } = ties.nodes[pointed];
    onKeep(kept.includes(id) ? kept.filter((each) => each !== id) : [...kept, id]);
  };

  const stage = createStage(picture, [base, over], { sharp: 3 });
  let touched = -1;
  const detach = attachHands(root, {
    x: plane.x,
    y: plane.y,
    drag: () => (plane.x.isWhole && plane.y.isWhole ? "read" : "move"),
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot;
      keyed = false;
      pointed = spot ? hit(spot) : -1;
      root.style.cursor = pointed >= 0 ? "pointer" : "";
      stage.redraw(1);
    },
    onTap(spot) {
      const now = hit(spot);
      const again = !spot.touch || now === touched;
      touched = again ? -1 : now;
      if (!again) return;
      pointed = now;
      if (now >= 0) press();
      // Beside everything: that lets go of it all.
      else if (latest().kept.length) latest().onKeep([]);
    },
    onPass: () => latest().onPass(),
  });
  const stops = [plane.x, plane.y].map((view) => view.subscribe(() => stage.redraw()));

  return {
    views: [plane.x, plane.y],
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    subscribe: told.subscribe,
    redraw(anew = false) {
      if (anew) quick = true;
      stage.redraw();
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      pointed = -1;
      stage.redraw(1);
    },
    key(event) {
      if (!ties?.nodes.length || event.ctrlKey || event.metaKey || event.altKey) return false;
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const show = (node: number) => {
        keyed = true;
        hand = null;
        pointed = node;
        const [x, y] = [xOf(node), yOf(node)];
        if (x < 0 || y < 0 || x > size.width || y > size.height) {
          plane.x.pan(at[node * 2] - (plane.x.from + plane.x.to) / 2);
          plane.y.pan(-at[node * 2 + 1] - (plane.y.from + plane.y.to) / 2);
        }
        stage.redraw(1);
        return took();
      };
      const { kept, onKeep } = latest();
      if (event.key === "Escape") {
        if (kept.length) onKeep(kept.slice(0, -1));
        else if (pointed >= 0) {
          pointed = -1;
          stage.redraw(1);
        } else return false;
        return took();
      }
      if (event.key === "Enter" || event.key === " ") {
        if (pointed < 0) return false;
        keyed = true;
        press();
        return took();
      }
      if (event.key === "Home" || event.key === "End") return show(order()[event.key === "Home" ? 0 : order().length - 1]);
      const about = pointed >= 0 ? { x: at[pointed * 2], y: -at[pointed * 2 + 1] } : undefined;
      if (viewKeys(event, plane.x, about?.x)) {
        viewKeys(event, plane.y, about?.y);
        return true;
      }
      if (!event.key.startsWith("Arrow")) return false;
      if (pointed < 0) return show(ties.at.get(kept.at(-1) ?? "") ?? order()[0]);
      const spots = (nodes: readonly number[]) => nodes.map((node) => ({ at: node, x: xOf(node), y: yOf(node) }));
      // Along a tie. Only what's tied to nobody that way is left for whoever's nearest.
      const here = { x: xOf(pointed), y: yOf(pointed) };
      const tied = nextTo(here, spots(ties.beside[pointed].map(({ node }) => node)), event.key);
      const next = tied >= 0 ? tied : ties.beside[pointed].length ? -1 : nextTo(here, spots(ties.nodes.map((_, node) => node).filter((node) => node !== pointed)), event.key);
      return next >= 0 ? show(next) : took();
    },
    stop() {
      stopped = true;
      detach();
      stops.forEach((stop) => stop());
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
