/*
 * An element's own children, and where they are.
 *
 * They never leave their order, nor each other: they're moved together, into
 * one <bisel-slot>, so a framework that walks from one to the next, or puts one
 * before another, finds them as it left them. For what goes elsewhere (a
 * footer, an icon) there's <bisel-part slot="footer">: it stays among the
 * children, empty, and what's in it is what moves. A plain slot="footer" does
 * nothing, on purpose: Vue leaves behind what it had put there, and Svelte
 * takes away whatever is next to it.
 */
import { Fragment, h, type ComponentChildren, type VNode } from "preact";

import { Base, DRAWN, inBrowser, TOOK } from "./browser.js";
import type { Host } from "./host.js";

/** Whose each box is. A thing to draw that came with some data has no children to tell of, but what's in it asks for its context too. */
export type Whose = { ctx?: object; changed?: () => void };
export const boxes = new WeakMap<Node, Whose>();

const seen = inBrowser ? new MutationObserver(tell) : null;
/** Tells each whose children have changed. */
function tell(records: MutationRecord[]) {
  if (records.length) for (const place of new Set(records.map(({ target }) => boxes.get(target) ?? boxes.get(target.parentNode!)))) place?.changed?.();
}
/** The changes the browser hasn't told of yet. */
export const tellNow = () => tell(seen!.takeRecords());

let keys = 0;
/** It isn't seen, or not said. */
const forShow = (box: Element) => box.closest("[inert], [aria-hidden=true]") !== null;
const isHost = (node: Node): node is Host => node instanceof Holding && "_draw" in node;

/** Some children, and where they are now: drawn in a slot, or put by while there isn't one. */
export class Place implements Whose {
  /** The slot they're in, while one is drawn. */
  box: Element | null = null;
  /** Where they're kept while none is. */
  readonly lot = document.createElement("bisel-slot");
  /** The contexts round the slot, for the elements in it. */
  ctx?: object;
  /** The component looks after its children's places by itself, so there's no slot round them. */
  bare = false;
  /** What it held when it was last drawn. Only kept for one that shows it go. */
  was?: ChildNode[];
  /* The same for as long as the place is, or the slot would be drawn again each time. */
  private drawn?: VNode<{ place: Place }>;
  private readonly ref = (box: Element | null) => (box ? this.enter(box) : undefined);

  constructor(public name: string | null, public owner: Host | null) {
    boxes.set(this.lot, this);
    // Its words are given to the component as words, so here a change in one counts. In a slot they're simply there.
    seen!.observe(this.lot, { childList: true, characterData: true, subtree: true });
  }
  get at() {
    return this.box ?? this.lot;
  }
  /** Puts by the children of an element. */
  fill(from: ParentNode & Node) {
    move(from, this.lot);
    // The browser looks for what has just been defined on the page, and these may not be on it.
    for (const node of this.lot.querySelectorAll(":not(:defined)")) {
      const waits = new WeakRef(node);
      void customElements.whenDefined(node.localName).then(() => {
        const found = waits.deref();
        if (found) customElements.upgrade(found);
      });
    }
  }
  changed() {
    this.owner?._later();
  }

  /**
   * What the component is given: nothing, words as words, so it knows when they
   * change, or a slot. One of many is always a slot: then a change in it is only
   * its own, and the rest aren't drawn again.
   */
  content(takes?: string[], oneOfMany = false): ComponentChildren {
    let words = "";
    let some = false;
    let each: Holding[] | null = null;
    for (let node = this.at.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === Node.TEXT_NODE) words += (node as Text).data;
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const { localName, slot } = node as Element;
      if (localName === "bisel-part") slot || (each ??= []).push(node as Part);
      else if (takes?.includes(localName)) (each ??= []).push(node as Host);
      else some = true;
    }
    // Pieces: parts without a name, for a component that counts its children or draws something round each, and those that say how a piece of their parent is.
    if (each) return each.map((node) => {
      customElements.upgrade(node);
      const key = (node._key ??= ++keys);
      if (isHost(node)) return h((node.constructor as typeof Host).Component, { ...node._piece(this.owner!), key });
      return h(Fragment, { key }, (node as Part)._give(this.owner!).content());
    });
    if (some || this.bare || (oneOfMany && this.at.firstChild)) return (this.drawn ??= h(Slot, { place: this as Place }));
    return words.replace(/\s+/g, " ").trim() || undefined;
  }

  slot() {
    return h("bisel-slot", { name: this.name || undefined, ref: this.ref });
  }

  /** It came drawn: they're in this slot already. */
  take(slot: Element) {
    this.box = slot;
    boxes.set(slot, this);
    seen!.observe(slot, { childList: true });
    // Preact goes over what was there before it, and takes away what it doesn't know. The first time it asks, there's nothing in here.
    Object.defineProperty(slot, "childNodes", { configurable: true, get: () => (shown(slot), []) });
  }

  /** There's a slot: everything goes in it. What it returns puts everything back. */
  private enter(slot: Element) {
    if (this.box) shown(this.box);
    if (this.box === slot) return this.leave(slot, this.lot);
    // It was another's, in what a server drew.
    const before = boxes.get(slot);
    if (before instanceof Place && before.box === slot) {
      shown(slot);
      before.box = null;
      move(slot, before.lot);
    }
    // Some draw what they hold twice, the second time for show: what's under the liquid in a Vessel. One has the children, the other their picture.
    if (this.box?.isConnected) {
      if (forShow(slot)) return this.mirror(slot);
      const before = this.box;
      const past = this.was?.some((node) => node.parentNode !== before) ? this.was : null;
      queueMicrotask(() => {
        if (!before.isConnected) return;
        // On its way out it's what it was: the page has put something else there already.
        if (past) before.replaceChildren(...past.map(copyOf));
        else this.mirror(before);
      });
    }
    const from = this.at;
    let box = slot;
    if (this.bare) {
      box = slot.parentElement!;
      slot.remove();
    }
    this.box = box;
    boxes.set(box, this);
    seen!.observe(box, { childList: true });
    move(from, box);
    return this.leave(box, from);
  }
  private leave(box: Element, from: Element) {
    return () => {
      if (this.box !== box) return;
      // Back to where it was before, if that's still there.
      const back = from !== this.lot && from.isConnected && boxes.get(from) === this ? from : null;
      this.box = back;
      back?.replaceChildren();
      move(box, back ?? this.lot);
    };
  }

  /** Keeps a copy of what's in the slot in another box, a frame behind at most. */
  private mirror(box: Element) {
    let due = false;
    const copy = () => {
      due = false;
      if (this.box && box.isConnected) box.replaceChildren(...[...this.box.childNodes].map(copyOf));
    };
    copy();
    const watch = new MutationObserver(() => {
      if (!due) requestAnimationFrame(copy);
      due = true;
    });
    watch.observe(this.box!, { childList: true, characterData: true, attributes: true, subtree: true });
    return () => watch.disconnect();
  }
}

function Slot({ place }: { place: Place }, ctx: object) {
  place.ctx = ctx;
  return place.slot();
}

/** What's in it is there for everyone again. */
const shown = (slot: Element) => void delete (slot as { childNodes?: unknown }).childNodes;

function move(from: ParentNode & Node, to: Element) {
  // One child is what most have, and it's quicker by itself.
  if (from.firstChild && from.firstChild === from.lastChild) to.appendChild(from.firstChild);
  else if (from.firstChild) to.append(...from.childNodes);
}

/** A copy that knows what each element of ours was given, which its attributes don't say. */
export function copyOf<T extends Node>(node: T): T {
  // Ours see to what's in them.
  if (node instanceof Holding) return node.cloneNode(true) as unknown as T;
  const copy = node.cloneNode(false);
  for (const child of node.childNodes) copy.appendChild(copyOf(child));
  return copy as T;
}

/**
 * An element whose children are somewhere else. Whoever changes them, or walks
 * from one to the next to do so, is taken to where they are: that's every
 * framework, and Turbo and htmx. Whoever only looks is told the truth:
 * childNodes, querySelector, outerHTML and attributes say what's drawn, for
 * axe and the inspector.
 */
export class Holding extends Base {
  /** Once they've been moved. */
  _held: Place | null = null;
  /** Its own among the pieces of its parent. */
  _key?: number;

  override insertBefore<T extends Node>(node: T, before: Node | null): T {
    return this._held ? this._held.at.insertBefore(node, before) : super.insertBefore(node, before);
  }
  override removeChild<T extends Node>(node: T): T {
    return this._held && node.parentNode !== this ? this._held.at.removeChild(node) : super.removeChild(node);
  }
  /** The copy has what's in it, and not what was drawn round it. */
  override cloneNode(deep?: boolean): Node {
    const copy = super.cloneNode(false) as this;
    copy.removeAttribute(DRAWN);
    copy.removeAttribute(TOOK);
    if (deep) for (const node of (this._held?.at ?? this).childNodes) copy.append(copyOf(node));
    return copy;
  }
}

if (inBrowser) {
  const { prototype } = Holding;
  type Act = (this: Node, ...args: unknown[]) => unknown;
  for (const name of ["appendChild", "replaceChild", "append", "prepend", "replaceChildren", "insertAdjacentElement", "insertAdjacentHTML", "insertAdjacentText", "moveBefore"]) {
    const native = (HTMLElement.prototype as unknown as Record<string, Act>)[name];
    // moveBefore is only in Chrome, so far.
    if (!native) continue;
    const beside = name.startsWith("insertAdjacent");
    Object.defineProperty(prototype, name, { configurable: true, writable: true, value(this: Holding, ...args: unknown[]) {
      const inside = !beside || /^(?:afterbegin|beforeend)$/i.test(String(args[0]));
      return native.apply(this._held && inside ? this._held.at : this, args);
    } });
  }
  for (const name of ["firstChild", "lastChild", "children", "firstElementChild", "lastElementChild", "childElementCount", "textContent", "innerHTML", "innerText"]) {
    const { get, set } = [Node, Element, HTMLElement].map((each) => Object.getOwnPropertyDescriptor(each.prototype, name)).find(Boolean)!;
    Object.defineProperty(prototype, name, {
      configurable: true,
      get(this: Holding) { return get!.call(this._held?.at ?? this); },
      set: set && function (this: Holding, value) { set.call(this._held?.at ?? this, value); },
    });
  }
}

/** <bisel-part slot="footer">: stays where it is, for whoever put it there, while what's in it is drawn elsewhere. */
export class Part extends Holding {
  static observedAttributes = ["slot"];
  attributeChangedCallback() {
    this._held?.changed();
  }
  _give(owner: Host) {
    if (!this._held) {
      const place = new Place(null, owner);
      place.fill(this);
      this._held = place;
    }
    this._held.owner = owner;
    this._held.name = this.getAttribute("slot");
    return this._held;
  }
}
