/*
 * One host for every component. It draws the React component, on Preact, into
 * the light DOM of a custom element, and keeps the element's own children where
 * the component puts {children}. What a component takes comes from its types:
 * nothing here knows one component from another.
 */
import { controlIn } from "@bisel/react/lib/floating.js";
import { h, type ComponentChildren, type ComponentType } from "preact";

import { native, read, SAID_ONCE, STAYS, TAKEN } from "./attributes.js";
import { DRAWN, TOOK } from "./browser.js";
import { boxes, Holding, Part, Place, type Whose } from "./children.js";
import { Bridge, Root } from "./context.js";
import { drawable } from "./drawable.js";
import { say } from "./events.js";
import { idOfControl, keepValue, restoreValue } from "./forms.js";
import { dontDraw, drawLater, drawWaiting, isEarly, leaves } from "./life.js";
import { eventName, kebab, same, type Meta } from "./meta.js";
import { takeUp } from "./server-children.js";

export type Props = Record<string, unknown>;
type Parts = Record<string, ComponentChildren>;
type Draws = (...args: unknown[]) => Node | string | null;

export class Host extends Holding {
  static meta: Meta;
  // biome-ignore lint: any component of Bisel's
  static Component: ComponentType<any>;
  /** What's different about one of them. See overrides.ts. */
  static adapt?: (props: Props, host: Host) => Props;

  /** What it has been given, by the names of the props. */
  _given: Props = {};
  /** What's for the native element in it. */
  _rest: Props = {};
  /** The attributes taken off it. */
  _took: Map<string, string> | null = null;
  /** Values nobody gave it, so the component holds them: here they're only known, for whoever asks. */
  _own: Props | null = null;
  /** The values it began with: where a form's reset goes back to. */
  _first: Props | null = null;
  /** Where it's drawn, while it is. */
  _root: Root | null = null;
  /** The one whose child it is, while it's drawn. */
  _under: Whose | null = null;
  /** What's in its parts, by their names. */
  _parts: Parts | null = null;
  /** What the component's ref was given: its element, or a thing with functions. */
  _handle: object | null = null;
  /** What a control had in it when it left the page, or was to have before there was one. */
  _kept: unknown;
  /** The id a label for this one now has. */
  _labelled?: string;

  /** What's listened for, of the events that change how it looks. */
  #heard: Set<string> | null = null;
  /** The words it was last given, on the element as well. */
  #mark?: string;
  /** The one that draws it, when it's a piece of that one. */
  #whose: Host | null = null;
  #waited = false;
  #draw?: Draws;
  /* Functions that have to be the same each time, or everything would be drawn again. */
  #says: Record<string, (...args: unknown[]) => unknown> = {};
  #draws: Record<string, { parts: unknown[]; draw: (item: unknown) => ComponentChildren }> = {};
  readonly #ref = (handle: object | null) => void (this._handle = handle);

  constructor() {
    super();
    // What was set before there was a class to hear of it is in the way of the properties the class has.
    const mine = this as unknown as Props;
    for (const name of Object.keys(this)) if (name in this.#meta.props || name === "drawContent") {
      const value = mine[name];
      delete mine[name];
      mine[name] = value;
    }
  }
  get #meta() {
    return (this.constructor as typeof Host).meta;
  }

  /* ---- Coming and going ---- */

  connectedCallback() {
    // The browser tells it late: by now whoever it's in may have put it by.
    if (!this.isConnected || (!this._root && isEarly(this))) return;
    let under: Whose | null = null;
    for (let at: Node | null = this.parentNode; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null) {
      if ((under = boxes.get(at) ?? null)) break;
      // Still where it was written. The one it's in will put it where it goes.
      if (at instanceof Holding) return;
      // In one that's about to be ours: the scripts of a page are run one after the other.
      if (!this.#waited && (at as Element).localName?.startsWith("bisel-")) {
        this.#waited = true;
        return queueMicrotask(() => this.isConnected && !this._root && this.connectedCallback());
      }
    }
    if (this._root) {
      if (under === this._under) return;
      this._stop();
    }
    this._under = under;
    const after = this._held ? undefined : this.#begin();
    this._root = new Root(this, Boolean(after));
    this._draw();
    after?.();
  }
  disconnectedCallback() {
    if (this._root) leaves(this);
  }
  /** Takes away what's drawn. Its children are kept, and what was in its control. */
  _stop() {
    keepValue(this);
    this._root!.draw(null);
    this._root = this._handle = null;
    dontDraw(this);
  }

  /** Takes its attributes and its children in, once. Of what came drawn, answers with what's left to do when it's been drawn over. */
  #begin() {
    const meta = this.#meta;
    const took = this.getAttribute(TOOK);
    const attributes = this.getAttributeNames().map((name): [string, string] => [name, this.getAttribute(name)!]);
    for (const [name, value] of [...attributes, ...(took ? Object.entries<string>(JSON.parse(took)) : [])]) {
      // The browser has told of those it was asked to watch.
      if (!this.#watches(name) || !this.hasAttribute(name)) this.#hear(name, value);
      if (this.#takes(name)) this.#take(name, value);
    }
    for (const prop in meta.starts) if (this._given[prop] !== undefined) (this._first ??= {})[prop] = this._given[prop];
    const place = new Place("", this);
    place.bare = Boolean(meta.bare);
    const drawn = this.getAttribute(DRAWN);
    const after = drawn === null ? void place.fill(this) : takeUp(this, drawn, place, meta.takes);
    this._held = place;
    if (meta.apart && [...place.at.children].some((child) => child.localName !== "bisel-part")) console.warn(`Bisel: <${meta.tag}> draws each of its children by itself, so put each in a <bisel-part>.`);
    return after;
  }

  /* ---- Attributes ---- */

  #hear(name: string, value: string | null) {
    const { attrs, props, rest } = this.#meta;
    const prop = attrs[name];
    if (prop) {
      if (value === null) delete this._given[prop];
      else this._given[prop] = read(props[prop], value, prop);
    } else if (!rest || STAYS.test(name) || name === DRAWN || name === TOOK) return;
    else {
      const [key, given] = native(name, value);
      if (given === undefined) delete this._rest[key];
      else this._rest[key] = given;
    }
  }
  #takes(name: string) {
    const { attrs, rest } = this.#meta;
    return TAKEN.test(name) && Boolean(rest || attrs[name]);
  }
  #take(name: string, value: string | null) {
    if (value === null) this._took?.delete(name);
    else {
      (this._took ??= new Map()).set(name, value);
      super.removeAttribute(name);
    }
    if (this._took) super.setAttribute(TOOK, JSON.stringify(Object.fromEntries(this._took)));
  }
  /* The browser only tells of the attributes it was told to watch, so the others are heard here. */
  override setAttribute(name: string, value: string) {
    name = name.toLowerCase();
    if (this._held && this.#takes(name)) {
      if (this._took?.get(name) === String(value)) return;
      this.#hear(name, String(value));
      this.#take(name, String(value));
      return this._later();
    }
    super.setAttribute(name, value);
    if (this._held && !this.#watches(name)) this.#hear(name, String(value)), this._later();
  }
  /* A framework that takes over a page it drew on a server holds each element up to what it wrote, so what was taken off is still answered for. Not a role or a name, or whoever checks the page would find them on two elements. */
  override getAttribute(name: string) {
    return super.getAttribute(name) ?? (SAID_ONCE.test(name) ? null : (this._took?.get(name.toLowerCase()) ?? null));
  }
  override hasAttribute(name: string) {
    return super.hasAttribute(name) || (!SAID_ONCE.test(name) && Boolean(this._took?.has(name.toLowerCase())));
  }
  override removeAttribute(name: string) {
    name = name.toLowerCase();
    // What makes this page the same as the one a server sent takes these off as well.
    if (this._held && (name === DRAWN || name === TOOK)) return;
    const taken = this._took?.has(name);
    if (taken) this.#take(name, null);
    else super.removeAttribute(name);
    if (taken || (this._held && !this.#watches(name))) this.#hear(name, null), this._later();
  }
  override toggleAttribute(name: string, force = !(this._took?.has(name.toLowerCase()) || this.hasAttribute(name))) {
    if (force) this.setAttribute(name, "");
    else this.removeAttribute(name);
    return force;
  }
  #watches(name: string) {
    return (this.constructor as unknown as { observedAttributes: string[] }).observedAttributes.includes(name);
  }
  attributeChangedCallback(name: string, _: string | null, value: string | null) {
    // One that was taken off by us hasn't gone.
    if (value === null && this._took?.has(name)) return;
    this.#hear(name, value);
    if (value !== null && this._held && this.#takes(name)) this.#take(name, value);
    this._later();
  }

  /* ---- Drawing ---- */

  _later() {
    if (this.#whose) this.#whose._later();
    else if (this._root) drawLater(this);
  }

  /** For one that isn't drawn itself, but says how a piece of its parent is. */
  _piece(owner: Host): Props {
    if (!this._held) this.#begin();
    this._held!.owner = this.#whose = owner;
    const { ref: _, ...props } = this.#props();
    return props;
  }

  /** What it's asked for, as the component takes it. */
  #props(): Props {
    const meta = this.#meta;
    const { adapt } = this.constructor as typeof Host;
    const props: Props = { ...this._rest };
    for (const name in this._given) {
      const kind = meta.props[name];
      props[name] = kind === "node" || kind === "draw" || kind === "data+nodes" ? drawable(this._given[name]) : this._given[name];
    }
    const looks = this.getAttribute("class");
    if (looks) props.className = looks;
    if (this.hasAttribute("style")) props.style = styleOf(this.style);

    this._parts = this.#takeParts();
    for (const name in this._parts) {
      const own = name in meta.props ? name : meta.attrs[name];
      if (own) props[own] = this._parts[name];
      // What a function draws in React is a part for each here: slot="item:oak".
      const prop = meta.each[name.split(":")[0]];
      if (prop && this._given[prop] === undefined) props[prop] = this.#forEach(prop);
    }
    const content = this._held!.content(meta.takes);
    if (content !== undefined && meta.children) props.children = content;
    if (this.drawContent) props.children = drawable(this.drawContent);

    for (const name of meta.events) if (this.#answers(name)) props[name] = this.#says[name] ??= (...args) => say(this, name, args);
    for (const prop in this._first) props[meta.starts[prop]] ??= this._first[prop];
    if (meta.native && this._given[meta.native] !== undefined) {
      props[meta.native === "checked" ? "defaultChecked" : "defaultValue"] = props[meta.native];
      delete props[meta.native];
    }
    if (meta.control) props.id = idOfControl(this) ?? props.id;
    if (meta.ref) props.ref = this.#ref;
    return adapt ? adapt(props, this) : props;
  }
  /** Some look whether there's anyone listening to know what to be. Someone may be, further up, so they're only told when it's sure. */
  #answers(prop: string) {
    if (!this.#meta.asks?.includes(prop)) return true;
    const type = eventName(prop);
    return this.#heard?.has(type) || Boolean(this.getAttribute("listens")?.split(" ").includes(type));
  }
  override addEventListener(type: string, ...rest: unknown[]) {
    super.addEventListener(type, ...(rest as [EventListener]));
    if (this.#heard?.has(type) || !this.#meta.asks?.some((name) => eventName(name) === type)) return;
    (this.#heard ??= new Set()).add(type);
    this._later();
  }

  /** What's for the footer, the icon, a cell. */
  #takeParts() {
    let parts: Parts | null = null;
    for (let node = this._held!.at.firstElementChild; node; node = node.nextElementSibling) {
      if (node.localName !== "bisel-part" || !node.slot) continue;
      customElements.upgrade(node);
      const place = (node as Part)._give(this);
      const content = place.content(undefined, node.slot.includes(":"));
      if (content !== undefined) (parts ??= {})[place.name!] = content;
    }
    return parts;
  }
  #forEach(prop: string) {
    const start = `${kebab(prop.replace(/^render/, ""))}:`;
    const parts = Object.entries(this._parts!).filter(([name]) => name.startsWith(start)).flat();
    const before = this.#draws[prop];
    if (!before || !same(before.parts, parts)) this.#draws[prop] = { parts, draw: (item) => this._parts?.[start + nameOf(item)] };
    return this.#draws[prop].draw;
  }

  _draw() {
    dontDraw(this);
    const { Component } = this.constructor as typeof Host;
    const meta = this.#meta;
    const props = this.#props();
    // Its rows or its series are still to come: markup can't say them, so they're given a moment later.
    if (meta.needs?.some((name) => props[name] === undefined)) return;
    const words = typeof props.children === "string" ? props.children : "";
    // Before it's drawn: a component measures itself as it comes, and from then on there's no box round it.
    if (this.#mark !== words) super.setAttribute(DRAWN, (this.#mark = words));
    const tree = h(Component, props);
    this._root!.draw(this._under?.ctx ? h(Bridge, { ctx: this._under.ctx, children: tree }) : tree);
    if (this._kept !== undefined || this._given.value !== undefined) restoreValue(this);
    if (meta.turns) this._held!.was = [...this._held!.at.childNodes];
  }
  /** For a component that asks a function what to draw in it: a popover, with how to close it. */
  get drawContent() {
    return this.#draw;
  }
  set drawContent(draw: Draws | undefined) {
    this.#draw = draw;
    this._later();
  }
  /** A promise that what's been asked for so far is drawn. */
  get drawn(): Promise<void> {
    return Promise.resolve().then(drawWaiting);
  }

  /* ---- What's in it ---- */

  /** What a form deals with, when there is one. */
  get _control(): Element | null {
    return this._handle instanceof Element ? this._handle : this._root && this.querySelector("input, textarea, select");
  }
  /** What's drawn: the button, the dialog or the card itself, and of a menu what opens it. */
  get control(): HTMLElement | null {
    if (this._handle instanceof HTMLElement) return this._handle;
    return this._root && controlIn(this);
  }
  override focus(options?: FocusOptions) {
    const { control } = this;
    if (!control) return;
    (control.matches(FOCUSED) ? control : (control.querySelector<HTMLElement>(FOCUSED) ?? control)).focus(options);
  }
  override blur() {
    if (this.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }
  override click() {
    this.control?.click();
  }
  /* It has no box of its own. Whoever asks where it is, or moves it, means what's drawn. */
  override getBoundingClientRect() {
    return this.control?.getBoundingClientRect() ?? super.getBoundingClientRect();
  }
  override animate(...args: Parameters<Element["animate"]>) {
    return this.control?.animate(...args) ?? super.animate(...args);
  }
  override scrollIntoView(options?: boolean | ScrollIntoViewOptions) {
    if (this.control) this.control.scrollIntoView(options);
    else super.scrollIntoView(options);
  }
  override get offsetLeft() {
    return this.control?.offsetLeft ?? 0;
  }
  override get offsetTop() {
    return this.control?.offsetTop ?? 0;
  }
  override get offsetWidth() {
    return this.control?.offsetWidth ?? 0;
  }
  override get offsetHeight() {
    return this.control?.offsetHeight ?? 0;
  }

  /** The copy is given all this one was, which its attributes don't say. */
  override cloneNode(deep?: boolean) {
    const copy = super.cloneNode(deep) as Host;
    if (this._took) for (const [name, value] of this._took) copy.setAttribute(name, value);
    Object.assign(copy._given, this._given);
    copy.drawContent = this.drawContent;
    return copy;
  }
}

const FOCUSED = "a[href], button:not(:disabled), input:not(:disabled, [type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])";

/** What a part is called after: the item's id, or its value, or the item itself. */
function nameOf(item: unknown): unknown {
  const { id, value } = Object(item);
  return id ?? value ?? item;
}

/** Preact takes a style apart, so that a component can add to it. */
function styleOf(style: CSSStyleDeclaration) {
  const out: Record<string, string> = {};
  for (const name of style) out[name.startsWith("--") ? name : name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase())] = style.getPropertyValue(name);
  return out;
}
