/*
 * The speed, as something that stands on the road. The figures are cut from a
 * thick plate: a face with a bevelled edge, flanks that run back towards where
 * the road disappears, a shadow by day and a reflection in the tarmac by night.
 * What passes is seen in the face, and the power comes up it from the ground.
 */
import { fade, keeper, type Palette, type Tone } from "./palette.js";

const FONT = '"Geist Variable", system-ui, sans-serif';
/** How far one figure goes into the room of the next. */
const TIGHT = 0.062;
/** As many slices as the thickness is made of. */
const SLICES = 11;
const make = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });
/** One figure, in every way it's needed. What has no edge to speak of is kept at half the size. */
type Glyph = { face: HTMLCanvasElement; lit: HTMLCanvasElement; glint: HTMLCanvasElement; flank: HTMLCanvasElement; flankLit: HTMLCanvasElement; ground: HTMLCanvasElement; /** Across, as a share of its height, and with the room round it that a slant needs. */ wide: number; broad: number };

export type Standing = {
  /** Where the middle of its foot is on the glass, and how tall it is there. */
  x: number;
  base: number;
  tall: number;
  /** Where straight ahead is: the flanks run there. */
  away: { x: number; y: number };
  /** How thick, as a share of the way there. */
  thick: number;
  /** Radians it leans to the right, and how much it's squashed, 1 not at all. */
  lean: number;
  squash: number;
  /** How bright the ground is under it, from 0 to 1. */
  lit: number;
  /** Something bright going by: where across the face, from 0 to 1, or down it, and how bright. */
  passing: { at: number; much: number; down?: boolean };
  /** Where the top of its shadow is, from its foot, as shares of how tall it is: to the right, and towards us. */
  fall: { x: number; y: number };
  /** How wet the road is, or how sunny: what's seen on the ground. */
  onGround: number;
};

const kept = keeper<HTMLCanvasElement>();
/** What a figure is measured with. */
let ruler: CanvasRenderingContext2D | undefined;

/** `high` is how many pixels tall they're kept: as many as they'll ever be shown at. */
export function makeFigure(palette: Palette, high: number) {
  const glyphs = new Map<string, Glyph>();
  /** Where the light on the faces is mixed, before it goes over them. */
  let sheen: HTMLCanvasElement | null = null;

  const glyph = (letter: string): Glyph => {
    let one = glyphs.get(letter);
    if (one) return one;
    // Every figure has the room of a nought, or the plate would jump about; a wide one has more.
    ruler ??= make(1, 1).getContext("2d")!;
    ruler.font = `640 ${high / 0.72}px ${FONT}`;
    const wide = Math.max(ruler.measureText("0").width, letter === "%" ? ruler.measureText("%").width : 0) / high;
    const broad = wide + 0.08;
    const cut = high * 0.0115;
    const paint = (height: number, colour: string, from?: string) => {
      const size = height / 0.72;
      const canvas = make(Math.round(height * broad), Math.round(height));
      const pen = canvas.getContext("2d")!;
      pen.font = `640 ${size}px ${FONT}`;
      pen.textAlign = "center";
      pen.fillStyle = colour;
      if (from) {
        const run = pen.createLinearGradient(0, 0, 0, height);
        run.addColorStop(0.04, from);
        run.addColorStop(1, colour);
        pen.fillStyle = run;
      }
      return { canvas, pen, height, write: (dx = 0, dy = 0) => pen.fillText(letter, canvas.width / 2 + dx, height * 0.986 + dy) };
    };
    const keep = (name: string, draw: (palette: Palette) => HTMLCanvasElement, of = palette) => kept(`${name} ${letter} ${high}`, of, draw);

    const faceIn = (of: Palette) => keep("face", (palette) => {
      // The cut along the edge: light where it faces the sun, shade where it doesn't, and the face between them.
      const face = paint(high, palette.bevel);
      face.write();
      face.pen.globalCompositeOperation = "source-atop";
      face.pen.fillStyle = palette.bevelShade;
      face.write(cut * 1.35, cut * 1.5);
      // The face is the figure without its edge: what's left of it when it's moved a little every way.
      const inner = paint(high, palette.faceLow, palette.faceHigh);
      inner.write();
      inner.pen.globalCompositeOperation = "destination-in";
      for (let way = 0; way < 12; way++) inner.write(Math.cos((way * Math.PI) / 6) * cut, Math.sin((way * Math.PI) / 6) * cut);
      face.pen.drawImage(inner.canvas, 0, 0);
      return face.canvas;
    }, of);

    /** The figure's own shape, in light that comes up from the ground. */
    const glowing = (name: string, strong: number, top: number) => keep(name, (palette) => {
      const it = paint(high / 2, palette.lamp);
      it.write();
      it.pen.globalCompositeOperation = "source-in";
      const up = it.pen.createLinearGradient(0, it.height, 0, it.height * top);
      up.addColorStop(0, fade(palette.lamp, strong));
      up.addColorStop(0.32, fade(palette.lamp, strong * 0.44));
      up.addColorStop(1, fade(palette.lamp, 0.03));
      it.pen.fillStyle = up;
      it.pen.fillRect(0, 0, it.canvas.width, it.height);
      return it.canvas;
    });
    const plain = (name: string, colour: Tone, from?: Tone) => keep(name, (palette) => {
      const it = paint(high / 2, palette[colour], from && palette[from]);
      it.write();
      return it.canvas;
    });
    // On the ground it's its own reflection by night and its shade by day, gone before it gets to us.
    const ground = keep("ground", (palette) => {
      const it = paint(high / 2, palette.shade);
      it.write();
      if (palette.night) it.pen.drawImage(faceIn(palette), 0, 0, it.canvas.width, it.canvas.height);
      it.pen.globalCompositeOperation = "destination-in";
      const thin = it.pen.createLinearGradient(0, it.height, 0, 0);
      thin.addColorStop(0, fade(palette.shade, palette.night ? 0.42 : 0.34));
      thin.addColorStop(palette.night ? 0.75 : 1, fade(palette.shade, 0));
      it.pen.fillStyle = thin;
      it.pen.fillRect(0, 0, it.canvas.width, it.height);
      return it.canvas;
    });
    one = { face: faceIn(palette), lit: glowing("lit", 0.95, 0.18), glint: plain("glint", "head"), flank: plain("flank", "flankLow", "flankHigh"), flankLit: glowing("flank lit", 0.75, 0), ground, wide: wide * (1 - TIGHT), broad };
    glyphs.set(letter, one);
    return one;
  };
  /** Each of them, with how far its middle is from the middle of them all. */
  const line = (text: string) => {
    const all = [...text].map(glyph);
    const whole = all.reduce((sum, { wide }) => sum + wide, 0);
    let at = -whole / 2;
    return { whole, all: all.map((one) => { const middle = at + one.wide / 2; at += one.wide; return [one, middle] as const; }) };
  };
  const put = (pen: CanvasRenderingContext2D, image: HTMLCanvasElement, { broad }: Glyph, middle: number, tall: number, x = 0, base = 0) => pen.drawImage(image, x + (middle - broad / 2) * tall, base - tall * 0.986, broad * tall, tall);

  return {
    /** How wide it is for each pixel it's tall. */
    ratio: (text: string) => line(text).whole,
    /** What's on the ground first, because it's under everything else. */
    drawGround(pen: CanvasRenderingContext2D, text: string, at: Standing) {
      pen.save();
      pen.globalAlpha = at.onGround;
      // Lying down it's shorter than it's tall. By night it's its own picture, and by day it falls away from the sun.
      pen.transform(1, 0, palette.night ? -Math.tan(at.lean) * 0.5 : -at.fall.x, palette.night ? -0.62 : -at.fall.y, at.x, at.base);
      for (const [one, middle] of line(text).all) put(pen, one.ground, one, middle, at.tall);
      pen.restore();
    },
    draw(pen: CanvasRenderingContext2D, text: string, at: Standing) {
      const { all, whole } = line(text);
      pen.save();
      pen.translate(at.x, at.base);
      pen.transform(1, 0, -Math.tan(at.lean), at.squash, 0, 0);
      const away = { x: at.away.x - at.x, y: (at.away.y - at.base) / at.squash };
      for (let slice = SLICES; slice > 0; slice--) {
        const share = (at.thick * slice) / SLICES;
        const [tall, x, base] = [(1 - share) * at.tall, away.x * share, away.y * share];
        for (const [one, middle] of all) put(pen, one.flank, one, middle, tall, x, base);
        pen.globalAlpha = at.lit;
        if (at.lit > 0.02) for (const [one, middle] of all) put(pen, one.flankLit, one, middle, tall, x, base);
        pen.globalAlpha = 1;
      }
      for (const [one, middle] of all) put(pen, one.face, one, middle, at.tall);
      pen.globalAlpha = at.lit;
      if (at.lit > 0.02) for (const [one, middle] of all) put(pen, one.lit, one, middle, at.tall);
      if (at.passing.much > 0.02) {
        // The figures in white, with only as much of them left as the light falls on. A third of the size does for something this soft.
        const small = high / 3;
        const [wide, tall] = [Math.ceil((whole + 0.2) * small), Math.ceil(small)];
        if (!sheen || sheen.width < wide || sheen.height !== tall) sheen = make(wide, tall);
        const soft = sheen.getContext("2d")!;
        soft.globalCompositeOperation = "copy";
        soft.fillStyle = "transparent";
        soft.fillRect(0, 0, 1, 1);
        soft.globalCompositeOperation = "source-over";
        for (const [one, middle] of all) put(soft, one.glint, one, middle, small, sheen.width / 2, small * 0.986);
        soft.globalCompositeOperation = "source-in";
        const { at: where, down } = at.passing;
        const reach = small * (down ? 0.26 : 0.36);
        const from = down ? where * small : sheen.width / 2 + (where - 0.5) * whole * small;
        const run = down ? soft.createLinearGradient(0, from - reach, 0, from + reach) : soft.createLinearGradient(from - reach, 0, from + reach, 0);
        for (let step = 0; step <= 8; step++) run.addColorStop(step / 8, fade(palette.head, 0.5 - 0.5 * Math.cos((step / 4) * Math.PI)));
        soft.fillStyle = run;
        soft.fillRect(0, 0, sheen.width, tall);
        pen.globalAlpha = Math.min(1, at.passing.much);
        pen.drawImage(sheen, (-sheen.width / 2 / small) * at.tall, -at.tall * 0.986, (sheen.width / small) * at.tall, at.tall);
      }
      pen.restore();
    },
  };
}
export type Figure = ReturnType<typeof makeFigure>;
