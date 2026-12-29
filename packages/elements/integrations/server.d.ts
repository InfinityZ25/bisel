/*
 * @bisel/elements/server: a page's HTML with every element in it drawn, so
 * nothing on it moves when the script arrives, and it's all there without one.
 * It needs no document, so it runs in Node and at the edge alike.
 */
export type DrawOptions = {
  /**
   * What the ids of what's drawn begin with: "bisel-" unless you say another.
   * Two pieces that are drawn apart and end up on one page need one each.
   */
  ids?: string;
  /**
   * Hears of an element that was left as it was written, and why. By default
   * the console does, once for each reason.
   */
  onProblem?: (problem: { tag: string; message: string }) => void;
};

/**
 * A page, or a piece of one, with its elements drawn. Whatever isn't one of
 * Bisel's comes back as it was, to the letter, and so does what's drawn already.
 *
 *     draw(`<bisel-button variant="primary">Save</bisel-button>`)
 */
export function draw(html: string, options?: DrawOptions): string;

/** The same for a page that comes in pieces. Each call answers with what's ready to be sent. */
export function drawing(options?: DrawOptions): { add(html: string): string; end(html?: string): string };

/**
 * The same as a stream. What isn't an element goes straight on, and an element
 * once all of it has come: a page that's all in one <bisel-app-shell> goes at
 * the end.
 */
export function drawStream(options?: DrawOptions): TransformStream<string | Uint8Array, Uint8Array>;

/** An answer of a server's, or of fetch, with its elements drawn if it's a page. Any other comes back as it was. */
export function drawResponse(response: Response, options?: DrawOptions): Response;
