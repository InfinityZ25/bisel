/*
 * How wide words are, for names that stand a few pixels from each other. Two
 * things have to be right for that. Figures under each other are all as wide on
 * the page, which a canvas of its own knows nothing about: an 8 comes nearest to
 * how wide that is. And what was measured before the letters had come is
 * measured again once they have.
 */
const widths = new Map<string, number>();
let ruler: CanvasRenderingContext2D | undefined;
let came = 0;

/** How many times letters have come. What was laid out before the last of them is to be laid out again. */
export const letters = () => came;

/** How wide words are in a font, "500 11px Geist". */
export function widthOf(font: string, text: string): number {
  const key = `${font} ${text.replace(/\d/g, "8")}`;
  let width = widths.get(key);
  if (width === undefined) {
    if (!ruler) {
      ruler = document.createElement("canvas").getContext("2d")!;
      document.fonts?.addEventListener("loadingdone", () => {
        widths.clear();
        came += 1;
      });
    }
    if (ruler.font !== font) ruler.font = font;
    if (widths.size > 4000) widths.clear();
    widths.set(key, (width = ruler.measureText(key.slice(font.length + 1)).width));
  }
  return width;
}

/** The words, cut short if they don't fit. "" when there's no room for three letters. */
export function fitted(font: string, text: string, room: number): string {
  if (widthOf(font, text) <= room) return text;
  let [low, high] = [0, text.length];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (widthOf(font, `${text.slice(0, middle).trimEnd()}…`) <= room) low = middle;
    else high = middle - 1;
  }
  return low < 3 ? "" : `${text.slice(0, low).trimEnd()}…`;
}
