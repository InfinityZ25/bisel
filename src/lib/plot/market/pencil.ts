import type { Spot } from "../hands.js";
import { words } from "../draw.js";
import { kindToken } from "../ink.js";
import type { Label } from "../labels.js";
import type { Layer } from "../stage.js";
import { widthOf } from "../widths.js";

import type { Drawer } from "./drawer.js";
import { awayFrom, bent, createHistory, FIB, fibOf, handlesOf, pointsOf, straight, strokesOf, type Drawing, type DrawingKind, type Place, type PricePoint } from "./drawings.js";
import type { Market } from "./market.js";

/*
 * The hand that draws. It's a layer of the chart's: it's asked whether a press
 * is its own, draws over the prices, and tells the page once something is
 * done. While something is being moved nobody outside hears of it.
 */

export type Tool = "point" | "ruler" | DrawingKind;
export type PencilOf = { drawings: readonly Drawing[]; onChange: (next: readonly Drawing[]) => void };
export type PencilNow = {
  tool: Tool;
  /** The tool stays in the hand after it has drawn one. */
  stays: boolean;
  chosen: Drawing | null;
  /** The text being written: a drawing that's there already, or one that's only begun. */
  writing: Drawing | null;
  hidden: boolean;
  undo: boolean;
  redo: boolean;
  any: boolean;
  /** The next press says a moment, and draws nothing. */
  picking: boolean;
  /** Something is under the hand right now, so what stands over the chart keeps out of the way. */
  held: boolean;
  /** Which of all of them the chosen one is. */
  place: number;
  total: number;
};
export type Pencil = {
  readonly now: PencilNow;
  subscribe: (listener: () => void) => () => void;
  take: (tool: Tool, stays?: boolean) => void;
  choose: (id: string | null) => void;
  /** Sets something about one that's drawn. The next to be drawn is the same. */
  change: (id: string, patch: Partial<Drawing>) => void;
  remove: (id: string) => void;
  copy: (id: string) => void;
  clear: () => void;
  undo: () => void;
  redo: () => void;
  hide: () => void;
  /** Ends the writing of a text. Nothing written, there's no text. */
  write: (text: string | null) => void;
  /** The element that's written in: it's kept where the text will be. */
  hold: (element: HTMLElement | null) => void;
  /** Asks for a moment: the next press on the chart gives it. null takes the question back. */
  pick: (then: ((at: number) => void) | null) => void;
  /** The page has other drawings now. */
  renew: () => void;
  stop: () => void;
};

const WIDTHS = [1.25, 2, 3];
export const TEXT = 13;
/** How near counts, for a mouse and for a finger. */
const near = (touch: boolean) => (touch ? 18 : 6);
const grab = (touch: boolean) => (touch ? 24 : 9);

/** What has been copied. It goes from one chart to another on the page. */
let copied: Drawing | null = null;
let made = 0;
const newId = () => `d${Date.now().toString(36)}${(made += 1).toString(36)}`;

export function createPencil(market: Market, latest: () => PencilOf): Pencil {
  const { ground } = market;
  const listeners = new Set<() => void>();
  const history = createHistory<readonly Drawing[]>();
  let all = latest().drawings;
  let tool: Tool = "point";
  let stays = false;
  let chosen: string | null = null;
  let hovered: string | null = null;
  let hidden = false;
  /** Being drawn: its points are all there, and those not put down yet follow the hand. */
  let live: { drawing: Drawing; put: number } | null = null;
  /** Being moved: which handle, or all of it, from where. */
  let grip: { drawing: Drawing; handle: number | null; next: Drawing; from: Place } | null = null;
  let ruler: { from: PricePoint; to: PricePoint; done: boolean } | null = null;
  let writing: Drawing | null = null;
  let field: HTMLElement | null = null;
  let picking: ((at: number) => void) | null = null;
  let picked: number | null = null;
  let shift = false;
  /** Where the arrows have taken a tool. */
  let keyed: Place | null = null;
  /** How the last one was set, which is how the next begins. */
  let usual: Pick<Drawing, "color" | "width" | "dash"> = {};

  const find = (id: string | null) => all.find((each) => each.id === id) ?? null;
  const snapshot = (): PencilNow => {
    const one = find(chosen);
    return { tool, stays, chosen: one, writing, hidden, undo: history.undo, redo: history.redo, any: all.length > 0, picking: picking !== null, held: live !== null || grip !== null, place: one ? all.indexOf(one) + 1 : 0, total: all.length };
  };
  let now = snapshot();
  const tell = () => {
    now = snapshot();
    listeners.forEach((listener) => listener());
    ground.redraw();
  };
  const commit = (next: readonly Drawing[]) => {
    history.keep(all);
    all = next;
    if (!find(chosen)) chosen = null;
    latest().onChange(next);
    tell();
  };
  /** The page has nothing to do with a finger while there's something in it to draw with. */
  const takeOver = () => ground.keep(tool !== "point" || chosen !== null || picking !== null);

  const placesOf = (drawing: Drawing): Place[] => drawing.points.map(({ at, price }) => ({ x: ground.x(at), y: ground.y(price) }));
  const heightsOf = (drawing: Drawing) => (drawing.kind === "fib" ? fibOf(drawing.points).map(({ price }) => ground.y(price)) : []);
  const boxOf = (drawing: Drawing, { x, y }: Place) => ({ x: x - 4, y: y - 12, width: Math.max(12, widthOf(font(), drawing.text ?? "")) + 8, height: 24 });
  let family = "Geist, system-ui, sans-serif";
  const font = () => `500 ${TEXT}px ${family}`;

  const hit = (spot: Spot): Drawing | null => {
    if (hidden) return null;
    let [best, least]: [Drawing | null, number] = [null, near(spot.touch) + 1e-6];
    for (let index = all.length - 1; index >= 0; index -= 1) {
      const places = placesOf(all[index]);
      const away = awayFrom(all[index].kind, places, ground, spot, heightsOf(all[index]), boxOf(all[index], places[0]));
      if (away < least) [best, least] = [all[index], away];
    }
    return best;
  };
  const handleAt = (spot: Spot): number | null => {
    const one = find(chosen);
    if (!one || one.locked || hidden) return null;
    const handles = handlesOf(one.kind, placesOf(one), ground);
    const away = handles.map((handle) => Math.hypot(handle.x - spot.x, handle.y - spot.y));
    const least = Math.min(...away);
    return least <= grab(spot.touch) ? away.indexOf(least) : null;
  };

  /** Where a point goes: on the bar and the price under the hand, or straight from the one before while Shift is down. */
  const caught = (spot: Place, from?: PricePoint): PricePoint => ground.hold(shift && from ? straight({ x: ground.x(from.at), y: ground.y(from.price) }, spot) : spot);
  const begin = (spot: Place) => {
    const kind = tool as DrawingKind;
    const point = ground.hold(spot);
    live = { drawing: { id: newId(), kind, points: Array.from({ length: pointsOf[kind] }, () => ({ ...point })), ...usual }, put: 1 };
  };
  const follow = (spot: Place) => {
    if (!live) return;
    const { drawing, put } = live;
    const point = caught(spot, drawing.points[put - 1]);
    live = { put, drawing: { ...drawing, points: drawing.points.map((each, index) => (index < put ? each : { ...point })) } };
  };
  const finish = () => {
    if (!live) return;
    const { drawing } = live;
    live = null;
    keyed = null;
    if (drawing.kind === "text") writing = drawing;
    chosen = drawing.id;
    if (!stays) tool = "point";
    if (drawing.kind === "text") tell();
    else commit([...all, drawing]);
    takeOver();
  };
  /** Puts down the next point. */
  const put = (spot: Place) => {
    if (tool === "ruler") {
      if (ruler && !ruler.done) {
        ruler = { ...ruler, to: ground.hold(spot), done: true };
        if (!stays) tool = "point";
      } else ruler = { from: ground.hold(spot), to: ground.hold(spot), done: false };
      takeOver();
      return tell();
    }
    if (live) {
      follow(spot);
      live.put += 1;
    } else begin(spot);
    if (live!.put >= live!.drawing.points.length) finish();
    else tell();
  };

  /** What's said beside everything that's drawn, for this picture of it. */
  let said: Label[] = [];
  const colorOf = (drawing: Drawing) => kindToken(drawing.color ?? 0);
  const paint = (layer: Layer, drawing: Drawing, look: "rest" | "over" | "held") => {
    const { context, ink, ratio } = layer;
    const places = placesOf(drawing);
    const color = ink(colorOf(drawing));
    const wide = WIDTHS[(drawing.width ?? 1) - 1] ?? WIDTHS[0];
    const heights = heightsOf(drawing);
    const strokes = strokesOf(drawing.kind, places, ground, heights);
    const [one, other] = places;
    // A line straight across or down stands on whole pixels, like everything else that is.
    const thick = Math.max(1, Math.round(wide * ratio)) / ratio;
    const sharp = (at: number) => Math.round((at - thick / 2) * ratio) / ratio + thick / 2;
    context.lineJoin = context.lineCap = "round";
    context.fillStyle = context.strokeStyle = color;
    if (drawing.kind === "box") {
      context.globalAlpha = 0.1;
      context.fillRect(Math.min(one.x, other.x), Math.min(one.y, other.y), Math.abs(other.x - one.x), Math.abs(other.y - one.y));
    } else if (drawing.kind === "channel") {
      const [first, second] = strokes;
      context.globalAlpha = 0.09;
      context.beginPath();
      context.moveTo(first[0], first[1]);
      context.lineTo(first[2], first[3]);
      context.lineTo(second[2], second[3]);
      context.lineTo(second[0], second[1]);
      context.fill();
    } else if (drawing.kind === "fib") {
      const [left, right] = [Math.min(one.x, other.x), Math.max(one.x, other.x)];
      heights.slice(1).forEach((y, index) => {
        // The middle of it is where people look.
        context.globalAlpha = [0.04, 0.07, 0.1, 0.16, 0.1, 0.05][index];
        context.fillRect(left, Math.min(y, heights[index]), right - left, Math.abs(y - heights[index]));
      });
    }
    context.globalAlpha = 1;
    if (drawing.dash) context.setLineDash([wide * 4, wide * 3 + 1]);
    context.lineWidth = drawing.kind === "fib" ? Math.max(1, wide * 0.7) : thick;
    context.beginPath();
    for (const [x0, y0, x1, y1] of strokes) {
      const [flat, upright] = [y0 === y1, x0 === x1];
      context.moveTo(upright ? sharp(x0) : x0, flat ? sharp(y0) : y0);
      context.lineTo(upright ? sharp(x1) : x1, flat ? sharp(y1) : y1);
    }
    context.stroke();
    if (drawing.kind === "channel") {
      // Half way across, fainter.
      const [first, second] = strokes;
      context.globalAlpha = 0.6;
      context.lineWidth = 1;
      context.setLineDash([3, 4]);
      context.beginPath();
      context.moveTo(first[0], (first[1] + second[1]) / 2);
      context.lineTo(first[2], (first[3] + second[3]) / 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    context.setLineDash([]);
    if (drawing.kind === "fib") {
      const left = Math.min(one.x, other.x);
      context.globalAlpha = 0.5;
      context.setLineDash([3, 4]);
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(one.x, one.y);
      context.lineTo(other.x, other.y);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = 1;
      const room = Math.abs(heights[0] - heights[heights.length - 1]) / FIB.length;
      // Beside it, or in it where there's nothing beside it.
      if (room > 11) fibOf(drawing.points).forEach(({ share, price }, index) => said.push({ key: `${drawing.id}|${index}`, text: `${share}  ${ground.say(price)}`, x: left > 92 ? left - 2 : Math.max(2, left + 2), y: heights[index] - 8, align: left > 92 ? "end" : "start", kind: "over" }));
    } else if (drawing.kind === "level") said.push({ key: drawing.id, text: ground.say(drawing.points[0].price), x: ground.width - 8, y: one.y - 18, align: "end", kind: "note" });
    else if (drawing.kind === "text" && drawing.text) {
      const box = boxOf(drawing, one);
      if (look !== "rest") {
        context.globalAlpha = look === "held" ? 0.16 : 0.09;
        context.beginPath();
        context.roundRect(box.x, box.y, box.width, box.height, 5);
        context.fill();
        context.globalAlpha = 1;
      }
      said.push({ key: drawing.id, text: drawing.text, x: one.x, y: one.y - 12, kind: "text" });
    }
    if (look === "rest") return;
    for (const handle of handlesOf(drawing.kind, places, ground)) {
      context.beginPath();
      context.arc(handle.x, handle.y, look === "held" ? 4.5 : 3.5, 0, Math.PI * 2);
      context.fillStyle = drawing.locked ? color : ink("surface");
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = color;
      context.stroke();
    }
  };

  /** How far it is from one place to another, said beside the second. */
  const measure = (layer: Layer, from: PricePoint, to: PricePoint, long: boolean) => {
    const { context, ink } = layer;
    const { bars } = ground;
    if (!bars) return;
    const [one, other] = [from, to].map(({ at, price }) => ({ x: ground.x(at), y: ground.y(price) }));
    const count = Math.round(bars.place(to.at)) - Math.round(bars.place(from.at));
    const by = to.price - from.price;
    const lines = [`${by > 0 ? "+" : by < 0 ? "−" : ""}${ground.say(Math.abs(by))}  ${ground.sayShare(to.price / from.price - 1)}`, `${ground.sayBars(count)}${count ? `  ${ground.clock.length(Math.abs(to.at - from.at))}` : ""}`];
    if (long && bars.traded) {
      const [first, last] = [from.at, to.at].sort((a, b) => a - b).map((at) => bars.before(at));
      let traded = 0;
      for (let index = Math.max(0, first); index <= Math.min(last, market.known - 1); index += 1) traded += bars.volume[index];
      lines.push(ground.sayTraded(traded));
    }
    if (long) {
      const way = by >= 0 ? "up" : "down";
      const [left, right, top, bottom] = [Math.min(one.x, other.x), Math.max(one.x, other.x), Math.min(one.y, other.y), Math.max(one.y, other.y)];
      context.fillStyle = context.strokeStyle = ink(way);
      context.globalAlpha = 0.13;
      context.fillRect(left, top, right - left, bottom - top);
      context.globalAlpha = 1;
      context.lineWidth = 1.25;
      context.lineCap = context.lineJoin = "round";
      context.beginPath();
      const [middle, level] = [(one.x + other.x) / 2, (one.y + other.y) / 2];
      /** A line with a head at the end it goes to. */
      const arrow = (x0: number, y0: number, x1: number, y1: number) => {
        const size = Math.min(4, Math.hypot(x1 - x0, y1 - y0) / 3);
        const [dx, dy] = [Math.sign(x1 - x0), Math.sign(y1 - y0)];
        context.moveTo(x0, y0);
        context.lineTo(x1, y1);
        context.moveTo(x1 - dx * size - dy * size, y1 - dy * size - dx * size);
        context.lineTo(x1, y1);
        context.lineTo(x1 - dx * size + dy * size, y1 - dy * size + dx * size);
      };
      if (bottom - top > 6) arrow(middle, one.y, middle, other.y);
      if (right - left > 6) arrow(one.x, level, other.x, level);
      context.stroke();
    }
    const type = `500 11px ${ink.family}`;
    const width = Math.max(...lines.map((line) => widthOf(type, line))) + 16;
    const height = lines.length * 16 + 8;
    const above = long ? other.y < one.y : other.y < height + 30;
    const x = Math.min(ground.width - width - 6, Math.max(6, long ? (one.x + other.x) / 2 - width / 2 : other.x + (other.x + width + 20 > ground.width ? -width - 14 : 14)));
    const y = Math.min(ground.height - height - 6, Math.max(6, long ? (above ? other.y - height - 8 : other.y + 8) : above ? other.y + 14 : other.y - height - 10));
    context.fillStyle = ink("surface");
    context.strokeStyle = ink("line-field");
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, width, height, 6);
    context.fill();
    context.stroke();
    lines.forEach((line, index) => words(layer, line, x + 8, y + 12 + index * 16, { weight: index ? 400 : 500, color: ink(index ? "ink-2" : "ink") }));
  };

  const drawer: Drawer = {
    words: () => said,
    draw(layer) {
      said = [];
      if (!ground.bars?.length) return;
      ({ family } = layer.ink);
      if (!hidden) for (const drawing of all) {
        if (drawing.id === writing?.id) continue;
        paint(layer, grip?.drawing.id === drawing.id ? grip.next : drawing, drawing.id === chosen ? "held" : drawing.id === hovered ? "over" : "rest");
      }
      if (live) {
        paint(layer, live.drawing, "held");
        if (live.put === 1 && live.drawing.points.length > 1) measure(layer, live.drawing.points[0], live.drawing.points[1], false);
      }
      if (grip && grip.handle !== null && ["line", "ray", "box", "fib"].includes(grip.next.kind)) measure(layer, grip.next.points[0], grip.next.points[1], false);
      if (ruler) measure(layer, ruler.from, ruler.to, true);
      if (writing && field) {
        const [{ x, y }] = placesOf(writing);
        field.style.transform = `translate(${x.toFixed(1)}px, ${(y - 12).toFixed(1)}px)`;
      }
    },
    veil({ context, ink }, height) {
      if (picked === null) return;
      // What comes after a moment goes pale, before it goes.
      context.fillStyle = ink("surface");
      context.globalAlpha = 0.72;
      context.fillRect(picked, 0, ground.width - picked, height);
      context.globalAlpha = 1;
      context.fillStyle = ink("accent");
      context.fillRect(Math.round(picked), 0, 1.5, height);
    },
    wants(spot, event, meant) {
      shift = event.shiftKey;
      hovered = null;
      if (picking) return false;
      if (tool !== "point") return true;
      if (event.shiftKey) {
        ruler = { from: ground.hold(spot), to: ground.hold(spot), done: false };
        return true;
      }
      const handle = handleAt(spot);
      const one = handle === null ? hit(spot) : find(chosen);
      // What's chosen already is in the hand. Another isn't taken along by a finger that only passes over it.
      if (!one || (!meant && one.id !== chosen)) return false;
      if (chosen !== one.id) {
        chosen = one.id;
        takeOver();
      }
      if (one.locked) {
        tell();
        return false;
      }
      grip = { drawing: one, handle, next: one, from: spot };
      tell();
      return true;
    },
    over(spot) {
      if (picking) {
        picked = spot.x;
        return "col-resize";
      }
      if (live) {
        follow(spot);
        return "crosshair";
      }
      if (ruler && !ruler.done) {
        ruler = { ...ruler, to: ground.hold(spot) };
        return "crosshair";
      }
      if (tool !== "point") return "crosshair";
      if (handleAt(spot) !== null) return "grab";
      hovered = hit(spot)?.id ?? null;
      return hovered ? "pointer" : undefined;
    },
    stretch(from, to, done) {
      if (grip) {
        const { drawing, handle } = grip;
        if (handle !== null) {
          const other = drawing.points[handle === 0 ? 1 : 0];
          const spot = drawing.kind === "level" ? { ...to, x: ground.width / 2 } : to;
          grip.next = { ...drawing, points: bent(drawing.kind, drawing.points, handle, handle < 2 && drawing.points.length > 1 ? caught(spot, other) : ground.hold(spot, drawing.kind === "channel" && handle === 2)) };
        } else {
          // Along by whole bars, so everything of it stays on one, and by as much of the price's height.
          const bars = ground.bars!;
          const by = Math.round(bars.place(ground.at(to.x)) - bars.place(ground.at(grip.from.x)));
          grip.next = { ...drawing, points: drawing.points.map(({ at, price }) => ({ at: by ? bars.moment(bars.place(at) + by) : at, price: ground.tick(ground.price(ground.y(price) + to.y - grip!.from.y)) })) };
        }
        if (done) {
          const { next } = grip;
          grip = null;
          if (next !== drawing) commit(all.map((each) => (each.id === next.id ? next : each)));
          else tell();
        }
        return;
      }
      if (ruler && !ruler.done && (tool === "point" || tool === "ruler")) {
        ruler = { ...ruler, to: ground.hold(to), done };
        if (done && !stays) tool = "point";
        if (done) {
          takeOver();
          tell();
        }
        return;
      }
      if (tool === "ruler") {
        ruler = { from: ground.hold(from), to: ground.hold(to), done: false };
        return;
      }
      if (tool === "point") return;
      if (!live) {
        begin(from);
        tell();
      }
      follow(to);
      if (done) {
        live!.put += 1;
        if (live!.put >= live!.drawing.points.length) finish();
        else tell();
      }
    },
    tap(spot) {
      if (picking) {
        const then = picking;
        [picking, picked] = [null, null];
        takeOver();
        tell();
        return then(ground.at(spot.x));
      }
      if (tool !== "point") return put(spot);
      if (ruler) {
        ruler = null;
        return tell();
      }
      const one = handleAt(spot) !== null ? find(chosen) : hit(spot);
      // Pressed again, a text is written in.
      if (one && one.kind === "text" && one.id === chosen && !one.locked) writing = one;
      chosen = one?.id ?? null;
      takeOver();
      tell();
    },
    key(event) {
      const taken = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const command = event.metaKey || event.ctrlKey;
      const letter = event.key.toLowerCase();
      shift = event.shiftKey;
      if (command && !event.altKey) {
        if (letter === "z" ? history[event.shiftKey ? "redo" : "undo"] : letter === "y" && history.redo) {
          if (letter === "z" && !event.shiftKey) pencil.undo();
          else pencil.redo();
          return taken();
        }
        if (letter === "c" && chosen) {
          copied = find(chosen);
          return taken();
        }
        if (letter === "v" && copied) {
          place(copied);
          return taken();
        }
        if (letter === "d" && chosen) {
          pencil.copy(chosen);
          return taken();
        }
        return false;
      }
      // By the key and not by what it writes: with Alt held they write something else.
      const shortcut = event.altKey && ({ KeyT: "line", KeyR: "ray", KeyH: "level", KeyV: "moment", KeyC: "channel", KeyB: "box", KeyF: "fib", KeyN: "text", KeyM: "ruler" } as Record<string, Tool>)["nativeEvent" in event ? event.nativeEvent.code : event.code];
      if (shortcut) {
        pencil.take(shortcut);
        return taken();
      }
      if (event.altKey) return false;
      if (event.key === "Escape") {
        if (picking || live || ruler || tool !== "point" || chosen) {
          if (picking) [picking, picked] = [null, null];
          else if (live) live = null;
          else if (ruler) ruler = null;
          else if (tool !== "point") tool = "point";
          else chosen = null;
          keyed = null;
          ground.point(null);
          takeOver();
          tell();
          return taken();
        }
        return false;
      }
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (tool !== "point" || picking) {
        const enter = event.key === "Enter" || event.key === " ";
        if (by || enter) keyed ??= live ? { x: ground.x(live.drawing.points[live.put - 1].at), y: ground.y(live.drawing.points[live.put - 1].price) } : { x: ground.width * 0.7, y: ground.height / 2 };
        if (by) {
          const step = Math.max(2, Math.abs(ground.x(ground.bars!.moment(1)) - ground.x(ground.bars!.moment(0))));
          const times = event.shiftKey ? 10 : 1;
          keyed = { x: Math.min(ground.width - 1, Math.max(0, keyed!.x + by[0] * step * times)), y: Math.min(ground.height - 1, Math.max(0, keyed!.y + by[1] * 4 * times)) };
          shift = false;
          ground.point(keyed);
          return taken();
        }
        if (enter) {
          shift = false;
          ground.point(keyed);
          if (picking) drawer.tap({ ...keyed!, touch: false });
          else put(keyed!);
          return taken();
        }
        return false;
      }
      if (letter === "n" && all.length && !hidden) {
        const at = all.findIndex((each) => each.id === chosen);
        pencil.choose(all[(at + (event.shiftKey ? -1 : 1) + all.length + (at < 0 && event.shiftKey ? 1 : 0)) % all.length].id);
        return taken();
      }
      const one = find(chosen);
      if (!one) return false;
      if (event.key === "Delete" || event.key === "Backspace") {
        pencil.remove(one.id);
        return taken();
      }
      if (event.key === "Enter" && one.kind === "text" && !one.locked) {
        writing = one;
        tell();
        return taken();
      }
      if (by && !one.locked) {
        const bars = ground.bars!;
        const times = event.shiftKey ? 10 : 1;
        commit(all.map((each) => (each.id === one.id ? { ...one, points: one.points.map(({ at, price }) => ({ at: by[0] ? bars.moment(bars.place(at) + by[0] * times) : at, price: by[1] ? ground.tick(ground.price(ground.y(price) + by[1] * times * 2)) : price })) } : each)));
        return taken();
      }
      return false;
    },
    get busy() { return tool !== "point" || live !== null || picking !== null; },
    get holds() { return chosen !== null || hovered !== null; },
  };
  /** Another like it, a little further along and down, or it would lie on the first and not be seen. */
  const place = (drawing: Drawing) => {
    const bars = ground.bars!;
    const along = Math.max(1, Math.round(16 / Math.max(0.01, Math.abs(ground.x(bars.moment(1)) - ground.x(bars.moment(0))))));
    const next = { ...drawing, id: newId(), locked: false, points: drawing.points.map(({ at, price }) => ({ at: bars.moment(bars.place(at) + along), price: ground.tick(ground.price(ground.y(price) + 16)) })) };
    chosen = next.id;
    commit([...all, next]);
    takeOver();
  };

  const pencil: Pencil = {
    get now() { return now; },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    take(next, keep = false) {
      [tool, stays, live, ruler, chosen, keyed, picking, picked] = [next === tool && !keep ? "point" : next, keep, null, null, null, null, null, null];
      if (hidden && tool !== "point" && tool !== "ruler") hidden = false;
      takeOver();
      tell();
    },
    choose(id) {
      chosen = id;
      takeOver();
      tell();
    },
    change(id, patch) {
      const { color, width, dash } = { ...find(id), ...patch };
      usual = { color, width, dash };
      commit(all.map((each) => (each.id === id ? { ...each, ...patch } : each)));
    },
    remove(id) {
      commit(all.filter((each) => each.id !== id));
      takeOver();
    },
    copy(id) {
      const one = find(id);
      if (one) place(one);
    },
    clear: () => commit(all.filter((each) => each.locked)),
    undo() {
      if (!history.undo) return;
      all = history.back(all);
      if (!find(chosen)) chosen = null;
      latest().onChange(all);
      takeOver();
      tell();
    },
    redo() {
      if (!history.redo) return;
      all = history.again(all);
      if (!find(chosen)) chosen = null;
      latest().onChange(all);
      takeOver();
      tell();
    },
    hide() {
      hidden = !hidden;
      if (hidden) chosen = null;
      takeOver();
      tell();
    },
    write(text) {
      const one = writing;
      writing = null;
      if (!one) return;
      const known = find(one.id);
      const said = text?.trim();
      if (text === null || said === (known?.text ?? "")) {
        if (!known) chosen = null;
        tell();
      } else if (!said) commit(all.filter((each) => each.id !== one.id));
      else commit(known ? all.map((each) => (each.id === one.id ? { ...each, text: said } : each)) : [...all, { ...one, text: said }]);
      takeOver();
    },
    hold(element) {
      field = element;
      ground.redraw();
    },
    pick(then) {
      [picking, picked, tool, live, chosen, keyed] = [then, null, "point", null, null, null];
      takeOver();
      tell();
    },
    renew() {
      const { drawings } = latest();
      if (drawings === all) return;
      all = drawings;
      if (!find(chosen)) chosen = null;
      tell();
    },
    stop() {
      market.setDrawer(null);
      ground.keep(false);
    },
  };
  market.setDrawer(drawer);
  return pencil;
}
