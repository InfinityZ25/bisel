/* Reads and writes PNGs, so nothing has to be installed to compare two of them. */
import { deflateSync, inflateSync } from "node:zlib";

/** Four bytes to a pixel: red, green, blue and how solid. */
export type Picture = { width: number; height: number; data: Uint8Array };

const SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const SUMS = Uint32Array.from({ length: 256 }, (_, at) => { let sum = at; for (let bit = 0; bit < 8; bit += 1) sum = sum & 1 ? 0xedb88320 ^ (sum >>> 1) : sum >>> 1; return sum >>> 0; });
function sum(data: Uint8Array) {
  let found = 0xffffffff;
  for (const each of data) found = SUMS[(found ^ each) & 255] ^ (found >>> 8);
  return (found ^ 0xffffffff) >>> 0;
}

const nearest = (left: number, up: number, corner: number) => {
  const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
  return a <= b && a <= c ? left : b <= c ? up : corner;
};

export function decode(file: Uint8Array): Picture {
  const bytes = Buffer.from(file);
  if (!bytes.subarray(0, 8).equals(SIGN)) throw new Error("That isn't a PNG.");
  let [width, height, depth, kind, laced] = [0, 0, 8, 6, 0];
  let [palette, clear]: (Buffer | undefined)[] = [];
  const packed: Buffer[] = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    const name = bytes.toString("latin1", at + 4, at + 8);
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (name === "IHDR") [width, height, depth, kind, laced] = [data.readUInt32BE(0), data.readUInt32BE(4), data[8], data[9], data[12]];
    else if (name === "PLTE") palette = data;
    else if (name === "tRNS") clear = data;
    else if (name === "IDAT") packed.push(data);
    else if (name === "IEND") break;
    at += 12 + length;
  }
  if (laced) throw new Error("Interlaced PNGs can't be read. Save it again without that.");
  const parts = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind];
  if (!parts) throw new Error(`There's no PNG of kind ${kind}.`);
  const raw = inflateSync(Buffer.concat(packed));
  const wide = Math.ceil((width * parts * depth) / 8);
  const step = Math.max(1, (parts * depth) / 8);
  const out = new Uint8Array(width * height * 4);
  let last = new Uint8Array(wide);
  for (let y = 0; y < height; y += 1) {
    const from = y * (wide + 1);
    const filter = raw[from];
    const line = new Uint8Array(raw.subarray(from + 1, from + 1 + wide));
    if (filter) for (let x = 0; x < wide; x += 1) {
      const [left, up, corner] = [x >= step ? line[x - step] : 0, last[x], x >= step ? last[x - step] : 0];
      line[x] += filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : nearest(left, up, corner);
    }
    for (let x = 0; x < width; x += 1) {
      const to = (y * width + x) * 4;
      const read = (part: number) => {
        if (depth === 8) return line[x * parts + part];
        if (depth === 16) return line[(x * parts + part) * 2];
        const bit = (x * parts + part) * depth;
        const value = (line[bit >> 3] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        return kind === 3 ? value : (value * 255) / ((1 << depth) - 1);
      };
      if (kind === 3) {
        const at = read(0);
        out.set([palette![at * 3], palette![at * 3 + 1], palette![at * 3 + 2], clear && at < clear.length ? clear[at] : 255], to);
      } else if (kind === 0 || kind === 4) {
        const grey = read(0);
        out.set([grey, grey, grey, kind === 4 ? read(1) : 255], to);
      } else {
        out[to] = read(0);
        out[to + 1] = read(1);
        out[to + 2] = read(2);
        out[to + 3] = kind === 6 ? read(3) : 255;
      }
    }
    last = line;
  }
  return { width, height, data: out };
}

function chunk(name: string, data: Uint8Array) {
  const whole = Buffer.alloc(12 + data.length);
  whole.writeUInt32BE(data.length, 0);
  whole.write(name, 4, "latin1");
  whole.set(data, 8);
  whole.writeUInt32BE(sum(whole.subarray(4, 8 + data.length)), 8 + data.length);
  return whole;
}

/** Each line is written the way that leaves least of it, which is what makes one smaller than the browser's. */
function filtered(lines: Uint8Array, wide: number, height: number, step: number, flat: boolean) {
  const out = Buffer.alloc((wide + 1) * height);
  const tries = Array.from({ length: 5 }, () => new Uint8Array(wide));
  for (let y = 0; y < height; y += 1) {
    const line = lines.subarray(y * wide, (y + 1) * wide);
    const last = y ? lines.subarray((y - 1) * wide, y * wide) : new Uint8Array(wide);
    let [best, least] = [0, Infinity];
    for (let filter = 0; filter < (flat ? 1 : 5); filter += 1) {
      const to = tries[filter];
      let total = 0;
      for (let x = 0; x < wide; x += 1) {
        const [left, up, corner] = [x >= step ? line[x - step] : 0, last[x], x >= step ? last[x - step] : 0];
        const value = (line[x] - (filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : nearest(left, up, corner))) & 255;
        to[x] = value;
        total += value < 128 ? value : 256 - value;
      }
      if (total < least) [best, least] = [filter, total];
    }
    out[y * (wide + 1)] = best;
    out.set(tries[best], y * (wide + 1) + 1);
  }
  return out;
}

/** With few colours it's written as a list of them and which each pixel is, and nothing is lost. */
export function encode({ width, height, data }: Picture): Buffer {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const list = new Map<number, number>();
  let solid = true;
  for (const each of pixels) {
    if (list.size <= 256 && !list.has(each)) list.set(each, list.size);
    if (each >>> 24 !== 255) solid = false;
  }
  const head = (depth: number, kind: number) => {
    const found = Buffer.alloc(13);
    found.writeUInt32BE(width, 0);
    found.writeUInt32BE(height, 4);
    found[8] = depth;
    found[9] = kind;
    return chunk("IHDR", found);
  };
  const pack = (lines: Uint8Array) => deflateSync(lines, { level: 9, memLevel: 9 });
  if (list.size <= 256) {
    const colours = [...list.keys()];
    const palette = Buffer.from(colours.flatMap((each) => [each & 255, (each >>> 8) & 255, (each >>> 16) & 255]));
    const lines = Uint8Array.from(pixels, (each) => list.get(each)!);
    const packed = pack(filtered(lines, width, height, 1, true));
    return Buffer.concat([SIGN, head(8, 3), chunk("PLTE", palette), ...(solid ? [] : [chunk("tRNS", Buffer.from(colours.map((each) => each >>> 24)))]), chunk("IDAT", packed), chunk("IEND", new Uint8Array())]);
  }
  const parts = solid ? 3 : 4;
  const lines = new Uint8Array(width * height * parts);
  for (let at = 0, to = 0; at < data.length; at += 4) {
    lines[to++] = data[at];
    lines[to++] = data[at + 1];
    lines[to++] = data[at + 2];
    if (!solid) lines[to++] = data[at + 3];
  }
  return Buffer.concat([SIGN, head(8, solid ? 2 : 6), chunk("IDAT", pack(filtered(lines, width * parts, height, parts, false))), chunk("IEND", new Uint8Array())]);
}

/** The 256 colours that stand for all there are, each the middle of a boxful, and every pixel as the nearest. For photographs, where nobody sees it. */
export function fewer(picture: Picture, most = 256): Picture {
  const pixels = new Uint32Array(picture.data.buffer, picture.data.byteOffset, picture.width * picture.height);
  const many = new Map<number, number>();
  for (const each of pixels) many.set(each, (many.get(each) ?? 0) + 1);
  if (many.size <= most) return picture;
  type Boxful = { list: number[]; weight: number; wide: number; part: number };
  const part = (each: number, which: number) => (each >>> (which * 8)) & 255;
  const box = (list: number[]): Boxful => {
    let [wide, which, weight] = [0, 0, 0];
    for (let at = 0; at < 3; at += 1) {
      let [low, high] = [255, 0];
      for (const each of list) {
        const value = part(each, at);
        if (value < low) low = value;
        if (value > high) high = value;
      }
      if (high - low > wide) [wide, which] = [high - low, at];
    }
    for (const each of list) weight += many.get(each)!;
    return { list, weight, wide, part: which };
  };
  const boxes = [box([...many.keys()])];
  while (boxes.length < most) {
    let next = -1;
    for (let at = 0, best = 0; at < boxes.length; at += 1) {
      const worth = boxes[at].list.length > 1 ? boxes[at].wide * Math.sqrt(boxes[at].weight) : 0;
      if (worth > best) [next, best] = [at, worth];
    }
    if (next < 0) break;
    const { list, weight, part: which } = boxes[next];
    list.sort((one, other) => part(one, which) - part(other, which));
    let [at, gone] = [0, 0];
    while (at < list.length - 1 && gone < weight / 2) gone += many.get(list[at++])!;
    boxes.splice(next, 1, box(list.slice(0, Math.max(1, at))), box(list.slice(Math.max(1, at))));
  }
  const to = new Map<number, number>();
  for (const { list, weight } of boxes) {
    const mean = [0, 1, 2].map((which) => Math.round(list.reduce((total, each) => total + part(each, which) * many.get(each)!, 0) / weight));
    // The commonest colour of a boxful, when it's most of it, stays what it was: flat things keep theirs to the bit.
    const common = list.reduce((best, each) => (many.get(each)! > many.get(best)! ? each : best));
    const shown = many.get(common)! > weight * 0.5 ? common : ((255 << 24) | (mean[2] << 16) | (mean[1] << 8) | mean[0]) >>> 0;
    for (const each of list) to.set(each, shown);
  }
  const out = Uint32Array.from(pixels, (each) => to.get(each)!);
  return { ...picture, data: new Uint8Array(out.buffer) };
}

/** The same picture in a smaller file. */
export function shrink(file: Uint8Array, few = false): Buffer {
  const picture = decode(file);
  const made = encode(few ? fewer(picture) : picture);
  return made.length < file.length ? made : Buffer.from(file);
}
