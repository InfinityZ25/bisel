/*
 * Runs before anything on the page, and remembers what's drawn on each canvas:
 * the path and the paint and not the pixels. So a chart that's painted can be
 * told as a drawing, and whoever redraws it has its lines.
 *
 * Paths are kept in the canvas's own pixels, with whatever turned or stretched
 * them already done. What came as pixels in the first place can't be told, and is counted.
 */
(() => {
  type Matrix = { a: number; b: number; c: number; d: number; e: number; f: number };
  type Piece = [letter: "M" | "L" | "Q" | "C" | "Z", ...points: number[]] | ["D", path: string, at: Matrix];
  type Shade = { kind: "linear" | "radial" | "conic"; at: number[]; stops: [number, string][] };
  type Paint = { colour: string } | { shade: Shade; at: Matrix } | { pattern: true };
  type Clip = { path: Piece[]; under: Clip | null };
  type Mark =
    | { do: "fill" | "stroke"; path: Piece[]; paint: Paint; alpha: number; clip: Clip | null; rule?: string; width?: number; cap?: string; join?: string; dash?: number[]; shift?: number; blend: string }
    | { do: "text"; text: string; x: number; y: number; at: Matrix; size: number; font: string; weight: string; anchor: string; spacing: number; paint: Paint; alpha: number; clip: Clip | null; blend: string }
    | { do: "copy"; of: Log; wide: number; tall: number; at: Matrix; alpha: number; clip: Clip | null; blend: string };
  type Log = { marks: Mark[]; path: Piece[]; clip: Clip | null; kept: (Clip | null)[]; leftOut: number; size: string };
  type Pen = CanvasRenderingContext2D;

  const MOST = 9000;
  const logs = new WeakMap<object, Log>();
  const paths = new WeakMap<Path2D, Piece[]>();
  const shades = new WeakMap<CanvasGradient, Shade>();
  const none = () => ({ marks: [], path: [], clip: null, kept: [], leftOut: 0 });
  function logOf(pen: Pen): Log {
    const size = `${pen.canvas.width} ${pen.canvas.height}`;
    let log = logs.get(pen.canvas);
    if (!log) logs.set(pen.canvas, (log = { ...none(), size }));
    // Given a size, it starts anew.
    if (log.size !== size) Object.assign(log, none(), { size });
    return log;
  }

  const moved = (points: number[], { a, b, c, d, e, f }: Matrix) => points.map((_, at) => (at % 2 ? b * points[at - 1] + d * points[at] + f : a * points[at] + c * points[at + 1] + e));
  const all = (path: Piece[], by: Matrix): Piece[] => path.map((piece) => {
    if (piece[0] === "D") return ["D", piece[1], new DOMMatrix([by.a, by.b, by.c, by.d, by.e, by.f]).multiply(new DOMMatrix([piece[2].a, piece[2].b, piece[2].c, piece[2].d, piece[2].e, piece[2].f]))];
    const [letter, ...points] = piece as ["M", ...number[]];
    return [letter, ...moved(points, by)];
  });
  const STILL: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

  /** A piece of a circle as the curves a drawing program knows. */
  function round(x: number, y: number, wide: number, tall: number, turn: number, from: number, to: number, back: boolean, begins: boolean): Piece[] {
    let sweep = to - from;
    const whole = Math.PI * 2;
    if (!back) sweep = sweep >= whole ? whole : ((sweep % whole) + whole) % whole || (to !== from && Math.abs(sweep) > 1e-9 ? whole : 0);
    else sweep = -sweep >= whole ? -whole : -((((-sweep % whole) + whole) % whole) || (to !== from && Math.abs(sweep) > 1e-9 ? whole : 0));
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const point = (angle: number, across = Math.cos(angle), down = Math.sin(angle)) => [x + wide * across * cos - tall * down * sin, y + wide * across * sin + tall * down * cos];
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-6));
    const step = sweep / steps;
    const reach = (4 / 3) * Math.tan(step / 4);
    const found: Piece[] = [[begins ? "M" : "L", ...point(from)]];
    if (sweep) for (let each = 0; each < steps; each += 1) {
      const [one, two] = [from + each * step, from + (each + 1) * step];
      found.push(["C", ...point(one, Math.cos(one) - reach * Math.sin(one), Math.sin(one) + reach * Math.cos(one)), ...point(two, Math.cos(two) + reach * Math.sin(two), Math.sin(two) - reach * Math.cos(two)), ...point(two)]);
    }
    return found;
  }

  /* ---- Paths, on a canvas and on their own ---- */

  const makers: Record<string, (path: Piece[], given: number[]) => Piece[]> = {
    moveTo: (_, [x, y]) => [["M", x, y]],
    lineTo: (path, [x, y]) => [[path.length ? "L" : "M", x, y]],
    bezierCurveTo: (_, given) => [["C", ...given]],
    quadraticCurveTo: (_, given) => [["Q", ...given]],
    closePath: () => [["Z"]],
    rect: (_, [x, y, wide, tall]) => [["M", x, y], ["L", x + wide, y], ["L", x + wide, y + tall], ["L", x, y + tall], ["Z"]],
    arc: (path, [x, y, size, from, to, back]) => round(x, y, size, size, 0, from, to, Boolean(back), !path.length),
    ellipse: (path, [x, y, wide, tall, turn, from, to, back]) => round(x, y, wide, tall, turn, from, to, Boolean(back), !path.length),
    roundRect: (_, [x, y, wide, tall, ...rest]) => {
      const given = rest[0] as unknown;
      const each = (Array.isArray(given) ? given : [given ?? 0]) as (number | DOMPointInit)[];
      const corner = (at: number) => { const one = each[at] ?? each[at - 2] ?? each[0]; return Math.min(typeof one === "number" ? one : (one.x ?? 0), Math.abs(wide) / 2, Math.abs(tall) / 2); };
      const [a, b, c, d] = [corner(0), corner(1), corner(2), corner(3)];
      const quarter = Math.PI / 2;
      return [["M", x + a, y], ...round(x + wide - b, y + b, b, b, 0, -quarter, 0, false, false), ...round(x + wide - c, y + tall - c, c, c, 0, 0, quarter, false, false), ...round(x + d, y + tall - d, d, d, 0, quarter, 2 * quarter, false, false), ...round(x + a, y + a, a, a, 0, 2 * quarter, 3 * quarter, false, false), ["Z"]];
    },
  };
  type Method = (this: unknown, ...given: never[]) => unknown;
  /** Puts something of ours before a method of the browser's. */
  const before = (on: object, name: string, what: (self: never, given: never) => void) => {
    const own = (on as Record<string, Method>)[name];
    if (typeof own !== "function") return;
    (on as Record<string, Method>)[name] = function (...given) {
      try {
        what(this as never, given as never);
      } catch {
        // What can't be told is left out. The page has to go on as if nobody were listening.
      }
      return own.apply(this, given);
    };
  };

  const Path = window.Path2D;
  window.Path2D = class extends Path {
    constructor(from?: string | Path2D) {
      super(from as string);
      paths.set(this, typeof from === "string" ? [["D", from, STILL]] : from ? [...(paths.get(from) ?? [])] : []);
    }
  };
  for (const [name, make] of Object.entries(makers)) before(Path.prototype, name, (self: Path2D, given: number[]) => { const path = paths.get(self); path?.push(...make(path, given)); });
  before(Path.prototype, "addPath", (self: Path2D, [other, by]: [Path2D, DOMMatrix?]) => void paths.get(self)?.push(...all(paths.get(other) ?? [], by ?? STILL)));

  /* ---- What's done with them ---- */

  const paintOf = (style: string | CanvasGradient | CanvasPattern, at: Matrix): Paint => (typeof style === "string" ? { colour: style } : shades.has(style as CanvasGradient) ? { shade: shades.get(style as CanvasGradient)!, at } : { pattern: true });
  const note = (log: Log, mark: Mark) => {
    if (log.marks.length < MOST) log.marks.push(mark);
    else log.leftOut += 1;
  };
  const common = (pen: Pen, log: Log) => ({ alpha: pen.globalAlpha, clip: log.clip, blend: pen.globalCompositeOperation });
  const scaleOf = ({ a, b, c, d }: Matrix) => Math.sqrt(Math.abs(a * d - b * c));
  const strokeOf = (pen: Pen, at: Matrix) => {
    const size = scaleOf(at);
    return { width: pen.lineWidth * size, cap: pen.lineCap, join: pen.lineJoin, dash: pen.getLineDash().map((each) => each * size), shift: pen.lineDashOffset * size };
  };
  const rect = (x: number, y: number, wide: number, tall: number) => makers.rect([], [x, y, wide, tall] as never);
  const pieces = (log: Log, given: unknown, at: Matrix) => (given instanceof Path ? all(paths.get(given) ?? [], at) : [...log.path]);
  const shadowed = (pen: Pen) => pen.shadowBlur > 0 || pen.filter !== "none";

  for (const pens of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D] as unknown as (typeof CanvasRenderingContext2D)[]) {
    if (!pens) continue;
    const on = pens.prototype;
    for (const [name, make] of Object.entries(makers)) before(on, name, (pen: Pen, given: number[]) => { const log = logOf(pen); log.path.push(...all(make(log.path, given), pen.getTransform())); });
    before(on, "beginPath", (pen: Pen) => void (logOf(pen).path = []));
    before(on, "arcTo", (pen: Pen, [x, y]: number[]) => { const log = logOf(pen); log.path.push(["L", ...moved([x, y], pen.getTransform())]); });
    before(on, "save", (pen: Pen) => { const log = logOf(pen); log.kept.push(log.clip); });
    before(on, "restore", (pen: Pen) => { const log = logOf(pen); if (log.kept.length) log.clip = log.kept.pop()!; });
    before(on, "reset", (pen: Pen) => void Object.assign(logOf(pen), none()));
    before(on, "clip", (pen: Pen, [given]: unknown[]) => { const log = logOf(pen); log.clip = { path: pieces(log, given, pen.getTransform()), under: log.clip }; });
    before(on, "fill", (pen: Pen, [one, two]: unknown[]) => {
      const [log, at] = [logOf(pen), pen.getTransform()];
      if (shadowed(pen)) log.leftOut += 1;
      const rule = typeof one === "string" ? one : (two as string | undefined);
      note(log, { do: "fill", path: pieces(log, one, at), paint: paintOf(pen.fillStyle, at), ...(rule && { rule }), ...common(pen, log) });
    });
    before(on, "stroke", (pen: Pen, [given]: unknown[]) => { const [log, at] = [logOf(pen), pen.getTransform()]; note(log, { do: "stroke", path: pieces(log, given, at), paint: paintOf(pen.strokeStyle, at), ...strokeOf(pen, at), ...common(pen, log) }); });
    before(on, "fillRect", (pen: Pen, [x, y, wide, tall]: number[]) => { const [log, at] = [logOf(pen), pen.getTransform()]; note(log, { do: "fill", path: all(rect(x, y, wide, tall), at), paint: paintOf(pen.fillStyle, at), ...common(pen, log) }); });
    before(on, "strokeRect", (pen: Pen, [x, y, wide, tall]: number[]) => { const [log, at] = [logOf(pen), pen.getTransform()]; note(log, { do: "stroke", path: all(rect(x, y, wide, tall), at), paint: paintOf(pen.strokeStyle, at), ...strokeOf(pen, at), ...common(pen, log) }); });
    before(on, "clearRect", (pen: Pen, [x, y, wide, tall]: number[]) => {
      const log = logOf(pen);
      const corners = moved([x, y, x + wide, y + tall], pen.getTransform());
      const [left, top, right, bottom] = [Math.min(corners[0], corners[2]), Math.min(corners[1], corners[3]), Math.max(corners[0], corners[2]), Math.max(corners[1], corners[3])];
      if (left <= 1 && top <= 1 && right >= pen.canvas.width - 1 && bottom >= pen.canvas.height - 1) return void ((log.marks = []), (log.leftOut = 0));
      // Only what's wholly in there is gone.
      log.marks = log.marks.filter((mark) => {
        if (mark.do === "copy") return true;
        const points = mark.do === "text" ? [mark.x, mark.y] : mark.path.flatMap((piece) => (piece[0] === "D" ? [-1e9, -1e9] : (piece.slice(1) as number[])));
        return !points.length || points.some((point, at) => (at % 2 ? point < top - 1 || point > bottom + 1 : point < left - 1 || point > right + 1));
      });
    });
    const text = (pen: Pen, [said, x, y]: [string, number, number], paint: string | CanvasGradient | CanvasPattern) => {
      const [log, at] = [logOf(pen), pen.getTransform()];
      const [, weight = "400", size = "10", font = "sans-serif"] = /^(?:.*?\b(\d{3}|bold)\s+)?.*?([\d.]+)px(?:\/\S+)?\s+(.+)$/.exec(pen.font) ?? [];
      const measured = pen.measureText(said) as TextMetrics & { alphabeticBaseline?: number };
      const down = y - (measured.alphabeticBaseline ?? 0);
      const [tx, ty] = moved([x, down], at);
      note(log, { do: "text", text: String(said), x: tx, y: ty, at, size: Number(size), font: font.split(",")[0].replace(/["']/g, "").trim(), weight: weight === "bold" ? "700" : weight, anchor: { center: "middle", right: "end", end: "end" }[pen.textAlign as string] ?? "start", spacing: parseFloat((pen as unknown as { letterSpacing: string }).letterSpacing) || 0, paint: paintOf(paint, at), ...common(pen, log) });
    };
    before(on, "fillText", (pen: Pen, given: [string, number, number]) => text(pen, given, pen.fillStyle));
    before(on, "drawImage", (pen: Pen, given: [CanvasImageSource, ...number[]]) => {
      const log = logOf(pen);
      const from = given[0] as HTMLCanvasElement;
      const other = logs.get(from);
      if (!other?.marks.length || other.leftOut || given.length > 5) return void (log.leftOut += 1);
      const [x, y, wide = from.width, tall = from.height] = given.slice(1) as number[];
      note(log, { do: "copy", of: { ...other, marks: [...other.marks] }, wide: from.width, tall: from.height, at: new DOMMatrix().multiply(pen.getTransform()).translate(x, y).scale(wide / from.width, tall / from.height), ...common(pen, log) });
    });
    before(on, "putImageData", (pen: Pen) => void (logOf(pen).leftOut += 1));
    for (const kind of ["linear", "radial", "conic"] as const) {
      const name = `create${kind[0].toUpperCase()}${kind.slice(1)}Gradient`;
      const own = (on as unknown as Record<string, Method>)[name];
      if (own) (on as unknown as Record<string, Method>)[name] = function (...given) {
        const made = own.apply(this, given) as CanvasGradient;
        shades.set(made, { kind, at: given, stops: [] });
        return made;
      };
    }
  }
  before(CanvasGradient.prototype, "addColorStop", (shade: CanvasGradient, [at, colour]: [number, string]) => void shades.get(shade)?.stops.push([at, colour]));
  // The same size again also wipes it.
  for (const side of ["width", "height"] as const) {
    const own = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side)!;
    Object.defineProperty(HTMLCanvasElement.prototype, side, { ...own, set(value: number) { own.set!.call(this, value); const log = logs.get(this as HTMLCanvasElement); if (log) Object.assign(log, none(), { size: `${this.width} ${this.height}` }); } });
  }

  /* ---- And told as a drawing ---- */

  type Read = { ink: (text: string) => { hex: string; alpha: number } | null };
  function drawnOn(canvas: HTMLCanvasElement, wide: number, tall: number): { svg: string; leftOut: number } | null {
    const log = logs.get(canvas);
    if (!log || (!log.marks.length && !log.leftOut)) return null;
    const { ink } = (window as unknown as { reading: Read }).reading;
    const by: Matrix = { a: wide / canvas.width, b: 0, c: 0, d: tall / canvas.height, e: 0, f: 0 };
    const figure = (value: number) => String(Math.round(value * 100) / 100 + 0);
    const safe = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const defs: string[] = [];
    const known = new Map<string, string>();
    const define = (make: (id: string) => string) => {
      const key = make("");
      let id = known.get(key);
      if (!id) {
        known.set(key, (id = `c${known.size + 1}`));
        defs.push(make(id));
      }
      return id;
    };
    const matrix = ({ a, b, c, d, e, f }: Matrix) => `matrix(${[a, b, c, d].map((each) => Math.round(each * 1e4) / 1e4).join(" ")} ${figure(e)} ${figure(f)})`;
    let leftOut = log.leftOut;
    const told = (path: Piece[]) => path.map((piece) => (piece[0] === "D" ? "" : piece[0] + piece.slice(1).map((each) => figure(each as number)).join(" "))).join("");
    const colour = (what: "fill" | "stroke", paint: Paint, alpha: number, over: Matrix): string => {
      if ("pattern" in paint) return ` ${what}="none"`;
      if ("colour" in paint) {
        const found = ink(paint.colour);
        const clear = Math.round((found?.alpha ?? 0) * alpha * 1000) / 1000;
        return ` ${what}="${found?.hex ?? "none"}"${clear < 1 ? ` ${what}-opacity="${clear}"` : ""}`;
      }
      const { shade } = paint;
      const at = new DOMMatrix([over.a, over.b, over.c, over.d, over.e, over.f]).multiply(new DOMMatrix([paint.at.a, paint.at.b, paint.at.c, paint.at.d, paint.at.e, paint.at.f]));
      const stops = [...shade.stops].sort(([one], [other]) => one - other).map(([place, text]) => { const found = ink(text); return `<stop offset="${figure(place)}" stop-color="${found?.hex ?? "none"}"${(found?.alpha ?? 1) < 1 ? ` stop-opacity="${Math.round(found!.alpha * 1000) / 1000}"` : ""}/>`; }).join("");
      if (shade.kind === "conic") leftOut += 1;
      const id = define((name) => (shade.kind === "linear" ? `<linearGradient id="${name}" gradientUnits="userSpaceOnUse" x1="${figure(shade.at[0])}" y1="${figure(shade.at[1])}" x2="${figure(shade.at[2])}" y2="${figure(shade.at[3])}" gradientTransform="${matrix(at)}">${stops}</linearGradient>` : `<radialGradient id="${name}" gradientUnits="userSpaceOnUse" cx="${figure(shade.at[3])}" cy="${figure(shade.at[4])}" r="${figure(shade.at[5])}" fx="${figure(shade.at[0])}" fy="${figure(shade.at[1])}" gradientTransform="${matrix(at)}">${stops}</radialGradient>`));
      return ` ${what}="url(#${id})"${alpha < 1 ? ` ${what}-opacity="${Math.round(alpha * 1000) / 1000}"` : ""}`;
    };
    const clipOf = (clip: Clip | null, over: Matrix): string | null => {
      if (!clip) return null;
      const under = clipOf(clip.under, over);
      const d = told(all(clip.path, over));
      return d ? define((name) => `<clipPath id="${name}"${under ? ` clip-path="url(#${under})"` : ""}><path d="${d}"/></clipPath>`) : under;
    };
    const tell = (marks: Mark[], over: Matrix): string[] => {
      let out: string[] = [];
      let [open, blend]: [string | null, string] = [null, ""];
      const more = scaleOf(over);
      for (const mark of marks) {
        const clip = clipOf(mark.clip, over);
        if (mark.blend === "destination-out" && mark.do === "fill") {
          // It takes away from what's there already, so what's there is seen through a mask.
          if (open) out.push("</g>");
          open = null;
          const id = define((name) => `<mask id="${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="${figure(wide)}" height="${figure(tall)}"><rect width="${figure(wide)}" height="${figure(tall)}" fill="#ffffff"/><path d="${told(all(mark.path, over))}"${clip ? ` clip-path="url(#${clip})"` : ""}${colour("fill", mark.paint, mark.alpha, over).replace(/#[\da-f]{6}/, "#000000")}/></mask>`);
          out = [`<g mask="url(#${id})">`, ...out, "</g>"];
          continue;
        }
        if (clip !== open) {
          if (open) out.push("</g>");
          if (clip) out.push(`<g clip-path="url(#${clip})">`);
          open = clip;
        }
        if (/^(source-|destination-|copy|xor)/.test(mark.blend) && mark.blend !== "source-over") leftOut += 1;
        blend = mark.blend === "source-over" ? "" : ` style="mix-blend-mode:${mark.blend}"`;
        if (mark.do === "copy") {
          const at = new DOMMatrix([over.a, over.b, over.c, over.d, over.e, over.f]).multiply(new DOMMatrix([mark.at.a, mark.at.b, mark.at.c, mark.at.d, mark.at.e, mark.at.f]));
          if (mark.alpha < 1 || blend) out.push(`<g opacity="${Math.round(mark.alpha * 1000) / 1000}"${blend}>`);
          out.push(...tell(mark.of.marks, at));
          if (mark.alpha < 1 || blend) out.push("</g>");
          continue;
        }
        if (mark.do === "text") {
          const [x, y] = moved([mark.x, mark.y], over);
          const turn = (Math.atan2(mark.at.b, mark.at.a) * 180) / Math.PI;
          const size = scaleOf(mark.at) * more;
          out.push(`<text x="${figure(x)}" y="${figure(y)}" font-family="${safe(mark.font)}" font-size="${figure(mark.size * size)}" font-weight="${mark.weight}"${mark.anchor === "start" ? "" : ` text-anchor="${mark.anchor}"`}${mark.spacing ? ` letter-spacing="${figure(mark.spacing * size)}"` : ""}${Math.abs(turn) > 0.01 ? ` transform="rotate(${figure(turn)} ${figure(x)} ${figure(y)})"` : ""}${colour("fill", mark.paint, mark.alpha, over)}>${safe(mark.text)}</text>`);
          continue;
        }
        const path = all(mark.path, over);
        const look = mark.do === "fill" ? `${colour("fill", mark.paint, mark.alpha, over)}${mark.rule === "evenodd" ? ' fill-rule="evenodd"' : ""}` : ` fill="none"${colour("stroke", mark.paint, mark.alpha, over)} stroke-width="${figure(mark.width! * more)}"${mark.cap === "butt" ? "" : ` stroke-linecap="${mark.cap}"`}${mark.join === "miter" ? "" : ` stroke-linejoin="${mark.join}"`}${mark.dash!.length ? ` stroke-dasharray="${mark.dash!.map((each) => figure(each * more)).join(" ")}"${mark.shift ? ` stroke-dashoffset="${figure(mark.shift * more)}"` : ""}` : ""}`;
        if (/(fill|stroke)-opacity="0"/.test(look)) continue;
        const d = told(path);
        if (d) out.push(`<path d="${d}"${look}${blend}/>`);
        for (const piece of path) if (piece[0] === "D") out.push(`<path d="${safe(piece[1])}" transform="${matrix(piece[2])}"${look}${blend}/>`);
      }
      if (open) out.push("</g>");
      return out;
    };
    const out = tell(log.marks, by);
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${figure(wide)}" height="${figure(tall)}" viewBox="0 0 ${figure(wide)} ${figure(tall)}">${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${out.join("")}</svg>`, leftOut };
  }
  Object.assign(window, { drawnOn });
})();
