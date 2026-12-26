/*
 * The road of Plectrum: the neck of a guitar, lying across the machine and
 * going away from you. Its frets are the beats and its dots the bars, so what
 * moves towards you is the song itself. With less movement it's the same song
 * as it's written down for a guitar: a sheet that lies still.
 */
import { canvasOf, shade } from "./paint.js";
import type { Lane, Note, Take } from "./plectrum.js";

export type View = {
  width: number;
  height: number;
  unit: number;
  /** Where the neck ends, which is the edge of the machine, and from the top. */
  front: number;
  /** Where the strings are struck. */
  strike: number;
  /** Where all of it would meet, far away. */
  far: number;
  /** Half of the neck, where it's struck, and which strings lie on it. */
  half: number;
  lanes: readonly Lane[];
  dark: boolean;
  /** Pixels of the screen to one of these. */
  sharp: number;
};
/** Something that has just happened on a string, at a moment of the page's own time. */
export type Spark = { lane: Lane; how: "right" | "near" | "empty"; off: number; since: number };
export type Scene = {
  notes: readonly Note[];
  take: Take;
  /** Where the song is, in seconds, and how long a beat and how much of the road can be seen. */
  at: number;
  beat: number;
  ahead: number;
  /** Which strings are under a finger. */
  down: readonly boolean[];
  sparks: readonly Spark[];
  /** How warm it is, from 0 to 1: a streak lights it up, slowly. */
  warm: number;
  /** The page's own time. */
  now: number;
};

/** The strings, from the lowest to the highest: each a little further round, and a little lighter. */
const inks = [[0.6, 0.2, 305], [0.67, 0.2, 345], [0.75, 0.17, 30], [0.84, 0.155, 75], [0.87, 0.18, 140]] as const;
export const inkOf = (lane: Lane, light = 0, much = 1, alpha = 1) => `oklch(${(inks[lane][0] + light).toFixed(3)} ${(inks[lane][1] * much).toFixed(3)} ${inks[lane][2]} / ${alpha})`;

/** How much of the neck is one string's, and how far that is from the middle. */
const shareOf = ({ half, lanes }: View) => (half * 2) / lanes.length;
const asideOf = ({ lanes }: View, lane: Lane) => lane - (lanes.length - 1) / 2;

/** How quickly it gets smaller. */
const DEEP = 4.4;
/** How far a spark goes on, in milliseconds. */
export const SPARK = 420;

/** A pick, one wide and one high, with its tip down. */
const PICK = "M-.5-.3C-.5-.44-.42-.5-.28-.5H.28C.42-.5.5-.44.5-.3.5 0 .2.44.07.49Q0 .52-.07.49C-.2.44-.5 0-.5-.3Z";

type Sprites = { picks: HTMLCanvasElement[]; gone: HTMLCanvasElement; glows: HTMLCanvasElement[]; ground: HTMLCanvasElement; plate: HTMLCanvasElement };

/** How large one that's right in front of you is, against its string's share of the neck, and how flat it lies. */
const [WIDE, FLAT] = [0.74, 0.74];
/** Everything that looks the same in every picture is painted once, for a room of this size. */
function paint(view: View): Sprites {
  const { half, lanes, sharp, dark, width, height, unit, front, strike, far } = view;
  const lane = shareOf(view);
  const size = lane * WIDE * 1.5;
  const pick = (face: (light: number) => string, edge: string) => canvasOf(size, size, sharp, (context) => {
    context.translate(size / 2, size / 2);
    const own = lane * WIDE;
    const shape = new Path2D();
    shape.addPath(new Path2D(PICK), new DOMMatrix().scale(own, own * FLAT));
    const thick = Math.max(2, own * 0.085);
    // Its side, with its shade under it, then the light all along the cut, then its face.
    context.save();
    context.translate(0, thick);
    shade(context, `rgb(0 0 0 / ${dark ? 0.7 : 0.42})`, thick * 0.8 * sharp, thick * 1.5 * sharp);
    context.fillStyle = edge;
    context.fill(shape);
    context.restore();
    context.fillStyle = face(0.17);
    context.fill(shape);
    context.save();
    context.translate(0, thick * 0.32);
    context.scale(0.93, 0.91);
    const down = context.createLinearGradient(0, -own * FLAT * 0.5, 0, own * FLAT * 0.5);
    down.addColorStop(0, face(0.045));
    down.addColorStop(1, face(-0.045));
    context.fillStyle = down;
    context.fill(shape);
    context.restore();
    context.save();
    context.clip(shape);
    context.strokeStyle = "rgb(255 255 255 / 0.85)";
    context.lineWidth = Math.max(1, own * 0.022);
    context.beginPath();
    context.moveTo(-own * 0.36, -own * FLAT * 0.465);
    context.lineTo(own * 0.36, -own * FLAT * 0.465);
    context.stroke();
    context.restore();
  });
  return {
    picks: lanes.map((each) => pick((light) => inkOf(each, light), inkOf(each, -0.2, 0.9))),
    gone: pick((light) => `oklch(${(dark ? 0.36 : 0.72) + light * 0.5} 0.01 320)`, dark ? "oklch(0.22 0.01 320)" : "oklch(0.58 0.01 320)"),
    glows: lanes.map((each) => canvasOf(120, 120, 1, (context) => {
      const glow = context.createRadialGradient(60, 60, 0, 60, 60, 60);
      glow.addColorStop(0, `oklch(0.97 0.04 ${inks[each][2]} / 0.95)`);
      glow.addColorStop(0.22, inkOf(each, 0.1, 1, 0.72));
      glow.addColorStop(0.5, inkOf(each, 0.04, 1, 0.24));
      glow.addColorStop(1, inkOf(each, 0, 1, 0));
      context.fillStyle = glow;
      context.fillRect(0, 0, 120, 120);
    })),
    ground: canvasOf(width, height, sharp, (context) => {
      const at = (y: number) => (y - far) / (strike - far);
      const top = far + 4;
      const side = (y: number, more = 0) => half * at(y) * (1 + more);
      const slab = (more: number, down = 0) => {
        context.beginPath();
        context.moveTo(width / 2 - side(top, more), top + down);
        context.lineTo(width / 2 + side(top, more), top + down);
        context.lineTo(width / 2 + side(front, more), front + down);
        context.lineTo(width / 2 - side(front, more), front + down);
        context.closePath();
      };
      // What it throws on the machine, and on the wall behind.
      context.save();
      shade(context, `rgb(${dark ? "0 0 0 / 0.75" : "70 54 40 / 0.4"})`, 30 * unit * sharp, 10 * unit * sharp);
      context.fillStyle = "#000000";
      slab(0.03);
      context.fill();
      context.restore();
      // Its front, which is as thick as it is.
      const thick = 15 * unit;
      const [left, wide] = [width / 2 - side(front, 0.035), side(front, 0.035) * 2];
      const nose = context.createLinearGradient(0, front, 0, front + thick);
      nose.addColorStop(0, dark ? "oklch(0.36 0.02 45)" : "oklch(0.76 0.07 72)");
      nose.addColorStop(1, dark ? "oklch(0.2 0.012 45)" : "oklch(0.6 0.075 62)");
      context.fillStyle = nose;
      context.beginPath();
      context.roundRect(left, front - 4 * unit, wide, thick + 4 * unit, [0, 0, 6 * unit, 6 * unit]);
      context.fill();
      // The strip that runs along both of its sides.
      slab(0.035);
      const strip = context.createLinearGradient(0, far, 0, front);
      strip.addColorStop(0, dark ? "oklch(0.5 0.02 80)" : "oklch(0.7 0.05 70)");
      strip.addColorStop(1, dark ? "oklch(0.86 0.03 88)" : "oklch(0.42 0.06 45)");
      context.fillStyle = strip;
      context.fill();
      slab(0);
      const wood = context.createLinearGradient(0, far, 0, front);
      wood.addColorStop(0, dark ? "oklch(0.15 0.01 40)" : "oklch(0.78 0.06 74)");
      wood.addColorStop(1, dark ? "oklch(0.265 0.017 42)" : "oklch(0.88 0.058 80)");
      context.fillStyle = wood;
      context.fill();
      // The grain goes the way the neck does.
      context.save();
      context.clip();
      for (let line = 0; line < 46; line++) {
        const luck = Math.abs(Math.sin(line * 12.9898) * 43758.5453) % 1;
        const x = (line / 45) * 2 - 1 + (luck - 0.5) * 0.05;
        context.strokeStyle = dark ? `rgb(255 214 170 / ${0.015 + luck * 0.045})` : `rgb(120 66 20 / ${0.03 + luck * 0.09})`;
        context.lineWidth = (0.8 + luck * 2.4) * unit;
        context.beginPath();
        context.moveTo(width / 2 + x * side(top), top);
        context.lineTo(width / 2 + (x + (luck - 0.5) * 0.03) * side(front), front);
        context.stroke();
      }
      context.restore();
      context.fillStyle = "rgb(255 255 255 / 0.55)";
      context.fillRect(left + 4 * unit, front - 0.5, wide - 8 * unit, Math.max(1, 1.6 * unit));
    }),
    // What the strings go over where they're struck: a plate, and a hole under each.
    plate: canvasOf(half * 2.3, lane, sharp, (context) => {
      context.translate(half * 1.15, lane / 2);
      const tall = lane * 0.5;
      const wide = half * 2.02;
      const metal = context.createLinearGradient(0, -tall / 2, 0, tall / 2);
      for (const [stop, light] of dark ? [[0, 0.82], [0.1, 0.5], [0.5, 0.38], [1, 0.27]] : [[0, 1], [0.1, 0.92], [0.5, 0.84], [1, 0.72]]) metal.addColorStop(stop, `oklch(${light} 0.008 260)`);
      context.fillStyle = metal;
      context.beginPath();
      context.roundRect(-wide / 2, -tall / 2, wide, tall, tall * 0.36);
      context.save();
      shade(context, "rgb(0 0 0 / 0.5)", 9 * unit * sharp, 5 * unit * sharp);
      context.fill();
      context.restore();
      context.strokeStyle = dark ? "rgb(0 0 0 / 0.7)" : "rgb(27 26 24 / 0.28)";
      context.lineWidth = 1;
      context.stroke();
      for (const each of lanes) {
        const x = asideOf(view, each) * lane;
        const [rx, ry] = [lane * 0.32, tall * 0.33];
        context.fillStyle = dark ? "rgb(255 255 255 / 0.2)" : "#ffffff";
        context.beginPath();
        context.ellipse(x, 1.6 * unit, rx + 1, ry + 1, 0, 0, Math.PI * 2);
        context.fill();
        const hole = context.createLinearGradient(0, -ry, 0, ry);
        hole.addColorStop(0, dark ? "oklch(0.1 0.01 300)" : "oklch(0.42 0.012 300)");
        hole.addColorStop(1, dark ? "oklch(0.21 0.02 300)" : "oklch(0.62 0.014 300)");
        context.fillStyle = hole;
        context.beginPath();
        context.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = inkOf(each);
        context.lineWidth = Math.max(1.5, 2.4 * unit);
        context.beginPath();
        context.ellipse(x, 0, rx * 0.86, ry * 0.8, 0, 0, Math.PI * 2);
        context.stroke();
      }
    }),
  };
}
const kept = new WeakMap<View, Sprites>();
const spritesOf = (view: View) => {
  let sprites = kept.get(view);
  if (!sprites) kept.set(view, (sprites = paint(view)));
  return sprites;
};

/** How large something is that's due in so many shares of what can be seen: 1 where it's struck. */
const sizeAt = (due: number) => 1 / (1 + Math.max(-0.2, due) * DEEP);

export function drawRoad(context: CanvasRenderingContext2D, scene: Scene, view: View) {
  const { width, height, unit, front, strike, far, half, lanes, dark } = view;
  const { notes, take, at, beat, ahead, down, sparks, warm, now } = scene;
  const { picks, gone, glows, ground, plate } = spritesOf(view);
  const [middle, deep, lane] = [width / 2, strike - far, shareOf(view)];
  const dueOf = (second: number) => (second - at) / ahead;
  const across = (each: Lane, size: number) => middle + asideOf(view, each) * lane * size;
  context.clearRect(0, 0, width, height);
  context.drawImage(ground, 0, 0, width, height);

  // The frets. Each is a wire with the light on its upper side and its own shade under it.
  // How far from the middle each of a pair of dots is: between two strings, and not under one.
  const apart = lanes.length % 2 ? lanes.length / 2 - 1 : 1;
  const last = 1 - (front - strike) / deep;
  const first = Math.ceil((at - ahead * 0.2) / beat);
  for (let count = first; count * beat < at + ahead * 1.15; count++) {
    const size = sizeAt(dueOf(count * beat));
    const y = far + deep * size;
    if (y > front || size < last * 0.1) continue;
    const [from, wide, thick] = [middle - half * size, half * 2 * size, Math.max(1, (count % 4 ? 3 : 5.5) * unit * size)];
    context.fillStyle = dark ? "rgb(0 0 0 / 0.6)" : "rgb(70 40 14 / 0.4)";
    context.fillRect(from, y + thick * 0.5, wide, thick);
    context.fillStyle = dark ? (count % 4 ? "oklch(0.6 0.012 85)" : "oklch(0.8 0.02 85)") : count % 4 ? "oklch(0.8 0.012 85)" : "oklch(0.97 0.01 85)";
    context.fillRect(from, y - thick * 0.5, wide, thick);
    // Mother of pearl, in the middle of every other bar, and two of them where it begins again.
    if (count % 8 !== 2) continue;
    const pearl = sizeAt(dueOf((count + 0.5) * beat));
    const [py, r] = [far + deep * pearl, lane * 0.17 * pearl];
    if (py + r > strike) continue;
    context.fillStyle = dark ? "oklch(0.86 0.025 95 / 0.8)" : "oklch(0.5 0.04 60 / 0.55)";
    for (const x of count % 32 === 26 ? [-apart, apart] : [0]) {
      context.beginPath();
      context.ellipse(middle + x * lane * pearl, py, r, r * 0.55, 0, 0, Math.PI * 2);
      context.fill();
    }
  }
  // It gets warmer with a streak, from where it's struck.
  if (warm > 0.01) {
    const light = context.createLinearGradient(0, strike, 0, far + deep * 0.25);
    light.addColorStop(0, `oklch(0.8 0.16 35 / ${(0.42 * warm).toFixed(3)})`);
    light.addColorStop(0.55, `oklch(0.7 0.18 345 / ${(0.2 * warm).toFixed(3)})`);
    light.addColorStop(1, "oklch(0.6 0.2 320 / 0)");
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(middle - half * 0.25, far + deep * 0.25);
    context.lineTo(middle + half * 0.25, far + deep * 0.25);
    context.lineTo(middle + (half * (front - far)) / deep, front);
    context.lineTo(middle - (half * (front - far)) / deep, front);
    context.fill();
  }

  // The strings: the lowest is the thickest. One that has been struck swings, and is seen where it has been.
  const end = (front - far) / deep;
  for (const each of lanes) {
    const [x0, x1] = [across(each, 0.02), across(each, end)];
    const thick = (4.6 - each * 0.8) * unit;
    const struck = sparks.findLast((spark) => spark.lane === each && spark.how !== "empty");
    const left = struck ? Math.max(0, 1 - (now - struck.since) / 380) : 0;
    const held = take.held[each] !== null;
    const swing = Math.max(left * left * 7, held ? 3.4 : 0) * unit;
    const string = (off: number, alpha: number, ink: string, wide: number) => {
      context.globalAlpha = alpha;
      context.strokeStyle = ink;
      context.lineWidth = wide;
      context.beginPath();
      context.moveTo(x0, far + deep * 0.02);
      if (off) context.quadraticCurveTo((x0 + x1) / 2 + off * 0.4 + (x1 - x0) * 0.24, far + (front - far) * 0.72, x1, front);
      else context.lineTo(x1, front);
      context.stroke();
    };
    string(0, dark ? 0.55 : 0.28, dark ? "#000000" : "rgb(60 34 12)", thick + 2.2 * unit);
    if (swing > 0.4) {
      const to = Math.sin(now / 9 + each) * swing;
      for (const [share, alpha] of [[-1, 0.4], [1, 0.4]]) string(to * share, alpha * Math.min(1, left + (held ? 0.8 : 0)), inkOf(each, 0.08), thick);
    }
    string(0, 1, down[each] || held ? inkOf(each, 0.1, 0.8) : dark ? "oklch(0.72 0.02 85)" : "oklch(0.58 0.025 70)", thick * 0.62);
  }
  context.globalAlpha = 1;

  // Two of them at once are one thing, and a bar between them says so.
  const seen: number[] = [];
  for (let index = Math.max(0, take.next - 12); index < notes.length && notes[index].at < at + ahead * 1.12; index++) {
    if (dueOf(notes[index].at + notes[index].long) > -0.16) seen.push(index);
  }
  for (const index of seen) {
    const note = notes[index];
    const fate = take.fates[index];
    if (note.long) {
      const holding = take.held[note.lane] === index;
      if (fate !== "coming" && !holding && fate !== "missed") continue;
      // One that got away goes on to the end of the neck, and no further.
      const near = Math.min(end, sizeAt(Math.max(holding ? 0 : -0.16, dueOf(note.at))));
      const away = Math.min(end, sizeAt(Math.min(1.1, dueOf(note.at + note.long))));
      const wide = lane * (holding ? 0.2 : 0.15);
      context.fillStyle = fate === "missed" ? (dark ? "oklch(0.4 0.01 320 / 0.7)" : "oklch(0.66 0.01 320 / 0.7)") : inkOf(note.lane, holding ? 0.14 : 0.02, 1, holding ? 1 : 0.85);
      context.beginPath();
      context.moveTo(across(note.lane, near) - wide * near, far + deep * near);
      context.lineTo(across(note.lane, away) - wide * away, far + deep * away);
      context.lineTo(across(note.lane, away) + wide * away, far + deep * away);
      context.lineTo(across(note.lane, near) + wide * near, far + deep * near);
      context.fill();
    }
    const other = notes[index + 1];
    if (other?.at === note.at && fate === "coming" && take.fates[index + 1] === "coming") {
      const size = sizeAt(dueOf(note.at));
      const [y, tall] = [far + deep * size, lane * 0.13 * size];
      context.fillStyle = dark ? "rgb(255 255 255 / 0.72)" : "rgb(48 26 40 / 0.62)";
      context.fillRect(across(note.lane, size), y - tall / 2, across(other.lane, size) - across(note.lane, size), tall);
    }
  }
  context.drawImage(plate, middle - half * 1.15, strike - lane / 2, half * 2.3, lane);
  for (const each of lanes) {
    if (!down[each] && take.held[each] === null) continue;
    const wide = lane * (take.held[each] === null ? 0.95 : 1.5);
    context.drawImage(glows[each], across(each, 1) - wide / 2, strike - wide * 0.34, wide, wide * 0.68);
  }
  // The furthest first, so that each lies over what's behind it.
  for (const index of seen.reverse()) {
    const { at: due, lane: each } = notes[index];
    const fate = take.fates[index];
    if (fate !== "coming" && fate !== "missed") continue;
    const size = sizeAt(dueOf(due));
    const y = far + deep * size;
    if (y > front + lane * 0.2) continue;
    const wide = lane * WIDE * 1.5 * size;
    context.globalAlpha = Math.max(0, Math.min(1, (front - y) / (front - strike) * 1.6));
    context.drawImage(fate === "missed" ? gone : picks[each], across(each, size) - wide / 2, y - wide / 2, wide, wide);
  }
  context.globalAlpha = 1;
  for (const { lane: each, how, off, since } of sparks) {
    const age = (now - since) / SPARK;
    if (age >= 1 || how === "empty") continue;
    const [x, left] = [across(each, 1), (1 - age) ** 2];
    const wide = lane * (how === "right" ? 2.1 : 1.35);
    context.globalAlpha = left;
    context.drawImage(glows[each], x - wide / 2, strike - wide * 0.36, wide, wide * 0.72);
    // It's flicked up off the string and out of the way.
    const [size, up] = [lane * WIDE * 1.5 * (1 + age * 0.25), lane * 0.9 * (1 - (1 - age) ** 2)];
    context.globalAlpha = left * 0.9;
    context.drawImage(picks[each], x - size / 2, strike - up - size / 2, size, size);
    context.globalAlpha = Math.min(1, (1 - age) * 2);
    if (how === "near") {
      context.fillStyle = dark ? "#ffffff" : "oklch(0.3 0.03 320)";
      context.font = `600 ${Math.round(15 * Math.max(1, unit))}px "Geist Variable", system-ui, sans-serif`;
      context.textAlign = "center";
      context.fillText(off < 0 ? "Early" : "Late", x, strike - lane * 0.62 - up * 0.5);
    }
  }
  context.globalAlpha = 1;
  // What's furthest away isn't there yet.
  const mist = context.createLinearGradient(0, far, 0, far + deep * 0.36);
  mist.addColorStop(0, "#000000");
  mist.addColorStop(0.42, "#000000");
  mist.addColorStop(1, "rgb(0 0 0 / 0)");
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = mist;
  context.fillRect(0, 0, width, far + deep * 0.36);
  context.globalCompositeOperation = "source-over";
}

export function drawSheet(context: CanvasRenderingContext2D, scene: Scene, view: View, top: number, bottom: number) {
  const { width, height, unit, dark, half, lanes } = view;
  const { notes, take, at, beat, down, sparks, now, warm } = scene;
  const { picks, gone, glows } = spritesOf(view);
  const wide = Math.min(width - 32, 860 * unit);
  // As many bars to a line as leave the notes apart from each other.
  const bars = wide < 520 ? 1 : 2;
  const lasts = beat * 4 * bars;
  const line = Math.max(0, Math.floor(at / lasts));
  const gap = 18 * unit;
  const tall = (bottom - top - gap) / 2;
  const left = (width - wide) / 2;
  const [start, run] = [left + 30 * unit, wide - 54 * unit];
  context.clearRect(0, 0, width, height);
  // The line that's being played, and the one after it. When it's done, its place takes the next but one.
  for (const place of [0, 1]) {
    const own = line % 2 === place ? line : line + 1;
    const y = top + place * (tall + gap);
    const current = own === line;
    context.fillStyle = dark ? "rgb(0 0 0 / 0.5)" : "rgb(70 54 40 / 0.16)";
    context.beginPath();
    context.roundRect(left, y + 4 * unit, wide, tall, 18 * unit);
    context.fill();
    context.fillStyle = dark ? `oklch(${current ? 0.265 : 0.215} ${0.015 + (current ? warm * 0.03 : 0)} 40)` : `oklch(${current ? 0.965 : 0.915} ${0.022 + (current ? warm * 0.025 : 0)} 80)`;
    context.beginPath();
    context.roundRect(left, y, wide, tall, 18 * unit);
    context.fill();
    context.fillStyle = dark ? "rgb(255 255 255 / 0.14)" : "#ffffff";
    context.fillRect(left + 18 * unit, y, wide - 36 * unit, 1.5);
    const step = tall / (lanes.length + 0.6);
    // The lowest string is the lowest line, as it's written.
    const lineOf = (lane: Lane) => y + tall / 2 - asideOf(view, lane) * step;
    const x = (second: number) => start + ((second - own * lasts) / lasts) * run;
    for (let count = 0; count <= bars * 4; count++) {
      context.fillStyle = dark ? `rgb(255 255 255 / ${count % 4 ? 0.07 : 0.24})` : `rgb(80 50 20 / ${count % 4 ? 0.09 : 0.3})`;
      context.fillRect(x((own * bars * 4 + count) * beat) - 0.75, lineOf(lanes[lanes.length - 1]), count % 4 ? 1.5 : 2.5, step * (lanes.length - 1));
    }
    for (const lane of lanes) {
      context.fillStyle = current && (down[lane] || take.held[lane] !== null) ? inkOf(lane, 0.05) : dark ? "oklch(0.6 0.015 80)" : "oklch(0.6 0.03 70)";
      context.fillRect(start - 8 * unit, lineOf(lane) - 1, run + 16 * unit, Math.max(1, (2.6 - lane * 0.4) * unit));
    }
    const size = Math.min(step * 1.25, half * 0.36);
    notes.forEach((note, index) => {
      if (note.at < own * lasts - 0.01 || note.at >= (own + 1) * lasts - 0.01) return;
      const fate = take.fates[index];
      const [px, py] = [x(note.at), lineOf(note.lane)];
      context.globalAlpha = fate === "right" || fate === "near" ? 0.22 : 1;
      if (note.long) {
        context.fillStyle = fate === "missed" ? (dark ? "oklch(0.4 0.01 320)" : "oklch(0.72 0.01 320)") : inkOf(note.lane, 0, 1, 0.8);
        context.beginPath();
        context.roundRect(px, py - size * 0.12, Math.min((note.long / lasts) * run, start + run - px), size * 0.24, size * 0.12);
        context.fill();
      }
      const all = size * 1.5;
      context.drawImage(fate === "missed" ? gone : picks[note.lane], px - all / 2, py - all / 2, all, all);
    });
    context.globalAlpha = 1;
    if (!current) continue;
    for (const { lane, how, since } of sparks) {
      const age = (now - since) / SPARK;
      if (age >= 1 || how === "empty") continue;
      const glow = size * (how === "right" ? 2.4 : 1.6);
      context.globalAlpha = 1 - age;
      context.drawImage(glows[lane], x(at) - glow / 2, lineOf(lane) - glow / 2, glow, glow);
    }
    context.globalAlpha = 1;
    context.fillStyle = dark ? "#ffffff" : "oklch(0.35 0.12 330)";
    context.beginPath();
    context.roundRect(Math.max(start - 12 * unit, x(at)) - 1.5, y + 6 * unit, 3, tall - 12 * unit, 1.5);
    context.fill();
  }
}
