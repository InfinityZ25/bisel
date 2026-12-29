/*
 * Where a component is drawn, and what it hears from those round it: the
 * language, the size of a group, a field's name. Every element is a tree of
 * its own to Preact, so the contexts are handed from the slot an element is in
 * to the tree drawn in it. They're live: whoever provides one tells every tree
 * that reads it.
 */
import { render, type ComponentChild, type ComponentChildren, type ContainerNode } from "preact";

/** What Preact draws into, and all it asks of it: the element itself, past everything that answers for its children. */
export class Root {
  readonly nodeType = Node.ELEMENT_NODE;
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly ownerDocument: Document;
  constructor(private readonly element: HTMLElement, /** What's in it was drawn by a server, for Preact to take over. Otherwise it's the page's. */ private isDrawn = false) {
    this.ownerDocument = element.ownerDocument;
  }
  insertBefore(node: Node, before: Node | null) {
    return Node.prototype.insertBefore.call(this.element, node, before);
  }
  get firstChild() {
    return this.isDrawn ? (this.childNodes[0] ?? null) : null;
  }
  get childNodes() {
    return this.isDrawn ? [...this.element.childNodes] : [];
  }
  draw(tree: ComponentChild) {
    render(tree, this as unknown as ContainerNode);
    this.isDrawn = false;
  }
}

/** Preact asks a component with this function for its contexts, and gives them to all that's in it. */
export function Bridge(this: { getChildContext?: () => object }, { ctx, children }: { ctx: object; children: ComponentChildren }) {
  this.getChildContext = () => ctx;
  return children;
}
