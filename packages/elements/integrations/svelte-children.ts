/*
 * Svelte asks a node for its first child by the browser's own way, past what
 * the element says, and what's drawn in one of ours comes before what's the
 * page's. So the browser's own way has to know of it. Svelte looks for that
 * way once, as it draws the first thing, so this comes before anything else.
 */
const own = Object.getOwnPropertyDescriptor(Node.prototype, "firstChild")!;
Object.defineProperty(Node.prototype, "firstChild", {
  ...own,
  get(this: Node & { _held?: { at: Node } | null }) {
    return own.get!.call(this._held?.at ?? this);
  },
});
export {};
