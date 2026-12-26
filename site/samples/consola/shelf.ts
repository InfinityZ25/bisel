/* The shelf as a drawing: how large everything is in a room of this size, and where each cartridge stands for a light that's anywhere between two of them. */

export type Sizes = {
  /** What everything is measured against: 1 on a laptop, more on a television. */
  unit: number;
  /** The same for what's printed on a cartridge, which is smaller where that is. */
  print: number;
  /** A cartridge: across, up, and through. */
  width: number;
  height: number;
  depth: number;
  /** From one spine to the next, and the room the chosen one makes for itself on each side. */
  pitch: number;
  extra: number;
  /** Where whoever looks at it has their eyes, and how far away they are. */
  eye: number;
  far: number;
  /** Where their feet are, from the top of the room. */
  foot: number;
  /** The far edge and the near edge of the top of the machine, how high its face is, and how far it is from the sides. */
  back: number;
  front: number;
  face: number;
  inset: number;
  /** The lip of the slot. */
  lip: number;
  kind: "wide" | "tall" | "low";
  /** A phone without the height for everything there is to say. */
  short: boolean;
};

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Three rooms: a wide one, a phone held up, and one that's lying down. In each, the shelf holds this many. */
export function sizesFor(width: number, height: number, count: number): Sizes {
  const kind = width < 640 && height > width ? "tall" : height < 470 ? "low" : "wide";
  const unit = kind === "tall" ? between(Math.min(width / 390, height / 740), 0.62, 1.5) : kind === "low" ? between(height / 346, 0.66, 1.4) : between(Math.min(width / 1280, height / 756), 0.62, 2);
  const [w, h, d, face, top, rise, eye, inset] = { tall: [204, 252, 38, 212, 56, 30, 300, -34], low: [140, 172, 28, 60, 36, 18, 210, -10], wide: [276, 340, 50, 122, 72, 36, 420, 12] }[kind];
  const of = (value: number) => Math.round(value * unit);
  // A phone's face keeps its size: thumbs don't grow with the window.
  const own = kind === "tall" ? Math.round(face * between(unit, 0.94, 1.1)) : kind === "low" ? Math.max(50, of(face)) : of(face);
  const front = height - own;
  const foot = front - of(rise);
  const extra = of(w / 2 + (kind === "wide" ? 22 : 14));
  // Where there's room for all of them, they stand as close as it takes for nobody to be out of sight.
  const fits = ((width - of(inset) * 2) * eye) / (eye + rise) - extra * 2 - of(d) * 3.2;
  const gap = of(kind === "wide" ? 6 : 4);
  const depth = kind === "wide" ? Math.round(between(fits / Math.max(1, count - 1) - gap, d * unit * 0.64, d * unit)) : of(d);
  return { unit, print: kind === "low" ? Math.max(0.6, unit * 0.78) : unit, width: of(w), height: of(h), depth, pitch: depth + gap, extra, eye: foot - of(eye), far: of(1700), foot, back: front - of(top), front, face: own, inset: of(inset), lip: front - of(rise * 0.42), kind, short: kind === "tall" && height < 690 };
}

const smooth = (value: number) => value * value * (3 - 2 * value);
/** How far round one is that's so many places from the light, from 0, facing you, to 1, on its edge. */
const turned = (far: number) => (far < 1 ? smooth(far) * 0.8 : 1 - 0.2 * Math.exp((1 - far) * 1.1));
/** Half of what it takes up from side to side when it's that far round. */
const half = (round: number, { width, depth }: Pick<Sizes, "width" | "depth">) => (depth * Math.sin((round * Math.PI) / 2) + width * Math.cos((round * Math.PI) / 2)) / 2;

/** How a cartridge stands that's so many places from the light, which may be a fraction. */
export function standing(away: number, sizes: Pick<Sizes, "pitch" | "extra" | "width" | "depth">) {
  const far = Math.abs(away);
  const side = Math.sign(away);
  // The next one is still half turned and takes more room than those after it, whose spines have to be seen past it.
  const past = far > 1 ? half(turned(1), sizes) - half(turned(far), sizes) : 0;
  return {
    /** From where the light is, in pixels. */
    x: side * (sizes.pitch * far + sizes.extra * Math.min(1, far) + past),
    /** In degrees. The chosen one faces you, and all the others face it. */
    turn: -side * 90 * turned(far) || 0,
    /** 1 at the light, 0 from the next one on. */
    near: smooth(Math.max(0, 1 - far)),
    /** How much of the light it still gets. */
    lit: 1 / (1 + (far / 2.6) ** 2),
  };
}

/** How much of a spine is there. Seen all but along it, it's a hair with letters in it: it goes before it gets there. `right` is how far the middle of the cartridge is from the middle of the room. */
export function alongside(side: -1 | 1, angle: number, right: number, { width, far }: Pick<Sizes, "width" | "far">) {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const facing = side * (-cos * (right + (side * width * cos) / 2) - sin * far) / far;
  return Math.round(between((facing - 0.09) * 14, 0, 1) * 1000) / 1000;
}

/** Where on the screen the light stands when it's at this place of the shelf. A shelf that fits stays where it is, and one that doesn't goes by as little as it has to: where the light is says how far along you are. */
export function lightAt(place: number, count: number, width: number, sizes: Pick<Sizes, "pitch" | "width" | "kind">) {
  const last = Math.max(1, count - 1);
  const margin = sizes.kind === "wide" ? 56 : 18;
  const step = Math.min(sizes.pitch, Math.max(0, width - margin * 2 - sizes.width) / last);
  return width / 2 + (place - last / 2) * step;
}

/** Between the end of the machine's edge and its first notch, on a phone. */
const LAST = 27;
/** Where the notch of a place is cut in the machine's edge. It's right under the light, except on a phone, where the light hardly moves and the notches take all the width there is. */
export function notchAt(place: number, count: number, width: number, sizes: Pick<Sizes, "pitch" | "width" | "kind">) {
  return sizes.kind === "tall" ? LAST + (place * (width - LAST * 2)) / Math.max(1, count - 1) : lightAt(place, count, width, sizes);
}
/** And the other way round: the place that's under a hand on the edge, which may be between two. */
export function placeAt(x: number, count: number, width: number, sizes: Pick<Sizes, "pitch" | "width" | "kind">) {
  const [first, last] = [notchAt(0, count, width, sizes), notchAt(count - 1, count, width, sizes)];
  return last > first ? between(((x - first) / (last - first)) * (count - 1), 0, count - 1) : 0;
}

/** How many places a hand has moved along by dragging so far: what's under it stays under it. */
export const dragged = (pixels: number, { pitch, extra }: Pick<Sizes, "pitch" | "extra">) => -pixels / (pitch + extra);

/** The one that's chosen when it's let go here at this speed, in places a second. A throw carries it on, a slow hand leaves it at the nearest. */
export function letGo(place: number, speed: number, count: number) {
  const goes = Math.sign(speed) * Math.min(6, (Math.abs(speed) / 3.4) ** 1.15);
  return between(Math.round(place + (Math.abs(speed) < 0.6 ? 0 : goes)), 0, count - 1);
}
