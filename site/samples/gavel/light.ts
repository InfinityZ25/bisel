/*
 * How things are drawn here: as cut paper under a low sun from the upper right.
 * Each has one colour in five steps, from where the light is caught to where it
 * never comes, and the edge between light and shade is as crisp as a blade.
 * Everything is made of the few shapes below, so all of it is lit by the same lamp.
 */

/** What things are made of. The colours are pigments, and the light is added here. */
const stuff = {
  bone: "#ebe3d2", paper: "#f0e5cb", brass: "#c4943c", copper: "#b9663b", walnut: "#74503a", oak: "#b48b5b", iron: "#565a62", steel: "#9ba3a9",
  wine: "#93303c", bottle: "#2f6152", navy: "#31496f", sky: "#7ea6ba", rose: "#d4897f", ochre: "#dba940", ink: "#2d2a31", leaf: "#7b9a5c", sand: "#dcc295",
} as const;
export type Stuff = keyof typeof stuff;
const mix = (one: string, other: string, share: number) => `color-mix(in oklab,${one},${other} ${share}%)`;
/** Light is warm and shade is cool by day. In the evening there's one lamp, and what it doesn't reach is nearly gone. */
const steps = [
  (color: string) => `light-dark(${mix(color, "#fffdf6", 74)},${mix(color, "#ffe9c4", 58)})`,
  (color: string) => `light-dark(${mix(color, "#fff8e8", 36)},${mix(color, "#ffd9a0", 14)})`,
  (color: string) => `light-dark(${color},${mix(color, "#17100f", 30)})`,
  (color: string) => `light-dark(${mix(color, "#2a2233", 34)},${mix(color, "#0f0c11", 64)})`,
  (color: string) => `light-dark(${mix(color, "#1f1a28", 60)},${mix(color, "#0b090d", 82)})`,
];
const names = Object.keys(stuff) as Stuff[];
const every = (paint: (name: Stuff, step: number) => string) => names.flatMap((name) => steps.map((_, step) => `--g-${name}-${step}:${paint(name, step)}`)).join(";");
/** The colours, and the one they all turn into in a shadow. */
export const paints = `.gavel{${every((name, step) => steps[step](stuff[name]))}}.gavel-cast{${every(() => "var(--g-cast)")};--g-flame-0:transparent;--g-flame-1:transparent;--g-beam:transparent;--g-glass-0:var(--g-cast);--g-glass-1:transparent;--g-glass-2:transparent;--g-glass-3:var(--g-cast)}`;

type Step = 0 | 1 | 2 | 3 | 4;
export const paint = (what: Stuff, step: Step = 2) => `var(--g-${what}-${step})`;
/** How round something is, from above: a rim is an ellipse this flat. */
const SAG = 0.15;
/** [how wide from the middle, how far down, 1 for a corner]. */
export type Turn = [r: number, y: number, corner?: 1];
const n = (value: number) => Math.round(value * 10) / 10;

type Curve = { from: [number, number]; to: [number, number, number, number, number, number][] };
/** A smooth line through some places. A corner stays one. */
function smooth(points: Turn[]): Curve {
  const [first, ...rest] = points;
  return {
    from: [first[0], first[1]],
    to: rest.map(([x, y, corner], index) => {
      const from = points[index];
      const [before, after] = [points[index - 1], points[index + 2]];
      const lead = from[2] || !before ? [(x - from[0]) / 3, (y - from[1]) / 3] : [(x - before[0]) / 6, (y - before[1]) / 6];
      const land = corner || !after ? [(x - from[0]) / 3, (y - from[1]) / 3] : [(after[0] - from[0]) / 6, (after[1] - from[1]) / 6];
      return [from[0] + lead[0], from[1] + lead[1], x - land[0], y - land[1], x, y];
    }),
  };
}

export type Pen = ReturnType<typeof pen>;

/** A pen for one drawing. What it names starts with `id`, so that two drawings on a page don't get mixed up. */
export function pen(id: string) {
  let named = 0;
  const flat = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}"${more && ` ${more}`}/>`;
  const line = (d: string, color: string, width: number, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more && ` ${more}`}/>`;
  const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, more = "") => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${more && ` ${more}`}/>`;
  /** Only where the shape is. */
  const inside = (d: string, what: string) => {
    const name = `${id}${named++}`;
    return `<clipPath id="${name}"><path d="${d}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${name})">${what}</g>`;
  };
  /** Everything but the shape, moved a little: what's left of it at one side. */
  const beside = (d: string, x: number, y: number, fill: string) => flat(`M-300-300H700V700H-300Z${d}`, fill, `fill-rule="evenodd" transform="translate(${n(x)} ${n(y)})"`);

  /** Any shape, as something thick: a lit edge on the right, a shade on the left. */
  const form = (d: string, what: Stuff, { rim = 3, shade = 12, base = 2, also = "" }: { rim?: number; shade?: number; base?: Step; /** Drawn on it, under the light. */ also?: string } = {}) =>
    flat(d, paint(what, base), 'fill-rule="evenodd"') + inside(d, also + (shade ? beside(d, shade, -shade * 0.45, paint(what, Math.min(4, base + 1) as Step)) : "") + (rim ? beside(d, -rim, rim * 0.7, paint(what, Math.max(0, base - 2) as Step)) : ""));

  /** Something turned on a lathe, by half its outline from the top down. */
  const turned = (cx: number, points: Turn[], what: Stuff, { open = false, cap = true, gleam = true, base = 2, sag = SAG, over = "" }: { /** You can see into it. */ open?: boolean; /** Off for a band round something: there's no top to be seen. */ cap?: boolean; gleam?: boolean; base?: Step; sag?: number; over?: string } = {}) => {
    const { from, to } = smooth(points);
    const [topR, topY] = from;
    const [endR, endY] = points[points.length - 1];
    const curve = (r: number, f: number) => r * sag * Math.sqrt(Math.max(0, 1 - f * f));
    const x = (r: number, f: number) => n(cx + r * f);
    const band = (a: number, b: number) => {
      const down = to.map(([r1, y1, r2, y2, r3, y3]) => `C${x(r1, b)} ${n(y1)} ${x(r2, b)} ${n(y2)} ${x(r3, b)} ${n(y3)}`).join("");
      const back = [...to].reverse().map(([r1, y1, r2, y2], index, all) => {
        const next = all[index + 1];
        const [r0, y0] = next ? [next[4], next[5]] : from;
        return `C${x(r2, a)} ${n(y2)} ${x(r1, a)} ${n(y1)} ${x(r0, a)} ${n(y0)}`;
      }).join("");
      const arc = (r: number, y: number, f: number, sweep: 0 | 1) => (r > 0.5 ? `L${x(r, sweep ? b : a)} ${n(y + curve(r, sweep ? b : a))}A${n(r)} ${n(r * sag)} 0 0 ${sweep} ${x(r, f)} ${n(y + curve(r, f))}` : "");
      return `M${x(topR, b)} ${n(topY)}${down}${arc(endR, endY, a, 1)}L${x(endR, a)} ${n(endY)}${back}${arc(topR, topY, b, 0)}Z`;
    };
    const step = (by: number) => paint(what, Math.min(4, Math.max(0, base + by)) as Step);
    return (
      flat(band(-1, 1), step(0)) + (over ? inside(band(-1, 1), over) : "") + flat(band(-1, -0.34), step(1), over ? 'opacity=".55"' : "") + flat(band(-1, -0.8), step(2), over ? 'opacity=".4"' : "") + flat(band(0.42, 0.86), step(-1), over ? 'opacity=".5"' : "") + (gleam ? flat(band(0.58, 0.7), step(-2)) : "") +
      (cap && topR > 0.5 ? oval(cx, topY, topR, topR * sag, open ? step(2) : step(-1)) + (open ? inside(`M${n(cx - topR)} ${n(topY)}a${n(topR)} ${n(topR * sag)} 0 0 1 ${n(topR * 2)} 0a${n(topR)} ${n(topR * sag)} 0 0 1 ${n(-topR * 2)} 0Z`, oval(cx - topR * 0.35, topY + topR * sag * 0.3, topR, topR * sag, step(1))) : "") : "")
    );
  };

  const ring = (cx: number, y: number, r: number, height: number, what: Stuff, more: Parameters<typeof turned>[3] = {}) => turned(cx, [[r, y, 1], [r, y + height, 1]], what, more);

  const ball = (cx: number, cy: number, r: number, what: Stuff, { gleam = true, base = 2 }: { gleam?: boolean; base?: Step } = {}) => {
    const d = `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;
    return flat(d, paint(what, base)) + inside(d, beside(d, r * 0.42, -r * 0.3, paint(what, Math.min(4, base + 1) as Step)) + beside(d, -r * 0.08, r * 0.07, paint(what, Math.max(0, base - 1) as Step))) + (gleam ? oval(cx + r * 0.42, cy - r * 0.44, r * 0.2, r * 0.13, paint(what, 0), `transform="rotate(38 ${n(cx + r * 0.42)} ${n(cy - r * 0.44)})"`) : "");
  };

  /** A box, seen a little from above and from the lit side. */
  const box = (x: number, y: number, width: number, height: number, what: Stuff, { depth = 20, base = 2 }: { depth?: number; base?: Step } = {}) => {
    const up = depth * 0.42;
    const step = (by: number) => paint(what, Math.min(4, Math.max(0, base + by)) as Step);
    return flat(`M${x} ${y}h${width}v${height}h${-width}Z`, step(0)) + flat(`M${x} ${y}h${width}v${height}h${-width}Z`, step(1), 'opacity=".35"') + flat(`M${x + width} ${y}l${depth} ${-up}v${height}l${-depth} ${up}Z`, step(-1)) + flat(`M${x} ${y}l${depth} ${-up}h${width}l${-depth} ${up}Z`, step(-2)) + line(`M${x + width} ${y + 1}v${height - 2}`, step(-2), 1.2);
  };

  /** A rod, a wire, a handle: a line with a light side. */
  const rod = (d: string, what: Stuff, width: number, { base = 2 }: { base?: Step } = {}) => {
    const step = (by: number) => paint(what, Math.min(4, Math.max(0, base + by)) as Step);
    return line(d, step(1), width) + line(d, step(0), width * 0.66, `transform="translate(${n(width * 0.15)} ${n(-width * 0.1)})"`) + line(d, step(-2), Math.max(0.8, width * 0.16), `transform="translate(${n(width * 0.25)} ${n(-width * 0.2)})"`);
  };

  /** Clear glass: a dark edge where it's thick, and the light caught on the other side. */
  const glass = (d: string, thick = 5) => flat(d, "var(--g-glass-2)") + inside(d, beside(d, thick, -thick * 0.3, "var(--g-glass-3)") + beside(d, -thick * 0.7, thick * 0.3, "var(--g-glass-0)"));

  const words = (x: number, y: number, text: string, size: number, fill: string, more = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-weight="600"${more && ` ${more}`}>${text}</text>`;
  const move = (what: string, how: string) => `<g transform="${how}">${what}</g>`;
  /** Only seen under the loupe. */
  const close = (what: string) => `<g class="gavel-close">${what}</g>`;

  return { flat, line, oval, inside, form, turned, ring, ball, box, rod, glass, words, move, close, tone: paint };
}

/** A thing: how it's drawn, standing on the table at 318 in a square of 400, and where its three marks are. */
export type Thing = { draw: (pen: Pen) => string; marks: [x: number, y: number][] };
