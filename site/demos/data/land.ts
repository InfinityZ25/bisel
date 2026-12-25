import { seeded } from "./random.js";

/*
 * Land that isn't anywhere. Give it a middle for each parish and a few out at
 * sea, and it's divided between them; the borders then wander a little and the
 * coast a lot, the same way from both sides, so that everything still fits.
 */

type Spot = readonly [x: number, y: number];

/** What's nearer to one of them than to any other, corner by corner, with who's on the other side of each edge. */
function cellOf(at: number, all: readonly Spot[], far: number) {
  type Corner = { x: number; y: number; beyond: number };
  const [cx, cy] = all[at];
  let cell: Corner[] = [[-far, -far], [far, -far], [far, far], [-far, far]].map(([x, y]) => ({ x, y, beyond: -1 }));
  all.forEach(([ox, oy], other) => {
    if (other === at) return;
    const [nx, ny] = [ox - cx, oy - cy];
    const middle = (ox * ox + oy * oy - cx * cx - cy * cy) / 2;
    const over = ({ x, y }: Corner) => x * nx + y * ny - middle;
    const next: Corner[] = [];
    cell.forEach((corner, index) => {
      const after = cell[(index + 1) % cell.length];
      const [here, there] = [over(corner), over(after)];
      const cross = () => {
        const share = here / (here - there);
        return { x: corner.x + (after.x - corner.x) * share, y: corner.y + (after.y - corner.y) * share };
      };
      if (here <= 0) next.push(corner);
      if (here <= 0 && there > 0) next.push({ ...cross(), beyond: other });
      if (here > 0 && there <= 0) next.push({ ...cross(), beyond: corner.beyond });
    });
    cell = next;
  });
  return cell;
}

/** From one corner to the next, wandering: the same way whichever of its two sides asks. */
function wandering(from: Spot, to: Spot, wild: number, seed: number): Spot[] {
  const turned = from[0] > to[0] || (from[0] === to[0] && from[1] > to[1]);
  const [a, b] = turned ? [to, from] : [from, to];
  const random = seeded(Math.round(a[0] * 7919 + a[1] * 104729 + b[0] * 1299709 + b[1] * 15485863 + seed * 97) >>> 0);
  for (let warm = 0; warm < 4; warm += 1) random();
  const between = (one: Spot, other: Spot, deep: number): Spot[] => {
    const [dx, dy] = [other[0] - one[0], other[1] - one[1]];
    if (!deep || Math.hypot(dx, dy) < 5) return [];
    const off = (random() - 0.5) * wild;
    const middle: Spot = [(one[0] + other[0]) / 2 - dy * off, (one[1] + other[1]) / 2 + dx * off];
    return [...between(one, middle, deep - 1), middle, ...between(middle, other, deep - 1)];
  };
  const way = between(a, b, 5);
  return turned ? way.reverse() : way;
}

/** An outline for each parish: x, y, x, y. */
export function parishes(land: readonly Spot[], sea: readonly Spot[], seed = 1): number[][] {
  const all = [...land, ...sea];
  const far = 4 * Math.max(...all.flat().map(Math.abs));
  // Worked out from two sides, a corner comes out a hair apart. Rounded it's one.
  const neat = ({ x, y }: { x: number; y: number }): Spot => [Math.round(x * 4) / 4, Math.round(y * 4) / 4];
  return land.map((_, index) => {
    const cell = cellOf(index, all, far);
    return cell.flatMap((corner, at) => {
      const [from, to] = [neat(corner), neat(cell[(at + 1) % cell.length])];
      if (from[0] === to[0] && from[1] === to[1]) return [];
      const shore = corner.beyond >= land.length || corner.beyond < 0;
      return [from, ...wandering(from, to, shore ? 0.62 : 0.3, seed)].flat().map((value) => Math.round(value * 100) / 100);
    });
  });
}
