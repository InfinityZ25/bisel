/*
 * @bisel/elements/express: for Express, and for anything else that answers with
 * Node's own http.
 *
 *     app.use(bisel());
 *
 * Before the routes, and after compression() if there is one. A page is still
 * sent as it's made: only an element waits until all of it is there.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

import { drawing, type DrawOptions } from "@bisel/elements/server";

type Encoding = BufferEncoding | undefined;
type Chunk = string | Uint8Array | null | undefined;

export default function bisel(options?: DrawOptions) {
  return (_: IncomingMessage, response: ServerResponse, next: () => void) => {
    const { write, end } = response;
    const decoder = new TextDecoder();
    let page: ReturnType<typeof drawing> | null | undefined;
    /** Whether this is a page, which is known once something is written. */
    const drawer = () => {
      if (page !== undefined) return page;
      const type = String(response.getHeader("content-type") ?? "");
      page = /^text\/html\b/i.test(type) && !response.hasHeader("content-encoding") && !response.headersSent ? drawing(options) : null;
      if (page) {
        // It'll be longer, and it isn't what this said.
        response.removeHeader("content-length");
        response.removeHeader("etag");
      }
      return page;
    };
    const text = (chunk: Chunk, encoding?: Encoding) => (chunk == null ? "" : typeof chunk === "string" ? (encoding && !/^utf-?8$/i.test(encoding) ? Buffer.from(chunk, encoding).toString() : chunk) : decoder.decode(chunk, { stream: true }));

    response.write = function (chunk: Chunk, encoding?: Encoding | ((error?: Error | null) => void), done?: (error?: Error | null) => void) {
      const page = drawer();
      if (typeof encoding === "function") [encoding, done] = [undefined, encoding];
      if (!page) return write.call(response, chunk, encoding as BufferEncoding, done);
      const html = page.add(text(chunk, encoding));
      if (html) return write.call(response, html, "utf8", done);
      done?.();
      return true;
    } as typeof response.write;
    response.end = function (chunk?: Chunk | (() => void), encoding?: Encoding | (() => void), done?: () => void) {
      if (typeof chunk === "function") [chunk, done] = [undefined, chunk];
      if (typeof encoding === "function") [encoding, done] = [undefined, encoding];
      const page = drawer();
      return page ? end.call(response, page.end(text(chunk, encoding)), "utf8", done) : end.call(response, chunk, encoding as BufferEncoding, done);
    } as typeof response.end;
    next();
  };
}
