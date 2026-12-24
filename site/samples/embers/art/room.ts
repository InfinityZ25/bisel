/*
 * The room the coal stands in. There's nothing in it but light: lines that go
 * out from the coal over the wall, and lie flat on the table, each cut as wide as
 * what reaches it. Where a creature stands in the way they're hardly cut at all,
 * and that's its shadow.
 */
import { uneven, type Engraving, type Line } from "./engrave.js";

const { cos, hypot, max, PI, round, sin } = Math;

export type RoomLine = Line & { /** How far from the coal it begins. */ far: number; flat: boolean };

/** Lays the lines for a room of this size, with the coal here and the edge of the table there. */
export function layRoom(width: number, height: number, x: number, y: number, edge: number, gap: number): RoomLine[] {
  const lines: RoomLine[] = [];
  let seed = 3;
  const reach = max(hypot(x, y), hypot(width - x, y));
  // The wall: rings of strokes, all of them pointing at the coal.
  for (let ring = 0, near = gap * 5; near < reach; ring++) {
    const long = gap * (6 + ring * 0.6);
    const count = max(8, round((2 * PI * (near + long * 0.35)) / (gap * 1.14)));
    for (let index = 0; index < count; index++) {
      seed++;
      const angle = ((index + (ring % 2) / 2 + (uneven(seed) - 0.5) * 0.7) / count) * 2 * PI;
      const [across, down] = [cos(angle), sin(angle)];
      const [start, end] = [near + (uneven(seed * 1.3) - 0.5) * long * 0.7, near + long * (0.95 + uneven(seed * 1.9) * 0.5)];
      if (y + down * start > edge || x + across * start < -gap || x + across * start > width + gap || y + down * start < -gap) continue;
      const steps = max(4, round((end - start) / (gap * 1.4)));
      const points: number[] = [];
      for (let at = 0; at <= steps; at++) {
        const far = start + ((end - start) * at) / steps;
        if (y + down * far > edge - 1) break;
        points.push(x + across * far, y + down * far, 0, 0, 1);
      }
      if (points.length >= 15) lines.push({ points: new Float32Array(points), takes: 1, gap, seed, ink: 0, far: near, flat: false });
    }
    near += long;
  }
  // The table: strokes that lie flat, further apart the nearer they are to you.
  for (let down = edge + gap * 0.7, row = 0; down < height + gap; row++) {
    const apart = gap * (0.56 + ((down - edge) / (height - edge + 1)) * 0.75);
    let across = -uneven(row * 3.1) * gap * 14;
    while (across < width) {
      seed++;
      const long = gap * (7 + uneven(seed) * 13);
      const steps = 6;
      const points: number[] = [];
      for (let at = 0; at <= steps; at++) points.push(across + (long * at) / steps, down + sin(seed + at * 0.8) * apart * 0.11, 0, 0, 1);
      lines.push({ points: new Float32Array(points), takes: 1, gap: apart, seed, ink: 0, far: hypot(across + long / 2 - x, (down - y) * 2.6), flat: true });
      across += long + gap * (0.6 + uneven(seed * 1.7) * 1.6);
    }
    down += apart;
  }
  return lines;
}

/** Somebody between the coal and the wall: where their sheet starts, and how large it's drawn. */
export type Stander = { left: number; top: number; scale: number; cover: Engraving; /** From 0, gone, to 1. */ there: number; /** How far up the wall their shadow has run. Below 0 it hasn't come up yet. */ rise: number };

/** How much of the light gets past whoever stands there, at a place on the wall. `long` is how much larger than them their shadow is. */
export function pastThem(standers: Stander[], x: number, y: number, long: number) {
  const seen = standers.filter((each) => each.there > 0.01);
  return (px: number, py: number) => {
    let past = 1;
    for (const { left, top, scale, there, rise, cover: { cover, across, down, cell } } of seen) {
      const size = scale * cell;
      const [column, row] = [((x + (px - x) / long - left) / size) | 0, ((y + (py + rise - y) / long - top) / size) | 0];
      if (column >= 0 && row >= 0 && column < across && row < down) past *= 1 - cover[row * across + column] * there;
    }
    return past;
  };
}
