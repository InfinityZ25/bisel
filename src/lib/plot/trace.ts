import type { Columns } from "./columns.js";
import type { Scale } from "./scale.js";

/*
 * Lines of a million points, sixty times a second. What's drawn of one is a
 * path through the lowest and highest of each pixel's worth of points, in the
 * line's own measure. While the chart moves, the browser moves and stretches
 * that path, which costs the page nothing; it's only made anew when it has got
 * too coarse, too fine or too short. The points are always taken together at
 * the same places, so a line keeps its shape while it's dragged along.
 */

/** Milliseconds there are left in this frame for making paths anew. Shared by all the lines of a chart, so forty of them never do it at once. */
export type Hurry = { left: number };

export type TraceOptions = {
  /** How many pixels go together. Under 1 for a few lines on a sharp screen, over 1 for many. */
  fine?: number;
  /** Two points further apart than this, in milliseconds, aren't joined. */
  gap?: number;
  /** What the values are divided by, for a line drawn as change: twice the base is at 2. */
  base?: number;
  hurry?: Hurry;
};

export type Traced = {
  /** The line, in the pixels of the scales it was asked for with. Stroke it. */
  line: Path2D;
  /** What's between the line and zero, or the bottom where there's no zero. Fill it. Only when it's asked for. */
  area: Path2D | null;
  /** Whether it's still a little coarse, for want of time. Draw it again on the next frame. */
  rough: boolean;
};

export type Trace = (x: Scale, y: Scale, options?: TraceOptions & { area?: boolean }) => Traced | null;

type Cut = {
  /** The points it goes through, `to` not included, so many to a place. */
  from: number;
  to: number;
  size: number;
  /** Its own measure: a moment and a value at 0, and pixels for each millisecond and each one of the value. */
  t0: number;
  v0: number;
  kx: number;
  ky: number;
  /** What it was made for. Its own may be less, where there's a peak a thousand times as high as the rest. */
  asked: number;
  line: Path2D;
  area: Path2D | null;
  zero: number | null;
  gap: number;
  /** Where it ends, for what's been added since to go on from. */
  last: { x: number; y: number } | null;
};

const FAR = 1e5;
/** As many places as a whole line is drawn through when there's no time for more. */
const OVERVIEW = 700;

/** Where the values of a scale end up, as one number to multiply by and one to add. Of a log scale, for their powers of ten. */
export function measure(scale: Scale, base = 1): { by: number; plus: number } {
  const { from, to, start, end } = scale;
  if (scale.log) {
    const by = (end - start) / (Math.log10(to) - Math.log10(from) || 1);
    return { by, plus: start - by * (Math.log10(from) + Math.log10(base)) };
  }
  const by = (end - start) / (to - from || 1);
  return { by: by / base, plus: start - by * from };
}

/**
 * One line of some columns, to be drawn again and again as the view moves:
 * `const trace = createTrace(columns, 0)` once, then each frame
 * `context.stroke(trace(x, y)!.line)`. null when none of it is in view.
 */
export function createTrace(columns: Columns, series: number): Trace {
  let sharp: Cut | null = null;
  let whole: Cut | null = null;

  const make = (from: number, to: number, size: number, x: Scale, y: Scale, base: number, gap: number, area: boolean): Cut => {
    const pyramid = columns.pyramid(series);
    const kept = pyramid.level(size);
    const level = kept && kept.size <= size ? kept : null;
    const many = level ? size / level.size : 0;
    const log = y.log;
    const asked = Math.abs(measure(y, base).by) || 1;
    const kx = Math.abs((x.end - x.start) / (x.to - x.from));
    const t0 = columns.time(from);
    const seen = pyramid.read(from, to);
    // A log scale begins above nothing. What isn't there is a gap.
    const v0 = !seen.count ? 0 : log ? Math.log10(seen.high > 0 ? seen.high : 1) : seen.high;
    // Of one measure for as long as the path lives: sharp enough when it's stretched, and never so large that the drawing loses count.
    const ky = Math.min(asked, 4e4 / ((log ? 12 : seen.high - seen.low) || 1));
    const zero = log || (seen.count && Math.abs(seen.high) * ky > FAR) ? null : 0;
    const line = new Path2D();
    const wash = area ? new Path2D() : null;
    const floor = zero === null ? -FAR : (0 - v0) * ky;
    const height = (value: number) => ((log ? Math.log10(value) : value) - v0) * ky;
    let open = false;
    /** Where this run began, and whether it has gone anywhere since. */
    let began = 0;
    let went = false;
    let px = 0;
    let py = 0;
    let before = Number.NaN;
    const close = () => {
      if (!open) return;
      // A point alone between two gaps is a dot, as wide as the line.
      if (!went) line.lineTo(px + 0.02, py);
      wash?.lineTo(px, floor);
      wash?.lineTo(began, floor);
      wash?.closePath();
      open = false;
    };
    const go = (at: number, value: number) => {
      if (log && !(value > 0)) return;
      const y = height(value);
      const x = (at - t0) * kx;
      if (open) {
        line.lineTo(x, y);
        wash?.lineTo(x, y);
        went = true;
      } else {
        line.moveTo(x, y);
        wash?.moveTo(x, floor);
        wash?.lineTo(x, y);
        began = x;
        open = true;
        went = false;
      }
      px = x;
      py = y;
    };
    for (let index = from; index < to; index += size) {
      const end = Math.min(index + size, to);
      let low = Number.NaN;
      let high = Number.NaN;
      let lowAt = index;
      let highAt = index;
      if (level) {
        const { lows, highs, counts } = level;
        for (let place = index / level.size, until = place + many; place < until && place < counts.length; place += 1) {
          if (!counts[place]) continue;
          if (!(lows[place] >= low)) low = lows[place];
          if (!(highs[place] <= high)) high = highs[place];
        }
        lowAt = highAt = Math.min(index + (size >> 1), to - 1);
      } else {
        for (let each = index; each < end; each += 1) {
          const value = pyramid.value(each);
          if (value !== value) continue;
          if (!(value >= low)) [low, lowAt] = [value, each];
          if (!(value <= high)) [high, highAt] = [value, each];
        }
      }
      if (low !== low) {
        close();
        continue;
      }
      const start = columns.time(level ? index : Math.min(lowAt, highAt));
      if (start - before > gap) close();
      before = columns.time(level ? end - 1 : Math.max(lowAt, highAt));
      // Of points known only by their lowest and highest, the one nearer to where the line is comes first.
      const rising = level ? !open || Math.abs(height(low) - py) <= Math.abs(height(high) - py) : lowAt <= highAt;
      if (rising) go(columns.time(lowAt), low);
      if (high !== low || !rising) go(columns.time(highAt), high);
      if (!rising && low !== high) go(columns.time(lowAt), low);
    }
    const last = open ? { x: px, y: py } : null;
    close();
    return { from, to, size, t0, v0, kx, ky, asked, line, area: wash, zero, gap, last };
  };

  return (x, y, { fine = 0.8, gap = Number.POSITIVE_INFINITY, base = 1, hurry, area = false } = {}) => {
    const { length } = columns;
    if (!length) return null;
    const first = Math.max(0, columns.before(x.from));
    const last = Math.min(length - 1, columns.before(x.to) + 1);
    if (last < 0 || x.from > columns.range[1] || x.to < columns.range[0]) return null;
    const across = Math.abs(x(columns.time(last)) - x(columns.time(first))) || 1;
    const dense = ((last - first) / across) * fine;
    const size = dense <= 1 ? 1 : 2 ** Math.floor(Math.log2(dense));
    // Whole places only: what's left over at the end is drawn on its own each time, so a line can grow without being made anew.
    const upTo = Math.floor(length / size) * size;
    const need = { from: Math.floor(first / size) * size, to: Math.min(upTo, last + 1) };
    const covers = (cut: Cut | null): cut is Cut => cut !== null && cut.from <= need.from && (cut.to >= need.to || length - cut.to < cut.size + 256) && cut.gap === gap && (!area || cut.area !== null);
    const stretch = sharp ? sharp.size / size : 0;
    const drift = sharp ? Math.abs(measure(y, base).by) / sharp.asked : 1;
    if (!covers(sharp) || stretch !== 1 || drift > 64 || drift < 1 / 64) {
      const started = hurry ? performance.now() : 0;
      if (!hurry || hurry.left > 0 || (!covers(sharp) && !covers(whole) && whole === null)) {
        const margin = Math.ceil((last - first) / 2 / size) * size;
        sharp = make(Math.max(0, need.from - margin), Math.min(upTo, Math.ceil((need.to + margin) / size) * size), size, x, y, base, gap, area);
        if (hurry) hurry.left -= performance.now() - started;
      } else if (!covers(sharp)) {
        const every = Math.max(1, 2 ** Math.ceil(Math.log2(length / OVERVIEW)));
        if (!covers(whole)) whole = make(0, Math.floor(length / every) * every, every, x, y, base, gap, area);
      }
    }
    const cut = covers(sharp) ? sharp : whole ?? sharp!;
    const { by, plus } = measure(y, base);
    const per = (x.end - x.start) / (x.to - x.from);
    const across0 = x.start + (cut.t0 - x.from) * per;
    const matrix = { a: per / cut.kx, b: 0, c: 0, d: by / cut.ky, e: across0, f: by * cut.v0 + plus };
    const line = new Path2D();
    line.addPath(cut.line, matrix);
    let filled: Path2D | null = null;
    if (area && cut.area) {
      filled = new Path2D();
      filled.addPath(cut.area, matrix);
    }
    if (cut.to < length && last >= cut.to) {
      const height = (value: number) => (y.log ? Math.log10(value) : value) * by + plus;
      const floor = cut.zero === null ? height(y.log ? y.from * base * 1e-9 : -FAR) : plus;
      let from = cut.last && { x: across0 + cut.last.x * matrix.a, y: matrix.f + cut.last.y * matrix.d };
      let before = cut.to ? columns.time(cut.to - 1) : 0;
      if (from) line.moveTo(from.x, from.y);
      const join = (at: number, value: number) => {
        const to = { x: x.start + (at - x.from) * per, y: height(value) };
        if (from) line.lineTo(to.x, to.y);
        else {
          line.moveTo(to.x, to.y);
          line.lineTo(to.x + 0.02, to.y);
        }
        if (from && filled) {
          filled.moveTo(from.x, floor);
          filled.lineTo(from.x, from.y);
          filled.lineTo(to.x, to.y);
          filled.lineTo(to.x, floor);
          filled.closePath();
        }
        from = to;
      };
      // By a quarter of a place at a time: of a thousand points in one pixel only the ends are drawn here as well.
      const by4 = Math.max(1, cut.size >> 2);
      const pyramid = columns.pyramid(series);
      for (let index = cut.to; index < Math.min(length, last + by4); index += by4) {
        const { low, high, count } = pyramid.read(index, index + by4);
        const at = columns.time(index);
        const none = !count || (y.log && !(low > 0));
        if (none || at - before > gap) from = null;
        before = columns.time(Math.min(length, index + by4) - 1);
        if (none) continue;
        join(at, low);
        if (high !== low) join(at, high);
      }
    }
    return { line, area: filled, rough: cut !== sharp || cut.size !== size };
  };
}
