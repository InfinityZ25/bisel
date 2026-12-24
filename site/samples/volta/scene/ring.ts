/*
 * Power, as a ring of light round the figure's foot. From the front it burns
 * round to the right, and gives back to the left. It lies on the road, so it's
 * drawn as anything on the road is, and a circle on a road is an ellipse on the
 * glass: that's what its light is painted through.
 */
import { fade, type Palette } from "./palette.js";
import { ground, type Eye, type Point } from "./view.js";

/** Degrees from the front to either end. */
export const REACH = 146;
const here: Point = { x: 0, y: 0, far: 0 };
const RAD = Math.PI / 180;

export type Ring = {
  /** How high the road is under it. */
  z: number;
  /** Metres from its middle to its middle line. */
  radius: number;
  /** From -1, giving back all it can, to 1. */
  level: number;
  /** How far down the foot is on the same scale, or null with no foot on anything. */
  foot: number | null;
  /** How far its waves have run, in turns. */
  run: number;
  /** How bright it is altogether: asleep, it's a groove. */
  awake: number;
};

/** So many dots across for all of its light. It's soft, so nobody sees how few. */
const SMALL = 224;
/** How far past its own middle line the light reaches, as a share of it. */
const SPREAD = 1.72;
const canvas = () => Object.assign(document.createElement("canvas"), { width: SMALL, height: SMALL });

/** Its light, and how that's made: a ring as soft as light is, and of that the part that's lit. */
export function makeRing(palette: Palette) {
  const colour = palette.night ? palette.lamp : palette.lampDeep;
  const [soft, lit] = [canvas(), canvas()];
  const [softPen, pen] = [soft.getContext("2d")!, lit.getContext("2d")!];
  const half = SMALL / 2;
  const round = softPen.createRadialGradient(half, half, 0, half, half, half);
  for (let step = 0; step <= 40; step++) {
    const from = Math.abs((step / 40) * SPREAD - 1);
    // Bright near it and gone twice over: quickly at first, then slowly. Inwards it has less room.
    const much = 0.6 * Math.exp(-((from / 0.13) ** 1.1)) + 0.3 * Math.exp(-((from / 0.34) ** 1.4));
    round.addColorStop(step / 40, fade(colour, step === 40 ? 0 : much * Math.min(1, (40 - step) / 8)));
  }
  softPen.fillStyle = round;
  softPen.fillRect(0, 0, SMALL, SMALL);
  let drawn = NaN;

  return (pen_: CanvasRenderingContext2D, eye: Eye, { z, radius, level, foot, run, awake }: Ring, side: "back" | "front") => {
    const put = (degrees: number, distance: number) => {
      const angle = degrees * RAD;
      ground(eye, z, Math.sin(angle) * distance, eye.behind - Math.cos(angle) * distance, here);
      pen_.lineTo(here.x, here.y);
    };
    /** A piece of a band round the figure, from one angle to another. */
    const band = (from: number, to: number, inner: number, outer: number) => {
      const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 6));
      pen_.beginPath();
      for (let step = 0; step <= steps; step++) put(from + ((to - from) * step) / steps, outer);
      for (let step = steps; step >= 0; step--) put(from + ((to - from) * step) / steps, inner);
      pen_.fill();
    };
    /** The part of a stretch that's on this side of the figure: it's drawn in two halves, with the figure between them. */
    const within = (from: number, to: number, paint: (from: number, to: number) => void) => {
      const [low, high] = [Math.min(from, to), Math.max(from, to)];
      if (side === "front") {
        if (low < 90 && high > -90) paint(Math.max(low, -90), Math.min(high, 90));
      } else {
        if (low < -90) paint(low, Math.min(high, -90));
        if (high > 90) paint(Math.max(low, 90), high);
      }
    };
    const [inner, outer] = [radius - 0.13, radius + 0.13];
    pen_.fillStyle = palette.groove;
    pen_.globalAlpha = palette.night ? 0.9 : 0.42;
    within(-REACH, REACH, (from, to) => band(from, to, inner, outer));
    // It's cut into the road: its far lip is in the light.
    pen_.fillStyle = palette.grooveEdge;
    pen_.globalAlpha = palette.night ? 0.55 : 0.9;
    within(-REACH, REACH, (from, to) => band(from, to, outer, outer + 0.022));
    pen_.globalAlpha = palette.night ? 0.22 : 0.4;
    within(-REACH, REACH, (from, to) => band(from, to, inner - 0.018, inner));
    // A line every tenth, longer at the half and at the end.
    pen_.fillStyle = palette.ink3;
    pen_.globalAlpha = 0.8;
    for (let tick = -10; tick <= 10; tick++) {
      const at = (tick * REACH) / 10;
      if (Math.abs(at) > 90 !== (side === "back")) continue;
      band(at - 0.3, at + 0.3, outer + 0.12, outer + (tick % 5 ? 0.2 : 0.34));
    }
    pen_.globalAlpha = 1;
    if (awake < 0.01) return;
    if (side === "back") {
      // What the figure counts, lying on the road before its foot.
      ground(eye, z, 0, eye.behind - radius * 0.66, here);
      const metre = eye.focal / here.far;
      pen_.save();
      pen_.translate(here.x, here.y);
      pen_.scale(1, (eye.z - z) / here.far);
      pen_.globalAlpha = awake * 0.74;
      pen_.fillStyle = palette.ink;
      pen_.font = `600 ${(metre * 0.44).toFixed(1)}px "Geist Variable", system-ui, sans-serif`;
      pen_.textAlign = "center";
      pen_.fillText("km/h", 0, 0);
      pen_.restore();
    }
    const end = level * REACH;
    const [way, far] = [level < 0 ? -1 : 1, Math.abs(end)];
    /** The ellipse a circle so wide comes to: its middle, and half of it across and down. */
    const oval = (wide: number) => {
      const near = Math.max(1.2, eye.behind - wide);
      const lift = eye.focal * (eye.z - z);
      const [low, high] = [lift / near, lift / (eye.behind + wide)];
      return { y: eye.horizon + (low + high) / 2, across: (eye.focal * wide) / Math.sqrt(near * (eye.behind + wide)), down: (low - high) / 2 };
    };
    const own = oval(radius);
    /** The angle of a place on the circle, as it is on the ellipse: 0 in front, on to the right. */
    const seen = (degrees: number) => {
      ground(eye, z, Math.sin(degrees * RAD) * radius, eye.behind - Math.cos(degrees * RAD) * radius, here);
      return Math.atan2((here.x - eye.cx) / own.across, (here.y - own.y) / own.down);
    };
    /** Fills what's been traced with something that goes round the ellipse, from its front, the way it burns. */
    const around = (stops: (put: (share: number, colour: string) => void) => void, turn = 0) => {
      pen_.save();
      pen_.translate(eye.cx, own.y);
      pen_.scale(own.across * way, own.down);
      const cone = pen_.createConicGradient(Math.PI / 2 - turn, 0, 0);
      // Conic gradients go the way a clock does, and from the front the right is the other way.
      stops((share, colour) => cone.addColorStop(Math.min(1, Math.max(0, 1 - share)), colour));
      pen_.fillStyle = cone;
      pen_.fill();
      pen_.restore();
    };

    if (far > 0.6) {
      const stop = Math.min(0.97, Math.abs(seen(end)) / (Math.PI * 2));
      if (side === "back" || drawn !== end) {
        // Only the part of its light that's lit, and that begins and ends as softly as it spreads.
        drawn = end;
        pen.globalCompositeOperation = "copy";
        const cone = pen.createConicGradient(Math.PI / 2, half, half);
        const at = (share: number) => (way > 0 ? 1 - share : share);
        // However little there is of it, it begins as softly on the one side of nought as on the other.
        const reach = Math.min(0.84, Math.max(0.04, stop));
        const stops: [number, number][] = [[0, 0.5], [reach * 0.6, 0.95], [reach, 0.85], [reach + 0.035, 0.2], [reach + 0.08, 0], [0.93, 0], [1, 0.5]];
        for (const [share, much] of way > 0 ? [...stops].reverse() : stops) cone.addColorStop(at(share), `rgb(0 0 0 / ${much})`);
        pen.fillStyle = cone;
        pen.fillRect(0, 0, SMALL, SMALL);
        pen.globalCompositeOperation = "source-in";
        pen.drawImage(soft, 0, 0);
      }
      const large = oval(Math.min(radius * SPREAD, eye.behind - 1.3));
      const [edge, sides] = [half / SPREAD, own.across * SPREAD];
      // Nearer to us there's more of everything, so what's past the ring is put down by itself, before it and behind it.
      const rows: [from: number, to: number, top: number, bottom: number][] = side === "back" ? [[0, half - edge, large.y - large.down, own.y - own.down], [half - edge, half, own.y - own.down, own.y]] : [[half, half + edge, own.y, own.y + own.down], [half + edge, SMALL, own.y + own.down, large.y + large.down]];
      pen_.globalAlpha = awake * (palette.night ? 1 : 0.5) * Math.min(1, far / 9);
      for (const [from, to, top, bottom] of rows) pen_.drawImage(lit, 0, from, SMALL, to - from, eye.cx - sides, top, sides * 2, bottom - top);
      pen_.globalAlpha = 1;
      const burns = level > 0;
      within(0, end, (from, to) => {
        band(from, to, inner, outer);
        // Dim where it begins and bright where it ends: the end is what's read.
        around((put) => { put(0, fade(colour, awake * 0.5)); put(stop, fade(colour, awake)); put(1, fade(colour, awake)); });
        // Burnt, it runs outwards in waves. Given back, it comes home in drops.
        const waves = burns ? 9 : 14;
        around((put) => {
          for (let wave = 0; wave < waves; wave++) {
            const [at, next] = [wave / waves, 1 / waves];
            const crest = fade(palette.head, awake * (palette.night ? (burns ? 0.34 : 0.62) : burns ? 0.3 : 0.55));
            put(at, fade(palette.head, 0));
            put(at + next * (burns ? 0.62 : 0.5), crest);
            put(at + next * (burns ? 0.8 : 0.72), fade(palette.head, 0));
          }
          put(1, fade(palette.head, 0));
        }, run * Math.PI * 2);
      });
      pen_.fillStyle = palette.night ? palette.head : colour;
      pen_.globalAlpha = awake;
      within(end - way * 1.3, end, (from, to) => band(from, to, inner - 0.1, outer + 0.1));
    }
    // How far down the foot is: a line past the edge, which is where the power would be if nothing were in the way.
    if (foot !== null) {
      pen_.globalAlpha = awake;
      pen_.fillStyle = palette.ink;
      within(foot * REACH - 0.45, foot * REACH + 0.45, (from, to) => band(from, to, outer + 0.05, outer + 0.42));
    }
    // Nought.
    pen_.globalAlpha = awake;
    if (side === "front") {
      pen_.fillStyle = palette.ink;
      band(-0.5, 0.5, inner - 0.1, outer + 0.34);
    }
    pen_.globalAlpha = 1;
  };
}
export type DrawRing = ReturnType<typeof makeRing>;
