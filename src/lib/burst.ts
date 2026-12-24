import { everyFrame, layAbove } from "./above.js";
import { feelOf } from "./feel.js";
import { resting } from "./flash.js";
import { blend, brightness, css, isDark, toneRgb, type LightTone, type Rgb } from "./tone.js";

/** Where something happens: an element, from its middle, or a point on the screen. */
export type Spot = Element | { x: number; y: number } | null | undefined;
export const spotOf = (at: Spot): { x: number; y: number } => {
  if (!at) return { x: innerWidth / 2, y: innerHeight / 2 };
  if (!(at instanceof Element)) return at;
  const box = at.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

export type BurstKind = "sparks" | "confetti" | "dust" | "embers" | "coins" | "stars";
export type BurstOptions = {
  /** What flies: sparks off metal, confetti, dust off a landing, embers that rise, coins, or stars. */
  kind?: BurstKind;
  /** How many, before whoever's there turns it down. */
  count?: number;
  /** How hard they're thrown, from 0 to 1. */
  power?: number;
  /** Which way, in degrees: 0 to the right, 90 down, -90 up. Without it, every way. */
  angle?: number;
  /** How wide, in degrees. */
  spread?: number;
  /** Their colours. Without it, the theme's. */
  tones?: LightTone[];
  /** Where they end up, after they've been thrown: a purse, a count. */
  to?: Spot;
  /** Each time one gets there. */
  onArrive?: () => void;
};

type Piece = {
  kind: BurstKind;
  x: number;
  y: number;
  /** Pixels a second. */
  across: number;
  down: number;
  age: number;
  lives: number;
  size: number;
  /** How it's turned on the screen, and out of it, in radians, and how fast. */
  turn: number;
  turns: number;
  flip: number;
  flips: number;
  /** What it was dealt, from 0 to 1, for what differs from one to the next. */
  luck: number;
  paint: string[];
  glow?: HTMLCanvasElement;
  to?: Spot;
  onArrive?: () => void;
};

/** How many can fly at once. After that the oldest go first. */
const MOST = 480;
let pieces: Piece[] = [];
let rings: ((pen: CanvasRenderingContext2D, now: number) => boolean)[] = [];
let sheet: { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; away: () => void; scroll: [number, number] } | null = null;

const { PI, random, cos, sin, abs, min, max, hypot } = Math;
const between = (low: number, high: number) => low + random() * (high - low);
const white: Rgb = [255, 255, 255];
const black: Rgb = [12, 8, 6];

/** Pulled down this fast, in pixels a second each second, and how much the air holds it back. */
const falls: Record<BurstKind, [pull: number, air: number]> = { sparks: [1100, 1.6], confetti: [620, 2.6], dust: [-26, 4.2], embers: [-120, 1.5], coins: [1500, 0.5], stars: [60, 3.4] };
const usual: Record<BurstKind, { count: number; tones: LightTone[]; speed: [number, number]; lives: [number, number]; size: [number, number] }> = {
  sparks: { count: 34, tones: ["warn"], speed: [160, 1150], lives: [0.28, 0.95], size: [1.1, 2.2] },
  confetti: { count: 80, tones: ["accent", "highlight", "third", "good", "warn"], speed: [260, 1500], lives: [2.2, 3.8], size: [5, 9] },
  dust: { count: 16, tones: ["var(--bisel-ink-3)"], speed: [60, 520], lives: [0.5, 1.15], size: [16, 38] },
  embers: { count: 22, tones: ["warn", "bad"], speed: [30, 240], lives: [1, 2.6], size: [1.4, 2.8] },
  coins: { count: 9, tones: ["warn"], speed: [380, 900], lives: [1.5, 1.9], size: [8, 10] },
  stars: { count: 14, tones: ["highlight", "accent"], speed: [120, 620], lives: [0.6, 1.2], size: [6, 15] },
};

/** A soft round light, drawn once for each colour and copied from then on. */
const spots = new Map<string, HTMLCanvasElement>();
function softSpot(rgb: Rgb, alpha: number) {
  const key = css(rgb, alpha);
  let spot = spots.get(key);
  if (!spot) {
    spot = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
    const pen = spot.getContext("2d")!;
    const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let step = 0; step <= 8; step++) light.addColorStop(step / 8, css(rgb, alpha * (1 - step / 8) ** 2.2));
    pen.fillStyle = light;
    pen.fillRect(0, 0, 64, 64);
    spots.set(key, spot);
  }
  return spot;
}

/** The colours one piece goes through. Hot things cool, and paper has a light side and a dark one. */
function paintOf(kind: BurstKind, rgb: Rgb, dark: boolean): string[] {
  if (kind === "sparks" || kind === "embers") {
    // White hot, then its own colour, then what's left of it. On paper white wouldn't be seen, so it starts at its own.
    const from = dark ? blend(rgb, white, 0.85) : blend(rgb, [255, 150, 20], 0.35);
    const last = blend(rgb, [150, 24, 8], 0.75);
    return Array.from({ length: 9 }, (_, index) => css(index < 3 ? blend(from, rgb, index / 3) : blend(rgb, last, (index - 3) / 5), index < 6 ? 1 : 1 - (index - 5) * 0.2));
  }
  if (kind === "confetti") return [0.34, 0.16, 0, -0.16, -0.3, -0.42].map((share) => css(blend(rgb, share > 0 ? white : black, abs(share))));
  if (kind === "coins") return [blend(rgb, white, 0.55), rgb, blend(rgb, [120, 60, 0], 0.32), blend(rgb, [70, 30, 0], 0.62)].map((each) => css(each));
  return [css(dark ? blend(rgb, white, 0.5) : rgb), css(rgb)];
}

function open() {
  if (sheet) return sheet;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  const pen = canvas.getContext("2d")!;
  sheet = { canvas, pen, away: layAbove(canvas), scroll: [scrollX, scrollY] };
  everyFrame(draw);
  return sheet;
}

/** Something small flies out of a place, and falls. Gives back how many do. */
export function burst(at: Spot, { kind = "sparks", count, power = 0.5, angle, spread = angle === undefined ? 360 : 56, tones, to, onArrive }: BurstOptions = {}): number {
  const { count: some, tones: own, speed, lives, size } = usual[kind];
  const many = min(MOST, Math.round((count ?? some) * feelOf("sparks")));
  if (many <= 0) return 0;
  const { x, y } = spotOf(at);
  const near = at instanceof Element ? at : undefined;
  const dark = isDark(near);
  const colours = (tones?.length ? tones : own).map((tone) => toneRgb(tone, near));
  const paints = colours.map((rgb) => paintOf(kind, rgb, dark));
  const glows = colours.map((rgb) => (kind === "dust" ? softSpot(rgb, dark ? 0.2 : 0.26) : kind === "confetti" || kind === "coins" ? undefined : softSpot(rgb, dark ? 0.55 : 0.3)));
  for (let index = 0; index < many; index++) {
    // Most of them aren't thrown as far as the few.
    const luck = random();
    const far = (0.35 + power * 1.15) * (speed[0] + (speed[1] - speed[0]) * luck ** 1.7);
    const way = (((angle ?? 0) + (random() - 0.5) * spread) * PI) / 180;
    const colour = index % colours.length;
    pieces.push({
      kind, x, y, across: cos(way) * far, down: sin(way) * far, age: 0, lives: between(...lives), size: between(...size),
      turn: random() * PI * 2, turns: between(-5, 5), flip: random() * PI * 2, flips: between(6, 15) * (random() < 0.5 ? -1 : 1),
      luck, paint: paints[colour], glow: glows[colour], to, onArrive,
    });
  }
  if (pieces.length > MOST) pieces = pieces.slice(-MOST);
  open();
  return many;
}

/** Moves one on. False when it's done. */
function move(piece: Piece, seconds: number, floor: number) {
  piece.age += seconds;
  const { kind, to } = piece;
  const [pull, air] = falls[kind];
  // On its way to somewhere it's drawn there harder and harder.
  const drawn = to === undefined ? 0 : piece.age - 0.34 - piece.luck * 0.22;
  if (drawn > 0) {
    const goal = spotOf(to);
    const [x, y] = [goal.x - piece.x, goal.y - piece.y];
    const near = hypot(x, y);
    if (near < 14 || drawn > 0.9) {
      piece.onArrive?.();
      return false;
    }
    const ease = 1 - Math.exp(-seconds * (4 + drawn * 46));
    const speed = 500 + drawn * 4200;
    piece.across += ((x / near) * speed - piece.across) * ease;
    piece.down += ((y / near) * speed - piece.down) * ease;
  } else {
    const held = Math.exp(-air * seconds);
    piece.across *= held;
    piece.down = piece.down * held + pull * seconds;
    if (kind === "confetti") {
      // Flat to the wind it hangs, edge on it drops, and it slides off to the side it leans to.
      const lean = sin(piece.flip);
      piece.across += lean * cos(piece.turn) * 520 * seconds;
      piece.down -= abs(cos(piece.flip)) * 330 * seconds;
    } else if (kind === "embers") piece.across += sin(piece.age * (2 + piece.luck * 5) + piece.turn) * 190 * seconds;
  }
  piece.x += piece.across * seconds;
  piece.y += piece.down * seconds;
  piece.turn += piece.turns * seconds;
  piece.flip += piece.flips * seconds;
  if (kind === "sparks" && piece.luck > 0.72 && piece.size > 1.2 && piece.age > piece.lives * 0.55) {
    // Good steel breaks up again at the end of its flight.
    piece.size = 1;
    piece.luck = 0;
    for (let index = 0; index < 3; index++) pieces.push({ ...piece, across: piece.across * 0.5 + between(-190, 190), down: piece.down * 0.4 + between(-210, 120), age: 0, lives: between(0.12, 0.28), size: 0.9 });
  }
  return piece.age < piece.lives && piece.y < floor + 60;
}

/** Coins are round things with an edge; stars have four points; the rest is in `draw`. */
const star = [0, -1, 0.14, -0.14, 1, 0, 0.14, 0.14, 0, 1, -0.14, 0.14, -1, 0, -0.14, -0.14];

function drawPiece(pen: CanvasRenderingContext2D, piece: Piece, dark: boolean) {
  const { kind, x, y, across, down, age, lives, size, turn, flip, luck, paint, glow } = piece;
  const gone = age / lives;
  if (kind === "sparks" || kind === "embers") {
    const heat = min(8, Math.floor(gone * 9));
    const embers = kind === "embers";
    const shows = embers ? 0.55 + 0.45 * sin(age * (9 + luck * 20) + turn) : 1;
    if (glow && heat < 7) {
      const wide = size * (embers ? 9 : 7) * (1 - gone * 0.6);
      pen.globalAlpha = shows * (1 - gone);
      pen.drawImage(glow, x - wide, y - wide, wide * 2, wide * 2);
    }
    pen.globalAlpha = shows;
    pen.strokeStyle = paint[heat];
    pen.lineWidth = size * (1.15 - gone * 0.6) * (dark ? 1 : 1.25);
    pen.beginPath();
    pen.moveTo(x, y);
    // As far back as it was a moment ago: fast ones are long, and what hangs is a point.
    const behind = embers ? 0.012 : 0.03 * (1 - gone * 0.5);
    pen.lineTo(x - across * behind - 0.01, y - down * behind);
    pen.stroke();
  } else if (kind === "dust") {
    const wide = size * (0.35 + 1.5 * gone ** 0.55);
    pen.globalAlpha = min(1, age * 22) * (1 - gone) ** 1.6;
    pen.drawImage(glow!, x - wide, y - wide * 0.8, wide * 2, wide * 1.6);
  } else if (kind === "stars") {
    const wide = size * sin(PI * min(1, gone * 1.02) ** 0.6);
    pen.globalAlpha = 1;
    pen.drawImage(glow!, x - wide * 1.6, y - wide * 1.6, wide * 3.2, wide * 3.2);
    pen.fillStyle = paint[0];
    const [far, off] = [cos(turn * 0.4) * wide, sin(turn * 0.4) * wide];
    pen.beginPath();
    for (let index = 0; index < 16; index += 2) pen.lineTo(x + star[index] * far - star[index + 1] * off, y + star[index] * off + star[index + 1] * far);
    pen.fill();
  } else {
    pen.save();
    pen.globalAlpha = min(1, (lives - age) * 3);
    pen.translate(x, y);
    pen.rotate(turn);
    const face = cos(flip);
    if (kind === "confetti") {
      // Light from above: brightest where it faces it, and the back is darker.
      pen.scale(1, max(0.06, abs(face)));
      pen.fillStyle = face > 0.93 ? paint[0] : paint[(face > 0 ? 1 : 3) + (abs(face) < 0.45 ? 2 : abs(face) < 0.75 ? 1 : 0)];
      const long = size * (0.55 + luck);
      if (luck > 0.86) {
        pen.beginPath();
        pen.arc(0, 0, size * 0.6, 0, 7);
        pen.fill();
      } else pen.fillRect(-size / 2, -long / 2, size, long);
    } else {
      const flat = max(0.05, abs(face));
      const thick = sin(flip) * size * 0.2;
      const disc = (off: number, wide: number, fill: string) => {
        pen.fillStyle = fill;
        pen.beginPath();
        pen.ellipse(0, off, wide, wide * flat, 0, 0, 7);
        pen.fill();
      };
      for (let step = -1; step <= 1; step += 0.5) disc(thick * step, size, paint[3]);
      const front = thick * (face > 0 ? -1 : 1);
      disc(front, size, paint[flat > 0.9 ? 0 : 1]);
      disc(front, size * 0.74, paint[2]);
      disc(front, size * 0.66, paint[flat > 0.7 ? 0 : 1]);
    }
    pen.restore();
  }
}

function draw(seconds: number, now: number) {
  if (!sheet) return false;
  const { canvas, pen, scroll } = sheet;
  const [width, height, fine] = [innerWidth, innerHeight, min(2, devicePixelRatio)];
  if (canvas.width !== Math.round(width * fine) || canvas.height !== Math.round(height * fine)) [canvas.width, canvas.height] = [Math.round(width * fine), Math.round(height * fine)];
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(fine, 0, 0, fine, 0, 0);
  // What flies is over the page and not on the glass: scrolled, it goes along.
  const [x, y] = [scroll[0] - scrollX, scroll[1] - scrollY];
  if (x || y) {
    pieces.forEach((piece) => ((piece.x += x), (piece.y += y)));
    sheet.scroll = [scrollX, scrollY];
  }
  rings = rings.filter((ring) => ring(pen, now));
  // However few pictures there are of it, it's over as soon as anywhere else. In short steps, or it would fly wide.
  for (let left = seconds; left > 0; left -= 0.05) {
    const flying = pieces;
    pieces = [];
    const going = flying.filter((piece) => move(piece, min(left, 0.05), height));
    pieces = [...going, ...pieces];
  }
  const dark = isDark();
  pen.lineCap = "round";
  for (const piece of pieces) drawPiece(pen, piece, dark);
  pen.globalAlpha = 1;
  if (pieces.length || rings.length) return true;
  sheet.away();
  sheet = null;
  return false;
}

/** An outline, and how far off it begins and ends for whoever stands at the middle of the ring. */
type Edge = { near: number; far: number; box: [x: number, y: number, width: number, height: number, round: number] };

/** The outlines on the screen that a passing light would catch: cards, buttons, fields. */
function edgesNear(x: number, y: number, reach: number) {
  const edges: Edge[] = [];
  // Under an open dialog nothing is lit.
  const top = [...document.querySelectorAll(":modal")].at(-1) ?? document.body;
  let seen = 0;
  const walk = (parent: Element) => {
    for (const element of parent.children) {
      if (seen++ > 1600 || edges.length > 90) return;
      const box = element.getBoundingClientRect();
      const nothing = !box.width || !box.height;
      if (!nothing && (box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth || (element as HTMLElement).dataset?.above !== undefined)) continue;
      const away = hypot(max(box.left - x, 0, x - box.right), max(box.top - y, 0, y - box.bottom));
      if (!nothing && away < reach && box.width > 14 && box.height > 14 && box.width < innerWidth * 0.98) {
        const { boxShadow, borderTopWidth, borderBottomWidth, borderRadius, visibility } = getComputedStyle(element);
        if (visibility === "visible" && (boxShadow !== "none" || (parseFloat(borderTopWidth) > 0 && parseFloat(borderBottomWidth) > 0))) {
          const round = parseFloat(borderRadius) * (borderRadius.includes("%") ? min(box.width, box.height) / 100 : 1) || 0;
          const [left, right, above, below] = [x - box.left, box.right - x, y - box.top, box.bottom - y];
          edges.push({
            // From inside it, what's near is its closest side.
            near: away || min(left, right, above, below),
            far: hypot(max(abs(left), abs(right)), max(abs(above), abs(below))),
            box: [box.x + 0.5, box.y + 0.5, box.width - 1, box.height - 1, min(round, box.width / 2, box.height / 2)],
          });
        }
      }
      if (!(element instanceof SVGElement)) walk(element);
    }
  };
  walk(top === document.body ? top : (top.parentElement ?? top));
  return edges;
}

export type RippleOptions = {
  tone?: LightTone;
  /** How far, in pixels. */
  reach?: number;
  strength?: number;
  duration?: number;
};

/*
 * How much light the water still has to give, from 0 to 1. A ring takes half
 * of what's there and it comes back within a second. So one is as bright as it's
 * asked to be, someone typing has them a little softer, and forty at once or one
 * after another never add up to a flash.
 */
let [brims, drawnOff] = [1, 0];
function drawOff() {
  const now = performance.now();
  brims = min(1, brims + (now - drawnOff) / 1000);
  drawnOff = now;
  const share = brims;
  brims /= 2;
  // What lit up the whole screen a moment ago is part of the same count.
  const rests = resting();
  return rests && rests < 1090 ? share * 0.35 : share;
}

/** A ring runs out from a place across whatever is there, like a stone in water, and lights the edges it passes. */
export function ripple(at: Spot, { tone = "accent", reach = 560, strength = 0.6, duration = 1100 }: RippleOptions = {}) {
  const asked = feelOf("glow") * min(1, strength);
  const share = asked && drawOff();
  const much = asked * share;
  if (much < 0.05) return;
  const { x, y } = spotOf(at);
  const near = at instanceof Element ? at : undefined;
  const dark = isDark(near);
  const rgb = toneRgb(tone, near);
  const core = dark ? blend(rgb, white, 0.6) : rgb;
  // A dark ring on paper is a shadow going by, and that never draws a line.
  const shade = !dark && brightness(rgb) < 0.1;
  const edges = edgesNear(x, y, reach);
  const [fromX, fromY] = [scrollX, scrollY];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let began = 0;
  rings.push((pen, now) => {
    began ||= now;
    const gone = min(1, (now - began) / duration);
    if (gone === 1) return false;
    // Water: quick at first, then slower and wider and thinner.
    const far = still ? reach * 0.5 : reach * (1 - (1 - gone) ** 2.1);
    const wide = still ? reach * 0.5 : 26 + 90 * gone;
    const left = much * (still ? sin(PI * gone) : (1 - gone) ** 1.25);
    const [inner, outer] = [max(0, far - wide), far + wide * 0.22];
    const band = (rgb: Rgb, alpha: number, crest: number) => {
      const light = pen.createRadialGradient(x, y, inner, x, y, outer);
      const top = (far - inner) / (outer - inner);
      light.addColorStop(0, css(rgb, 0));
      light.addColorStop(top * 0.6, css(rgb, alpha * 0.16));
      light.addColorStop(top * 0.92, css(rgb, alpha * 0.6));
      light.addColorStop(top, css(crest ? core : rgb, alpha));
      light.addColorStop(1, css(rgb, 0));
      return light;
    };
    pen.save();
    pen.translate(fromX - scrollX, fromY - scrollY);
    // Of what's on the screen this is the most. It goes first, and the edges go on being lit.
    pen.fillStyle = band(rgb, left * share * (still ? 0 : dark ? 0.2 : 0.16), 0);
    pen.beginPath();
    // Round once and back again inside: there's nothing to paint in the middle.
    pen.arc(x, y, outer, 0, 2 * PI);
    pen.moveTo(x + inner, y);
    pen.arc(x, y, inner, 0, 2 * PI, true);
    pen.fill();
    // Every outline it's going by, painted with the ring itself: only where it is do they light up.
    pen.beginPath();
    for (const { near, far, box } of edges) if (near < outer + 4 && far > inner - 4) pen.roundRect(...box);
    for (const [thick, alpha] of [[7, 0.22], [1.6, 1]]) {
      pen.lineWidth = thick;
      pen.strokeStyle = band(rgb, min(1, left * alpha * (shade ? 0.7 : 1.9)), 1);
      pen.stroke();
    }
    pen.restore();
    return true;
  });
  open();
}
