/* How one picture is divided when several sit in front of it. Each has a piece of it, and what's behind the machine belongs to the pieces that end there. */
import type { Eye } from "./eye.js";

/** In pixels from the upper left corner, and how much of its foot nobody sees. */
export type Pane = { x: number; y: number; width: number; height: number; foot: number };
/** One, two side by side or one over the other, or a quarter for each. Of four quarters the last may have nobody in it: that's where the map goes. */
export type Shape = "one" | "beside" | "over" | "quarters";

/** Whatever leaves each of them nearest to as wide as it's high. Nobody wants to look at a race through a letterbox. */
export const shapeOf = (count: number, width: number, seen: number): Shape => (count < 2 ? "one" : count > 2 ? "quarters" : width > seen * 1.15 ? "beside" : "over");

export function panesFor(count: number, width: number, height: number, foot: number): Pane[] {
  const seen = height - foot;
  const [half, tall] = [width / 2, seen / 2];
  const upper = (x: number, wide: number): Pane => ({ x, y: 0, width: wide, height: tall, foot: 0 });
  const lower = (x: number, wide: number): Pane => ({ x, y: tall, width: wide, height: tall + foot, foot });
  switch (shapeOf(count, width, seen)) {
    case "one": return [{ x: 0, y: 0, width, height, foot }];
    case "beside": return [0, half].map((x) => ({ x, y: 0, width: half, height, foot }));
    case "over": return [upper(0, width), lower(0, width)];
    case "quarters": return [upper(0, half), upper(half, half), lower(0, half), lower(half, half)].slice(0, count);
  }
}

/** What an eye sees of a whole picture in this piece of it. All the pieces together are that picture again, without a seam. */
export function piece(eye: Eye, width: number, height: number, pane: Pane): Eye {
  const [wide, high] = [pane.width / width, pane.height / height];
  const [x, y] = [((pane.x + pane.width / 2) / width) * 2 - 1, 1 - ((pane.y + pane.height / 2) / height) * 2];
  return { ...eye, focal: eye.focal / high, sx: (eye.sx - x) / wide, sy: (eye.sy - y) / high };
}
