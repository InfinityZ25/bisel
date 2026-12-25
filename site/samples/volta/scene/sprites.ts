/*
 * What stands along the road, each drawn once and then put down as often as
 * it's needed. All of it is cut from the same paper: a dark piece, and a light
 * one laid over it from the side the sun is on.
 */
import { fade, keeper, type Palette, type Tone } from "./palette.js";

export type Sprite = { image: HTMLCanvasElement; /** In metres. */ wide: number; tall: number };
export type Kind =
  | "poplar" | "round" | "pine" | "bush" | "rock"
  | "cottage" | "terrace" | "barn" | "lamppost" | "pylon" | "boat" | "post" | `cloud-${number}`
  | `limit-${number}` | "charger" | "chevron-left" | "chevron-right"
  | `back-${number}` | `front-${number}` | "van-back" | "van-front"
  | "streak-head" | "streak-tail" | "glow-head" | "glow-tail" | "glow-lamp" | "glow-pane" | `board-${string}`;
type Pen = CanvasRenderingContext2D;

const round = (pen: Pen, x: number, y: number, width: number, height: number, radius: number | number[]) => {
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
};
const poly = (pen: Pen, points: number[]) => {
  pen.beginPath();
  for (let at = 0; at < points.length; at += 2) pen.lineTo(points[at], points[at + 1]);
  pen.closePath();
};

/** Which side the sun is on for whatever is being drawn: -1 for the left. */
let side: 1 | -1 = -1;
/** The same shape twice: in the shade, and where the sun gets to it. */
function cut(pen: Pen, palette: Palette, shape: () => void, light: Tone = "leaf", dark: Tone = "leafShade", by = [9, -7]) {
  pen.fillStyle = palette[dark];
  shape();
  pen.fill();
  pen.save();
  shape();
  pen.clip();
  pen.translate(by[0] * side, by[1]);
  pen.fillStyle = palette[light];
  shape();
  pen.fill();
  pen.restore();
}

const trees: Record<string, (pen: Pen, palette: Palette) => void> = {
  poplar(pen, palette) {
    pen.fillStyle = palette.trunk;
    pen.fillRect(37, 210, 7, 30);
    cut(pen, palette, () => { pen.beginPath(); pen.moveTo(40, 4); pen.bezierCurveTo(62, 50, 74, 130, 66, 190); pen.bezierCurveTo(60, 226, 22, 226, 15, 190); pen.bezierCurveTo(7, 130, 20, 50, 40, 4); });
  },
  round(pen, palette) {
    pen.fillStyle = palette.trunk;
    pen.fillRect(92, 128, 11, 52);
    cut(pen, palette, () => { pen.beginPath(); for (const [x, y, radius] of [[98, 56, 50], [54, 86, 40], [146, 88, 42], [98, 104, 46]]) { pen.moveTo(x + radius, y); pen.arc(x, y, radius, 0, 7); } }, "leaf", "leafShade", [13, -12]);
  },
  pine(pen, palette) {
    pen.fillStyle = palette.trunk;
    pen.fillRect(55, 206, 9, 30);
    cut(pen, palette, () => { pen.beginPath(); pen.moveTo(60, 4); for (const [x, y] of [[84, 74], [74, 74], [100, 142], [86, 142], [114, 214], [6, 214], [34, 142], [20, 142], [46, 74], [36, 74]]) pen.lineTo(x, y); pen.closePath(); }, "leaf", "leafShade", [17, -6]);
  },
  bush(pen, palette) {
    cut(pen, palette, () => { pen.beginPath(); for (const [x, y, radius] of [[34, 44, 28], [78, 34, 34], [122, 46, 26]]) { pen.moveTo(x + radius, y); pen.arc(x, y, radius, 0, 7); } pen.rect(8, 46, 140, 24); });
  },
  rock(pen, palette) {
    cut(pen, palette, () => poly(pen, [2, 90, 14, 52, 40, 30, 58, 8, 92, 16, 112, 40, 138, 58, 152, 90]), "concrete", "concreteShade", [26, 5]);
  },
};

const houses: Record<string, (pen: Pen, palette: Palette) => void> = {
  cottage(pen, palette) {
    pen.fillStyle = palette.wall;
    pen.fillRect(10, 74, 180, 86);
    pen.fillStyle = palette.wallShade;
    pen.fillRect(132, 74, 58, 86);
    pen.fillStyle = palette.roof;
    poly(pen, [0, 78, 34, 22, 166, 22, 200, 78]);
    pen.fill();
    pen.fillStyle = palette.wallShade;
    pen.fillRect(140, 6, 18, 34);
    pen.fillStyle = palette.pane;
    for (const x of [28, 88, 150]) pen.fillRect(x, 96, 22, 26);
    pen.fillStyle = palette.roof;
    pen.fillRect(60, 104, 18, 56);
  },
  terrace(pen, palette) {
    for (const [index, x] of [0, 78, 156].entries()) {
      pen.fillStyle = index % 2 ? palette.wallShade : palette.wall;
      pen.fillRect(x, 60, 78, 180);
      pen.fillStyle = palette.roof;
      poly(pen, [x - 2, 62, x + 39, 14, x + 80, 62]);
      pen.fill();
      pen.fillStyle = palette.pane;
      for (const [row, y] of [84, 132, 184].entries()) for (const column of [14, 46]) if ((index * 5 + row * 3 + column) % 4) pen.fillRect(x + column, y, 18, 26);
    }
  },
  barn(pen, palette) {
    pen.fillStyle = palette.wallShade;
    pen.fillRect(8, 60, 224, 80);
    pen.fillStyle = palette.roof;
    poly(pen, [0, 64, 20, 14, 220, 14, 240, 64]);
    pen.fill();
    pen.fillStyle = palette.trunk;
    pen.fillRect(92, 80, 56, 60);
  },
  lamppost(pen, palette) {
    pen.strokeStyle = palette.concreteShade;
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(12, 240);
    pen.lineTo(12, 34);
    pen.quadraticCurveTo(12, 10, 40, 10);
    pen.lineTo(74, 12);
    pen.stroke();
    pen.fillStyle = palette.night ? palette.pane : palette.plate;
    round(pen, 54, 12, 30, 7, 3);
    pen.fill();
  },
  pylon(pen, palette) {
    pen.strokeStyle = palette.night ? palette.hillFar : palette.concreteShade;
    pen.lineWidth = 3;
    pen.beginPath();
    for (const [x1, y1, x2, y2] of [[34, 300, 62, 60], [106, 300, 78, 60], [62, 60, 70, 6], [78, 60, 70, 6], [34, 300, 90, 160], [106, 300, 50, 160], [50, 160, 80, 80], [90, 160, 60, 80], [16, 70, 124, 70], [26, 112, 114, 112], [16, 70, 62, 58], [124, 70, 78, 58]]) { pen.moveTo(x1, y1); pen.lineTo(x2, y2); }
    pen.stroke();
  },
};

/** Someone else's car, from behind or coming the other way. */
function car(pen: Pen, palette: Palette, paint: Tone, front: boolean, van: boolean) {
  const top = van ? 8 : 34;
  pen.fillStyle = palette.shade;
  pen.globalAlpha = palette.night ? 0.8 : 0.3;
  round(pen, 14, 158, 172, 14, 7);
  pen.fill();
  pen.globalAlpha = 1;
  pen.fillStyle = palette.onPlate;
  round(pen, 24, 140, 30, 30, 6);
  pen.fill();
  round(pen, 146, 140, 30, 30, 6);
  pen.fill();
  // The body, then the same a little up and to the left in the light, as everything here is made.
  const body = () => {
    pen.beginPath();
    if (van) pen.roundRect(16, top, 168, 146, [16, 16, 10, 10]);
    else {
      pen.moveTo(14, 104);
      pen.quadraticCurveTo(16, 88, 34, 84);
      pen.lineTo(52, 46);
      pen.quadraticCurveTo(58, top, 74, top);
      pen.lineTo(126, top);
      pen.quadraticCurveTo(142, top, 148, 46);
      pen.lineTo(166, 84);
      pen.quadraticCurveTo(184, 88, 186, 104);
      pen.lineTo(184, 146);
      pen.quadraticCurveTo(182, 154, 172, 154);
      pen.lineTo(28, 154);
      pen.quadraticCurveTo(18, 154, 16, 146);
      pen.closePath();
    }
  };
  cut(pen, palette, body, paint, "carDark", [3, -5]);
  pen.fillStyle = palette.carGlass;
  if (van) round(pen, 34, top + 14, 132, front ? 46 : 34, 8);
  else poly(pen, [48, 82, 62, 48, 138, 48, 152, 82]);
  pen.fill();
  const y = van ? 100 : 98;
  if (front) {
    pen.fillStyle = palette.carGlass;
    round(pen, 66, 116, 68, 16, 8);
    pen.fill();
    pen.fillStyle = palette.head;
    for (const x of [22, 144]) { round(pen, x, y, 34, 12, 6); pen.fill(); }
  } else {
    pen.fillStyle = palette.tail;
    if (van) for (const x of [20, 170]) { round(pen, x, y - 14, 10, 34, 4); pen.fill(); }
    else { round(pen, 20, y, 160, 6, 3); pen.fill(); for (const x of [20, 152]) { round(pen, x, y, 28, 12, 5); pen.fill(); } }
    pen.fillStyle = palette.plate;
    round(pen, 80, 124, 40, 12, 3);
    pen.fill();
  }
}

/** A cloud with a flat bottom, as they have over a warm country, and the sun on one shoulder of it. */
function cloud(pen: Pen, palette: Palette, which: number) {
  const bumps = [[[70, 74, 34], [128, 52, 46], [196, 66, 38], [250, 82, 26]], [[52, 84, 22], [104, 70, 32], [170, 48, 46], [232, 68, 36]], [[90, 80, 26], [150, 66, 34], [206, 78, 26]]][which % 3];
  cut(pen, palette, () => { pen.beginPath(); for (const [x, y, radius] of bumps) { pen.moveTo(x + radius, y); pen.arc(x, y, radius, 0, 7); } pen.roundRect(bumps[0][0] - bumps[0][2] - 14, 82, bumps.at(-1)![0] + bumps.at(-1)![2] + 28 - bumps[0][0] + bumps[0][2], 24, 12); }, "cloud", "cloudShade", [7, -11]);
}
/** Out for the afternoon. */
function boat(pen: Pen, palette: Palette) {
  pen.fillStyle = palette.plate;
  poly(pen, [66, 6, 66, 112, 22, 112]);
  pen.fill();
  pen.fillStyle = palette.wallShade;
  poly(pen, [72, 22, 72, 112, 104, 112]);
  pen.fill();
  pen.fillStyle = palette.concreteShade;
  poly(pen, [12, 120, 116, 120, 104, 138, 26, 138]);
  pen.fill();
}
/** What it charges from: a plain slab with a dark face, and a line of the car's own light down it. */
function post(pen: Pen, palette: Palette) {
  cut(pen, palette, () => round(pen, 6, 4, 60, 194, [14, 14, 4, 4]), "wall", "wallShade", [4, 0]);
  pen.fillStyle = palette.onPlate;
  round(pen, 14, 16, 44, 62, 7);
  pen.fill();
  pen.fillStyle = palette.night ? palette.lamp : palette.lampDeep;
  poly(pen, [39, 24, 24, 49, 34, 49, 31, 68, 48, 42, 37, 42]);
  pen.fill();
  round(pen, 14, 88, 44, 5, 2.5);
  pen.fill();
  pen.fillStyle = palette.onPlate;
  round(pen, 27, 100, 18, 22, 6);
  pen.fill();
}

function glow(pen: Pen, colour: string, core: string) {
  const light = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, core);
  light.addColorStop(0.07, core);
  light.addColorStop(0.16, fade(colour, 0.55));
  light.addColorStop(0.45, fade(colour, 0.14));
  light.addColorStop(1, fade(colour, 0));
  pen.fillStyle = light;
  pen.fillRect(0, 0, 128, 128);
}

/** A pair of lamps seen in a wet road: long, and gone before it gets to us. */
function streak(pen: Pen, colour: string) {
  for (const x of [28, 100]) {
    const run = pen.createLinearGradient(0, 0, 0, 200);
    run.addColorStop(0, fade(colour, 0.6));
    run.addColorStop(0.3, fade(colour, 0.26));
    run.addColorStop(1, fade(colour, 0));
    pen.save();
    pen.translate(x, 0);
    for (const [half, much] of [[20, 0.3], [12, 0.4], [5, 0.6]]) { pen.globalAlpha = much; pen.fillStyle = run; pen.fillRect(-half, 0, half * 2, 200); }
    pen.restore();
  }
}

const FONT = '"Geist Variable", system-ui, sans-serif';
function sign(pen: Pen, palette: Palette, kind: string) {
  pen.fillStyle = palette.concreteShade;
  pen.fillRect(61, 118, 6, 132);
  if (kind.startsWith("limit")) {
    pen.fillStyle = palette.ban;
    pen.beginPath();
    pen.arc(64, 64, 60, 0, 7);
    pen.fill();
    pen.fillStyle = palette.plate;
    pen.beginPath();
    pen.arc(64, 64, 45, 0, 7);
    pen.fill();
    pen.fillStyle = palette.onPlate;
    const words = kind.slice(6);
    pen.font = `650 ${words.length > 2 ? 42 : 54}px ${FONT}`;
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    pen.letterSpacing = "-2px";
    pen.fillText(words, 63, words.length > 2 ? 79 : 83);
  } else if (kind === "charger") {
    pen.fillStyle = palette.lampDeep;
    round(pen, 10, 10, 108, 108, 22);
    pen.fill();
    pen.fillStyle = palette.plate;
    poly(pen, [72, 26, 38, 70, 60, 70, 54, 102, 90, 56, 67, 56]);
    pen.fill();
  } else {
    pen.fillStyle = palette.board;
    round(pen, 6, 18, 116, 92, 10);
    pen.fill();
    pen.strokeStyle = palette.onBoard;
    pen.lineWidth = 17;
    pen.lineJoin = "miter";
    const way = kind.endsWith("right") ? 1 : -1;
    for (const x of [-22, 18]) {
      pen.beginPath();
      pen.moveTo(64 + way * (x - 12), 34);
      pen.lineTo(64 + way * (x + 14), 64);
      pen.lineTo(64 + way * (x - 12), 94);
      pen.stroke();
    }
  }
}

/** A board with where a road goes, and an arrow the way it goes. */
function board(pen: Pen, palette: Palette, text: string) {
  const [way, words] = text.split("|");
  pen.fillStyle = palette.concreteShade;
  pen.fillRect(60, 100, 8, 150);
  pen.fillRect(372, 100, 8, 150);
  pen.fillStyle = palette.board;
  round(pen, 4, 4, 432, 124, 16);
  pen.fill();
  pen.strokeStyle = palette.onBoard;
  pen.globalAlpha = 0.5;
  pen.lineWidth = 3;
  round(pen, 11, 11, 418, 110, 11);
  pen.stroke();
  pen.globalAlpha = 1;
  const left = way.endsWith("left");
  const steep = way.startsWith("bear");
  pen.lineWidth = 11;
  pen.lineCap = pen.lineJoin = "round";
  pen.save();
  pen.translate(left ? 62 : 378, 66);
  pen.rotate(((left ? -1 : 1) * (steep ? 40 : 90) * Math.PI) / 180);
  pen.beginPath();
  pen.moveTo(0, 28);
  pen.lineTo(0, -26);
  pen.moveTo(-19, -6);
  pen.lineTo(0, -27);
  pen.lineTo(19, -6);
  pen.stroke();
  pen.restore();
  pen.fillStyle = palette.onBoard;
  let size = 46;
  do pen.font = `600 ${size}px ${FONT}`; while (pen.measureText(words).width > 288 && --size > 20);
  pen.textAlign = left ? "left" : "right";
  pen.textBaseline = "middle";
  pen.letterSpacing = "-1px";
  pen.fillText(words, left ? 112 : 328, 68);
}

const paints: Tone[] = ["car", "carDark", "carTint", "wallShade"];

const kept = keeper<Sprite>();

/** Draws each the first time it's asked for. */
export function makeSprites(own: Palette) {
  const made = new Map<string, Sprite>();
  const draw = (width: number, height: number, tall: number, paint: (pen: Pen) => void): Sprite => {
    const image = document.createElement("canvas");
    image.width = width;
    image.height = height;
    paint(image.getContext("2d")!);
    return { image, tall, wide: (tall * width) / height };
  };
  /** A house is lit on the other side by being turned round. */
  const turned = (width: number, palette: Palette, paint: (pen: Pen, palette: Palette) => void) => (pen: Pen) => {
    if (side > 0) { pen.translate(width, 0); pen.scale(-1, 1); }
    paint(pen, palette);
  };
  const make = (kind: Kind, palette: Palette): Sprite => {
    if (kind === "poplar") return draw(80, 240, 13, (pen) => trees.poplar(pen, palette));
    if (kind === "round") return draw(196, 180, 8, (pen) => trees.round(pen, palette));
    if (kind === "pine") return draw(120, 236, 11, (pen) => trees.pine(pen, palette));
    if (kind === "bush") return draw(152, 70, 1.9, (pen) => trees.bush(pen, palette));
    if (kind === "rock") return draw(154, 90, 3.4, (pen) => trees.rock(pen, palette));
    if (kind === "cottage") return draw(200, 160, 7, turned(200, palette, houses.cottage));
    if (kind === "terrace") return draw(236, 240, 11.5, turned(236, palette, houses.terrace));
    if (kind === "barn") return draw(240, 140, 7.5, turned(240, palette, houses.barn));
    if (kind === "lamppost") return draw(90, 240, 7.6, (pen) => houses.lamppost(pen, palette));
    if (kind === "pylon") return draw(140, 300, 34, (pen) => houses.pylon(pen, palette));
    if (kind === "boat") return draw(128, 140, 11, (pen) => boat(pen, palette));
    if (kind === "post") return draw(72, 200, 1.95, (pen) => post(pen, palette));
    if (kind.startsWith("cloud-")) return draw(300, 120, 1, (pen) => cloud(pen, palette, Number(kind.at(-1))));
    if (kind.startsWith("board-")) return draw(440, 250, 5, (pen) => board(pen, palette, kind.slice(6)));
    if (kind.startsWith("back-") || kind.startsWith("front-")) return draw(200, 176, 1.62, (pen) => car(pen, palette, paints[Number(kind.at(-1))] ?? "car", kind.startsWith("front"), false));
    if (kind.startsWith("van-")) return draw(200, 176, 2.1, (pen) => car(pen, palette, "car", kind.endsWith("front"), true));
    if (kind === "glow-head") return draw(128, 128, 2.6, (pen) => glow(pen, palette.head, palette.head));
    if (kind === "glow-tail") return draw(128, 128, 1.6, (pen) => glow(pen, palette.tail, palette.tail));
    if (kind.startsWith("streak-")) return draw(128, 200, 3.4, (pen) => streak(pen, kind.endsWith("head") ? palette.head : palette.tail));
    if (kind === "glow-pane") return draw(128, 128, 5, (pen) => glow(pen, palette.pane, palette.pane));
    if (kind === "glow-lamp") return draw(128, 128, 1.2, (pen) => glow(pen, palette.lamp, palette.head));
    return draw(128, 250, 3.1, (pen) => sign(pen, palette, kind));
  };
  /** `left` is whether the sun is to the left of it. */
  return (kind: Kind, left = true): Sprite => {
    const key = left ? kind : `${kind}>`;
    let sprite = made.get(key);
    if (!sprite) {
      sprite = kept(key, own, (palette) => {
        side = left ? -1 : 1;
        return make(kind, palette);
      });
      made.set(key, sprite);
    }
    return sprite;
  };
}
export type Sprites = ReturnType<typeof makeSprites>;
