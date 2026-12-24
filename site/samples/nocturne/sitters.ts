/*
 * The three who came, from behind. In the dark they're only their edges. With
 * the lights on they've got hair, and a jumper, and something to say about it.
 */
import type { Friend } from "./company.js";
import { abs, cos, ease, mix, PI, seeded, sin, TAU, type Pen } from "./posters/press.js";
import type { Thrown } from "./reels.js";

export type Ink = [red: number, green: number, blue: number];
/** Somebody in a seat: how far they've sat down, from 0 to 1, what they're doing, since how many seconds, and how far they've turned round. */
export type Sitter = { friend: Friend; here: number; doing: Thrown | null; since: number; turned: number };

export const DARK: Ink = [7, 8, 11];
export const say = ([red, green, blue]: Ink, much = 1) => `rgb(${red.toFixed(0)} ${green.toFixed(0)} ${blue.toFixed(0)} / ${much.toFixed(3)})`;
export const between = (one: Ink, other: Ink, at: number): Ink => [mix(one[0], other[0], at), mix(one[1], other[1], at), mix(one[2], other[2], at)];

/** What each of them turns out to be wearing. */
const wearing: Record<Friend["hair"], { hair: Ink; skin: Ink; wool: Ink; /** And every other row of it. */ stripe?: Ink; way: 1 | -1 }> = {
  bun: { hair: [104, 44, 30], skin: [230, 176, 142], wool: [240, 228, 200], stripe: [38, 88, 118], way: 1 },
  hat: { hair: [112, 86, 58], skin: [150, 98, 68], wool: [70, 96, 122], way: -1 },
  curls: { hair: [206, 122, 48], skin: [242, 202, 172], wool: [52, 122, 106], way: -1 },
};
const [BAND, PAPER, RED]: [Ink, Ink, Ink] = [[196, 44, 52], [250, 240, 218], [204, 48, 56]];

/** Draws a shape twice: a little higher in the colour of the light, and then itself. What's left is its lit edge. */
export function rimmed(pen: Pen, shape: Path2D, ink: string, light: string, rim: number) {
  pen.save();
  pen.translate(0, -rim);
  pen.fillStyle = light;
  pen.fill(shape);
  pen.restore();
  pen.fillStyle = ink;
  pen.fill(shape);
}

/** One head, from behind, about its own middle, `size` across. */
function headShape(hair: Friend["hair"], size: number) {
  const shape = new Path2D();
  const add = (x: number, y: number, wide: number, tall = wide) => {
    shape.moveTo((x + wide) * size, y * size);
    shape.ellipse(x * size, y * size, wide * size, tall * size, 0, 0, TAU);
  };
  add(0, 0, 0.5, 0.58);
  if (hair === "bun") {
    add(0, -0.04, 0.54, 0.56);
    add(0.1, -0.7, 0.25, 0.23);
  } else if (hair === "curls") {
    const next = seeded(8);
    for (let index = 0; index < 13; index++) {
      const angle = PI * 0.86 + (index / 12) * PI * 1.28;
      add(cos(angle) * 0.54, sin(angle) * 0.54 - 0.02, 0.2 + next() * 0.07);
    }
  } else {
    // He says it's his good one, and that everybody can see round it.
    add(0, -0.2, 1.02, 0.15);
    shape.moveTo(-0.56 * size, -0.18 * size);
    shape.bezierCurveTo(-0.56 * size, -0.7 * size, -0.46 * size, -0.92 * size, -0.24 * size, -0.88 * size);
    shape.bezierCurveTo(-0.1 * size, -0.85 * size, 0.1 * size, -0.85 * size, 0.24 * size, -0.88 * size);
    shape.bezierCurveTo(0.46 * size, -0.92 * size, 0.56 * size, -0.7 * size, 0.56 * size, -0.18 * size);
    shape.closePath();
  }
  return shape;
}

type Seen = { /** Where the head is, and how large. */ x: number; y: number; size: number; index: number; /** The light on them, and how far the house lights are up. */ glow: Ink; house: number; seconds: number };

export function drawSitter(pen: Pen, { friend, here, doing, since, turned }: Sitter, { x, y, size, index, glow, house, seconds }: Seen) {
  const { hair, skin, wool, stripe, way } = wearing[friend.hair];
  /** What it is in this much light. In the dark everything is the same. */
  const seen = (ink: Ink, much = 0.9) => say(between(DARK, ink, house * much));
  const edge = say(between(glow, [255, 255, 255], 0.16), 0.95);
  const fading = Math.max(0, 1 - since / 1.5);
  const shaking = doing === "laugh" ? abs(sin(since * 15)) * 0.09 * fading : doing === "clap" ? abs(sin(since * 9)) * 0.04 * fading : 0;
  const start = doing === "gasp" ? ease(0, 0.08, since) * (1 - ease(0.35, 1.3, since)) * 0.24 : 0;
  const lean = sin(seconds * 0.23 + index * 2.1) * 0.05 + (doing === "tear" || doing === "heart" ? ease(0, 0.6, since) * (1 - ease(1.4, 2.6, since)) * 0.16 * (index === 2 ? -1 : 1) : 0);
  pen.save();
  pen.translate(x, y + (1 - ease(0, 1, here)) * size * 2.2 - (shaking + start) * size);
  pen.rotate(lean);

  // An arm goes up, to throw or to clap, or to keep the light out of somebody's eyes.
  const thrown = doing === "corn" || doing === "clap" || doing === "heart" ? ease(0, 0.16, since) * (1 - ease(0.45, 0.9, since)) : 0;
  if (thrown > 0.01) {
    const reach = (side: number, out: number) => {
      const arm = new Path2D(`M${side * size * 0.95} ${size * 1.7}Q${side * size * 1.25} ${size * 0.5} ${side * size * out} ${mix(size * 0.9, -size * 0.5, thrown)}`);
      for (const [stroke, up] of [[edge, 1.8], [seen(wool), 0]] as const) {
        pen.save();
        pen.translate(0, -up);
        Object.assign(pen, { strokeStyle: stroke, lineWidth: size * 0.3, lineCap: "round" });
        pen.stroke(arm);
        pen.restore();
      }
    };
    reach(1, doing === "clap" ? 0.75 : 1.15);
    if (doing === "clap") reach(-1, 0.75);
  }

  const body = new Path2D(`M${-size * 1.25} ${size * 2.4}C${-size * 1.2} ${size * 0.95} ${-size * 0.7} ${size * 0.78} ${-size * 0.24} ${size * 0.7}V${size * 0.3}H${size * 0.24}V${size * 0.7}C${size * 0.7} ${size * 0.78} ${size * 1.2} ${size * 0.95} ${size * 1.25} ${size * 2.4}Z`);
  rimmed(pen, body, seen(wool), edge, 1.9);
  if (house > 0.02) {
    pen.save();
    pen.clip(body);
    if (stripe) for (let row = 0; row < 5; row++) {
      pen.fillStyle = seen(stripe);
      pen.beginPath();
      pen.ellipse(0, size * (2.62 + row * 0.42), size * 1.9, size * 1.75, 0, PI, TAU);
      pen.ellipse(0, size * (2.82 + row * 0.42), size * 1.9, size * 1.75, 0, TAU, PI, true);
      pen.fill();
    }
    // A collar, and a neck in it.
    pen.fillStyle = seen(between(wool, DARK, 0.35));
    pen.fillRect(-size * 0.36, size * 0.62, size * 0.72, size * 0.17);
    pen.fillStyle = seen(between(skin, DARK, 0.18));
    pen.fillRect(-size * 0.3, size * 0.2, size * 0.6, size * 0.46);
    pen.restore();
  }

  // Turned round, there's some of a face at one side of the hair, and it isn't used to this.
  const round = turned * way;
  if (house > 0.02) {
    pen.fillStyle = seen(skin);
    pen.beginPath();
    for (const side of [-1, 1]) {
      pen.moveTo(size * (side * 0.5 + 0.12), size * 0.08);
      pen.ellipse(size * side * (0.5 - abs(round) * (side === way ? 0.3 : 0)), size * 0.08, size * 0.09, size * 0.14, 0, 0, TAU);
    }
    pen.fill();
    if (turned > 0.01) {
      pen.beginPath();
      pen.ellipse(size * round * 0.27, size * 0.07, size * 0.41, size * 0.52, 0, 0, TAU);
      pen.moveTo(size * round * 0.62, -size * 0.02);
      pen.quadraticCurveTo(size * round * 0.88, size * 0.16, size * round * 0.6, size * 0.2);
      pen.fill();
      // One eye, shut as near as makes no difference, and the brow that's come down on it.
      pen.globalAlpha = ease(0.4, 1, turned);
      Object.assign(pen, { strokeStyle: seen([58, 26, 24], 1), lineCap: "round", lineWidth: size * 0.055 });
      pen.beginPath();
      pen.moveTo(size * round * 0.44, size * 0.03);
      pen.quadraticCurveTo(size * round * 0.52, size * 0.07, size * round * 0.6, size * 0.02);
      pen.stroke();
      pen.lineWidth = size * 0.07;
      pen.beginPath();
      pen.moveTo(size * round * 0.4, -size * 0.1);
      pen.lineTo(size * round * 0.62, -size * 0.03);
      pen.stroke();
      pen.lineWidth = size * 0.05;
      pen.beginPath();
      pen.moveTo(size * round * 0.44, size * 0.35);
      pen.lineTo(size * round * 0.58, size * 0.32);
      pen.stroke();
      pen.globalAlpha = 1;
    }
  }
  pen.save();
  // The hair goes the other way, as hair does when a head turns.
  pen.translate(-round * size * 0.17, -abs(round) * size * 0.02);
  pen.scale(1 - abs(round) * (friend.hair === "hat" ? 0.03 : 0.16), 1);
  rimmed(pen, headShape(friend.hair, size), seen(hair), edge, 2.1);
  if (friend.hair === "hat" && house > 0.02) {
    pen.fillStyle = seen(BAND);
    pen.beginPath();
    pen.moveTo(-size * 0.555, -size * 0.27);
    pen.quadraticCurveTo(0, -size * 0.17, size * 0.555, -size * 0.27);
    pen.lineTo(size * 0.56, -size * 0.43);
    pen.quadraticCurveTo(0, -size * 0.33, -size * 0.56, -size * 0.43);
    pen.fill();
  }
  pen.restore();
  if (friend.hair === "curls") popcorn(pen, size, seen, edge);
  pen.restore();
}

/** Bea's. She offers it round, but not to him. */
function popcorn(pen: Pen, size: number, seen: (ink: Ink, much?: number) => string, edge: string) {
  pen.save();
  pen.translate(size * 1.18, size * 0.98);
  pen.rotate(0.1);
  const corn = new Path2D();
  for (const [x, y, wide] of [[-0.24, -0.3, 0.13], [0, -0.4, 0.15], [0.24, -0.3, 0.13], [-0.1, -0.27, 0.14], [0.13, -0.26, 0.13]]) {
    corn.moveTo((x + wide) * size, y * size);
    corn.arc(x * size, y * size, wide * size, 0, TAU);
  }
  rimmed(pen, corn, seen([255, 238, 190]), edge, 1.4);
  const bag = new Path2D(`M${-size * 0.4} ${-size * 0.24}L${size * 0.4} ${-size * 0.24}L${size * 0.3} ${size * 0.9}H${-size * 0.3}Z`);
  rimmed(pen, bag, seen(PAPER), edge, 1.2);
  pen.clip(bag);
  pen.fillStyle = seen(RED);
  for (const x of [-0.4, -0.08, 0.24]) pen.fillRect(x * size, -size * 0.3, size * 0.16, size * 1.3);
  pen.restore();
}
