/*
 * The roll of the spinet: paper with a light behind it, and a hole for every
 * note. Coming down it says what to play, and each hole is right over its key.
 * Going up it's what has been played. The holes are the only thing on it that
 * shines, so the eye goes there by itself.
 */
import { canvasOf, shade } from "./paint.js";

export type Lane = { /** Its middle. */ x: number; wide: number; black: boolean };
export type View = {
  width: number;
  /** Down to the slot the paper goes into. */
  height: number;
  unit: number;
  /** The two edges of the paper. */
  left: number;
  right: number;
  lanes: ReadonlyMap<number, Lane>;
  dark: boolean;
  /** Pixels of the screen to one of these. */
  sharp: number;
  font: string;
};
/** Measured in beats, or in seconds when it's what somebody has played. One that's still being punched goes on to where the paper is. */
export type Hole = { from: number; to: number | null; pitch: number };
export type Flare = { pitch: number; since: number };
export type Scene = {
  holes: readonly Hole[];
  /** What's at the slot now. */
  head: number;
  /** The paper comes out of the slot, and what's newest is the nearest to it. */
  up: boolean;
  /** Those that begin here are the next. null when nobody is waiting for any. */
  next: number | null;
  /** So much of it to a bar, for the lines printed across. null for blank paper. */
  bar: number | null;
  /** Where the paper ends, if it does. */
  end: number | null;
  flares: readonly Flare[];
  /** The page's own time. */
  now: number;
};

/** How long a flare lasts, in milliseconds. */
export const FLARE = 460;
/** So many pixels to one of what it's measured in. */
export const scaleOf = ({ unit }: Pick<View, "unit">, up: boolean) => (up ? 74 : 62) * Math.max(0.8, unit);
/** The next hole is this far from the slot, or nobody would see all of it. */
const OVER = 9;
/** The roll it's on, at the top. */
export const rolled = (view: Pick<View, "unit" | "height">) => Math.min(38 * view.unit, view.height * 0.24);

type Sprites = { sheet: HTMLCanvasElement; over: HTMLCanvasElement; glow: HTMLCanvasElement; halo: HTMLCanvasElement };
function paint(view: View): Sprites {
  const { width, height, unit, left, right, lanes, dark, sharp } = view;
  const wide = right - left;
  const thick = rolled(view);
  return {
    sheet: canvasOf(width, height, sharp, (context) => {
      const top = thick * 0.5;
      context.save();
      shade(context, `rgb(0 0 0 / ${dark ? 0.6 : 0.26})`, 22 * unit * sharp, 8 * unit * sharp);
      const paper = context.createLinearGradient(0, top, 0, height);
      paper.addColorStop(0, dark ? "oklch(0.32 0.012 76)" : "oklch(0.93 0.022 88)");
      paper.addColorStop(0.45, dark ? "oklch(0.375 0.013 80)" : "oklch(0.972 0.016 90)");
      paper.addColorStop(1, dark ? "oklch(0.4 0.018 86)" : "oklch(0.955 0.024 88)");
      context.fillStyle = paper;
      context.fillRect(left, top, wide, height - top);
      context.restore();
      context.save();
      context.beginPath();
      context.rect(left, top, wide, height - top);
      context.clip();
      // Where the black keys are, printed on it, so that the eye finds its way down.
      context.fillStyle = dark ? "rgb(0 0 0 / 0.16)" : "rgb(90 66 30 / 0.05)";
      for (const lane of lanes.values()) if (lane.black) context.fillRect(lane.x - lane.wide / 2, top, lane.wide, height);
      // What it's made of: short fibres, lying every way.
      for (let index = 0; index < (wide * height) / 420; index++) {
        const [x, y, turn] = [left + ((index * 73.13) % wide), top + ((index * 47.71 + (index % 7) * 31) % height), index * 2.4];
        context.strokeStyle = index % 2 ? (dark ? "rgb(255 240 210 / 0.03)" : "rgb(120 90 40 / 0.06)") : dark ? "rgb(0 0 0 / 0.09)" : "rgb(255 255 255 / 0.5)";
        context.lineWidth = 0.7;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(turn) * 7, y + Math.sin(turn) * 5);
        context.stroke();
      }
      context.restore();
    }),
    over: canvasOf(width, height, sharp, (context) => {
      // Going into the slot it bends away from the light.
      const down = context.createLinearGradient(0, height - 20 * unit, 0, height);
      down.addColorStop(0, "rgb(0 0 0 / 0)");
      down.addColorStop(1, `rgb(0 0 0 / ${dark ? 0.42 : 0.16})`);
      context.fillStyle = down;
      context.fillRect(left, height - 20 * unit, wide, 20 * unit);
      // The shade of the roll on what hangs from it.
      const under = context.createLinearGradient(0, thick, 0, thick + 26 * unit);
      under.addColorStop(0, `rgb(0 0 0 / ${dark ? 0.5 : 0.2})`);
      under.addColorStop(1, "rgb(0 0 0 / 0)");
      context.fillStyle = under;
      context.fillRect(left, thick, wide, 26 * unit);
      // The pin it turns on, and a disc at either end.
      const metal = (light: number) => `oklch(${dark ? light - 0.32 : light} 0.006 260)`;
      const turned = (from: number, to: number, bright = 0) => {
        const round = context.createLinearGradient(0, from, 0, to);
        for (const [at, light] of [[0, 0.8], [0.22, 0.99], [0.55, 0.78], [1, 0.52]] as const) round.addColorStop(at, metal(Math.min(1, light + bright)));
        return round;
      };
      const pin = thick * 0.32;
      context.fillStyle = turned((thick - pin) / 2, (thick + pin) / 2);
      for (const x of [left - 21 * unit, right + 5 * unit]) context.fill(new Path2D(`M${x} ${(thick - pin) / 2}h${16 * unit}v${pin}h${-16 * unit}z`));
      context.save();
      shade(context, `rgb(0 0 0 / ${dark ? 0.6 : 0.3})`, 8 * unit * sharp, 3 * unit * sharp);
      context.fillStyle = turned(0, thick, 0.04);
      for (const x of [left - 8 * unit, right]) {
        context.beginPath();
        context.roundRect(x, 1, 8 * unit, thick + 3 * unit, 3 * unit);
        context.fill();
      }
      context.restore();
      const round = context.createLinearGradient(0, 2 * unit, 0, thick);
      const paper = (light: number) => (dark ? `oklch(${0.37 * light} 0.013 80)` : `oklch(${Math.min(0.995, 0.955 * light)} 0.02 88)`);
      for (const [at, light] of [[0, 0.86], [0.2, 1.06], [0.4, 1.02], [0.75, 0.88], [1, 0.72]] as const) round.addColorStop(at, paper(dark ? light * (light > 1 ? 1.25 : 1) : light));
      context.fillStyle = round;
      context.fillRect(left, 2 * unit, wide, thick - 2 * unit);
      // It's wound, and not quite evenly.
      context.fillStyle = dark ? "rgb(0 0 0 / 0.2)" : "rgb(90 66 30 / 0.1)";
      for (const at of [0.34, 0.58, 0.8]) context.fillRect(left, thick * at, wide, 0.75);
    }),
    // Round a hole, wherever it is and however long: its two ends, and one line of its middle that's drawn out between them.
    halo: canvasOf(HALO, HALO, 1, (context) => {
      const round = context.createRadialGradient(HALO / 2, HALO / 2, 0, HALO / 2, HALO / 2, HALO / 2);
      for (const [at, alpha] of [[0, 1], [0.3, 0.8], [0.5, 0.36], [0.72, 0.11], [1, 0]] as const) round.addColorStop(at, `oklch(${dark ? 0.86 : 0.72} ${dark ? 0.14 : 0.16} 157 / ${alpha})`);
      context.fillStyle = round;
      context.fillRect(0, 0, HALO, HALO);
    }),
    glow: canvasOf(160, 160, 1, (context) => {
      const glow = context.createRadialGradient(80, 80, 0, 80, 80, 80);
      const ink = (alpha: number, light = 0) => `oklch(${(dark ? 0.86 : 0.74) + light} ${dark ? 0.13 : 0.15} 158 / ${alpha})`;
      glow.addColorStop(0, ink(0.95, 0.1));
      glow.addColorStop(0.2, ink(0.66));
      glow.addColorStop(0.52, ink(0.2));
      glow.addColorStop(1, ink(0));
      context.fillStyle = glow;
      context.fillRect(0, 0, 160, 160);
    }),
  };
}
/** How large that is, before it's drawn out. */
const HALO = 96;
const painted = new WeakMap<View, Sprites>();
const spritesOf = (view: View) => {
  let sprites = painted.get(view);
  if (!sprites) painted.set(view, (sprites = paint(view)));
  return sprites;
};

export function drawRoll(context: CanvasRenderingContext2D, { holes, head, up, next, bar, end, flares, now }: Scene, view: View) {
  const { width, height, unit, left, right, lanes, dark, font } = view;
  const { sheet, over, glow, halo } = spritesOf(view);
  const scale = scaleOf(view, up);
  const slot = height - (up ? 0 : OVER * unit);
  const y = (at: number) => slot - (up ? head - at : at - head) * scale;
  const seen = (height / scale) * 1.1;
  context.clearRect(0, 0, width, height);
  context.drawImage(sheet, 0, 0, width, height);
  context.save();
  context.beginPath();
  context.rect(left, rolled(view) * 0.5, right - left, height);
  context.clip();
  // Printed across it: the bars, and what number each is.
  if (bar) {
    context.font = `500 ${Math.max(10, 11 * unit)}px ${font}`;
    context.textBaseline = "bottom";
    for (let beat = Math.max(0, Math.floor(head) - 1); beat < head + seen && beat <= (end ?? Infinity); beat++) {
      const whole = beat % bar === 0;
      context.fillStyle = dark ? `rgb(255 240 210 / ${whole ? 0.17 : 0.05})` : `rgb(90 66 30 / ${whole ? 0.24 : 0.08})`;
      context.fillRect(left, y(beat) + OVER * 0.5 * unit, right - left, whole ? 1.5 : 1);
      if (!whole || beat === end) continue;
      context.fillStyle = dark ? "rgb(255 240 210 / 0.5)" : "rgb(90 66 30 / 0.66)";
      context.fillText(String(beat / bar + 1), left + 20 * unit, y(beat) + OVER * 0.5 * unit - 3);
    }
  }
  // Two rows of small holes, for the pins that pull it along: they're how it's seen to move.
  context.fillStyle = dark ? "rgb(0 0 0 / 0.5)" : "rgb(70 50 20 / 0.32)";
  const apart = 18 * unit;
  const off = (((up ? head : -head) * scale) % apart + apart) % apart;
  for (let at = height + apart - off; at > -apart; at -= apart)
    for (const x of [left + 9 * unit, right - 9 * unit]) {
      context.beginPath();
      context.arc(x, at, 2.4 * unit, 0, 7);
      context.fill();
    }
  // The holes, and what comes through them.
  for (const { from, to, pitch } of holes) {
    const lane = lanes.get(pitch);
    if (!lane) continue;
    const [one, other] = [y(from), y(to ?? head)];
    const [top, foot] = [Math.min(one, other), Math.max(one, other)];
    if (foot < 0 || top > height + 30) continue;
    const own = next !== null && Math.abs(from - next) < 0.001;
    const wide = Math.min(lane.wide * (lane.black ? 0.62 : 0.46), 26 * unit);
    const x = lane.x - wide / 2;
    const gap = up ? 0 : 6 * unit;
    const tall = Math.max(wide * 0.8, foot - top - gap);
    const round = wide / 2;
    const at = up ? top : foot - tall;
    // Only what's next is as bright as the lamp. The others are further from it.
    const more = (own ? 24 : 13) * unit;
    const [broad, end] = [wide + more * 2, wide / 2 + more];
    context.globalAlpha = own ? (dark ? 0.75 : 0.85) : dark ? 0.42 : 0.16;
    context.drawImage(halo, 0, 0, HALO, HALO / 2, x - more, at - more, broad, end);
    context.drawImage(halo, 0, HALO / 2 - 1, HALO, 1, x - more, at + wide / 2, broad, Math.max(0, tall - wide));
    context.drawImage(halo, 0, HALO / 2, HALO, HALO / 2, x - more, at + Math.max(wide / 2, tall - wide / 2), broad, end);
    context.globalAlpha = 1;
    // The far side of the paper, seen in its thickness.
    context.fillStyle = dark ? "rgb(255 240 210 / 0.2)" : "#ffffff";
    context.beginPath();
    context.roundRect(x, at + 1.25, wide, tall, round);
    context.fill();
    context.fillStyle = dark ? "oklch(0.2 0.03 158)" : "oklch(0.44 0.07 158)";
    context.beginPath();
    context.roundRect(x, at, wide, tall, round);
    context.fill();
    const light = context.createLinearGradient(0, at, 0, at + tall);
    if (dark) {
      light.addColorStop(0, own ? "oklch(0.93 0.09 158)" : "oklch(0.7 0.115 160)");
      light.addColorStop(1, own ? "oklch(0.985 0.03 150)" : "oklch(0.79 0.12 158)");
    } else {
      light.addColorStop(0, own ? "oklch(0.7 0.16 158)" : "oklch(0.66 0.09 162)");
      light.addColorStop(1, own ? "oklch(0.8 0.17 155)" : "oklch(0.74 0.095 160)");
    }
    context.fillStyle = light;
    context.beginPath();
    context.roundRect(x + 0.75, at + 2, wide - 1.5, tall - 2, round);
    context.fill();
  }
  context.restore();
  for (const { pitch, since } of flares) {
    const lane = lanes.get(pitch);
    const age = (now - since) / FLARE;
    if (!lane || age >= 1) continue;
    const size = 150 * unit;
    context.globalAlpha = (1 - age) ** 1.6;
    context.drawImage(glow, lane.x - size / 2, height - size * 0.5, size, size);
  }
  context.globalAlpha = 1;
  context.drawImage(over, 0, 0, width, height);
}
