/*
 * A bar or a ring filled by several parts, one after another, with a sliver of
 * the rail between them. Each keeps its whole outline at any size: the smallest
 * is a dot, and one that's leaving shrinks to nothing.
 */

/** Where each part starts and ends along `length`, given its share of it. */
export function pack(shares: readonly number[], length: number, { gap = 2, least = 8, closed = false } = {}): { from: number; to: number }[] {
  const wide = shares.map((share) => Math.max(0, share) * length);
  const seen = wide.filter((each) => each > 0.05).length;
  const room = length - (closed ? (seen > 1 ? seen : 0) : Math.max(0, seen - 1)) * gap;
  // Up to a pixel long, it's still on its way to being a dot.
  const smallest = (each: number) => Math.min(1, each) * (seen > 1 ? Math.min(least, 6) : least);
  const sizes = wide.map((each) => (each > 0.05 ? Math.max(smallest(each), each - (seen > 1 ? gap : 0)) : 0));
  // What the smallest took to be seen comes out of the largest.
  const over = sizes.reduce((sum, each) => sum + each, 0) - room;
  if (over > 0) sizes[sizes.indexOf(Math.max(...sizes))] -= over;
  let at = 0;
  return sizes.map((size) => {
    const from = at;
    at += size + (size ? gap : 0);
    return { from, to: from + size };
  });
}

const point = (radius: number, angle: number) => `${(radius * Math.sin(angle)).toFixed(3)} ${(-radius * Math.cos(angle)).toFixed(3)}`;

/**
 * A stretch of ring around 0,0, clockwise from the top, with its corners
 * rounded by `start` at one end and `end` at the other. Lengths are along the
 * middle of it.
 */
export function arcPath(from: number, to: number, middle: number, thick: number, start: number, end: number): string {
  const [inner, outer] = [middle - thick / 2, middle + thick / 2];
  const around = 2 * Math.PI * middle;
  if (to - from >= around - 0.01) {
    const circle = (radius: number, way: 0 | 1) => `M0 ${-radius}A${radius} ${radius} 0 1 ${way} 0 ${radius}A${radius} ${radius} 0 1 ${way} 0 ${-radius}Z`;
    return circle(outer, 1) + circle(inner, 0);
  }
  if (to <= from) return "";
  const [a, b] = [from / middle, to / middle];
  // Two corners can't be longer than what they're the corners of.
  const most = Math.min(thick / 2, (middle * Math.sin(Math.min(Math.PI / 2, (b - a) / 2))));
  const [p, q] = [Math.min(start, most), Math.min(end, most)];
  const turn = (radius: number, corner: number) => Math.asin(Math.min(1, corner / radius));
  const reach = (radius: number, corner: number) => Math.sqrt(Math.max(0, radius ** 2 - corner ** 2));
  const long = (left: number) => (left > Math.PI ? 1 : 0);
  const [po, qo, pi, qi] = [turn(outer - p, p), turn(outer - q, q), turn(inner + p, p), turn(inner + q, q)];
  return [
    `M${point(reach(outer - p, p), a)}`,
    `A${p} ${p} 0 0 1 ${point(outer, a + po)}`,
    `A${outer} ${outer} 0 ${long(b - a - po - qo)} 1 ${point(outer, Math.max(a + po, b - qo))}`,
    `A${q} ${q} 0 0 1 ${point(reach(outer - q, q), b)}`,
    `L${point(reach(inner + q, q), b)}`,
    `A${q} ${q} 0 0 1 ${point(inner, b - qi)}`,
    `A${inner} ${inner} 0 ${long(b - a - pi - qi)} 0 ${point(inner, Math.min(b - qi, a + pi))}`,
    `A${p} ${p} 0 0 1 ${point(reach(inner + p, p), a)}`,
    "Z",
  ].join("");
}
