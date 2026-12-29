/*
 * @bisel/elements/server: a page's HTML with every element in it drawn, so
 * nothing on it moves when the script arrives, and it's all there without one.
 * It needs no document, so it runs in Node and at the edge alike.
 */
import type { Entry, Extra } from "./meta.js";
import { describe } from "./meta.js";
import { draw as drawOne, labelOf, type Element, type Page } from "./server-draw.js";
import { Reader } from "./server-html.js";
import { countIds, idsSoFar } from "./server-react.js";

export type DrawOptions = {
  /** What the ids of what's drawn begin with. Two pieces that are drawn apart and end up on one page need one each. */
  ids?: string;
  /** Hears of an element that was left as it was written, and why. By default the console does, once for each reason. */
  onProblem?: (problem: { tag: string; message: string }) => void;
};

const told = new Set<string>();
const tell = ({ tag, message }: { tag: string; message: string }) => {
  const line = `Bisel: <${tag}> is left for the browser to draw. ${message}`;
  if (told.has(line)) return;
  told.add(line);
  console.warn(line);
};

/** Makes draw and the rest of these components. The build gives it all of them. */
export function drawer(components: Record<string, unknown>, entries: Record<string, Entry>, overrides: Record<string, (Extra & { adapt?: unknown; methods?: unknown }) | undefined>) {
  const elements = new Map<string, Element>();
  for (const name in components) {
    const entry = entries[name];
    const { required = [], two = {} } = entry;
    const { adapt, methods: _, ...extra } = overrides[name] ?? {};
    const meta = describe({ ...entry, needs: required.filter((prop) => /^(?:data|function|draw)/.test(entry.props[prop])), needsTwo: required.filter((prop) => prop in two) }, extra);
    elements.set(entry.tag, { Component: components[name] as Element["Component"], meta, adapt: adapt as Element["adapt"] });
  }
  const known = (tag: string) => elements.get(tag)?.meta;

  /** Reads HTML as it comes, and answers with what's ready. */
  function drawing({ ids = "bisel-", onProblem = tell }: DrawOptions = {}) {
    const reader = new Reader(known);
    const page: Page = { elements, labelled: reader.labelled, controls: reader.controls, problem: (tag, message) => onProblem({ tag, message }) };
    let count = 0;
    const write = () => {
      // Other pages may be drawn between two pieces of this one.
      countIds(ids, count);
      let html = "";
      for (const piece of reader.ready.splice(0)) html += typeof piece === "string" ? piece : "labels" in piece ? labelOf(piece.labels, page) : "stray" in piece ? piece.stray : (drawOne(piece, page)?.html ?? piece.source);
      count = idsSoFar();
      return html;
    };
    return {
      add(html: string) { reader.add(html); return write(); },
      end(html = "") { reader.add(html); reader.end(); return write(); },
    };
  }

  /** A page, or a piece of one, with its elements drawn. */
  const draw = (html: string, options?: DrawOptions) => (html.includes("<bisel-") ? drawing(options).end(html) : html);

  /** The same for a page that's sent as it's made. What isn't an element of ours goes straight on, and an element once all of it has come. */
  function drawStream(options?: DrawOptions) {
    const page = drawing(options);
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    return new TransformStream<Uint8Array | string, Uint8Array>({
      transform(chunk, out) {
        const html = page.add(typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true }));
        if (html) out.enqueue(encoder.encode(html));
      },
      flush(out) {
        const html = page.end(decoder.decode());
        if (html) out.enqueue(encoder.encode(html));
      },
    });
  }

  /** An answer of a server's, or of fetch, with its elements drawn if it's a page. */
  function drawResponse(response: Response, options?: DrawOptions) {
    if (!response.body || !/^text\/html\b/i.test(response.headers.get("content-type") ?? "")) return response;
    const headers = new Headers(response.headers);
    // It's longer now, and not what this said.
    headers.delete("content-length");
    headers.delete("etag");
    return new Response(response.body.pipeThrough(drawStream(options) as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>), { status: response.status, statusText: response.statusText, headers });
  }

  return { draw, drawing, drawStream, drawResponse };
}
