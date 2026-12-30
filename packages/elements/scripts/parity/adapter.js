/*
 * Bisel's own API for React, on top of the elements: every component is a real
 * <bisel-…> in the page, drawn by Preact, with React 19 as the framework round
 * it. It's here to hold all of Bisel's examples up against the elements, and it
 * shows what a wrapper for any framework has to do: what's to be drawn goes in a
 * <bisel-part>, and what a function draws goes in an element of its own, by a
 * portal.
 */
import { Children, createElement, isValidElement, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";

const kebab = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();
const isPlain = (value) => value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype && !isValidElement(value);
const drawn = (value) => isValidElement(value) || (Array.isArray(value) && value.some(isValidElement));
const words = (value) => typeof value === "string" || typeof value === "number";

/** Turns what React would draw, wherever it is in some data, into elements it draws into. */
class Drawings {
  portals = new Map();
  boxes = new Map();
  cache = new WeakMap();
  constructor(changed) {
    this.changed = changed;
    this.count = 0;
  }
  box(where, content) {
    let box = this.boxes.get(where);
    if (!box) {
      box = document.createElement("bisel-slot");
      box.portal = ++this.count;
      this.boxes.set(where, box);
    }
    if (this.portals.get(box) !== content) {
      this.portals.set(box, content);
      this.changed();
    }
    return box;
  }
  name(value) {
    if (value === null || typeof value !== "object") return String(value);
    if (!this.cache.has(value)) this.cache.set(value, `#${++this.count}`);
    return value.id !== undefined ? `id:${value.id}` : this.cache.get(value);
  }
  origins = new WeakMap();
  own(value) {
    if (typeof value !== "object" || value === null) return value;
    if (this.origins.has(value)) return this.origins.get(value);
    return Array.isArray(value) ? value.map((each) => this.own(each)) : value;
  }
  done = new Map();
  /** The same data is the same answer, or whoever's given it would draw it again, and ask for what's in it again, for ever. */
  data(value, where) {
    const before = this.done.get(where);
    if (before && before.value === value) return before.out;
    const out = this.turn(value, where);
    this.done.set(where, { value, out });
    if (out !== value && typeof out === "object") this.origins.set(out, value);
    return out;
  }
  turn(value, where) {
    if (drawn(value)) return this.box(where, value);
    if (typeof value === "function") return this.call(value, where);
    if (Array.isArray(value)) {
      const each = value.map((item, index) => this.data(item, `${where}/${isPlain(item) && item.id !== undefined ? item.id : index}`));
      return each.every((item, index) => item === value[index]) ? value : each;
    }
    if (!isPlain(value)) return value;
    let out = value;
    for (const key in value) {
      if (/^on[A-Z]/.test(key)) continue;
      const item = this.data(value[key], `${where}.${key}`);
      if (item !== value[key]) out = { ...out, [key]: item };
    }
    return out;
  }
  calls = new Map();
  call(value, where) {
    // The same function for as long as it's the same, or a row would be drawn again for nothing.
    const before = this.calls.get(where);
    if (before?.value === value) return before.made;
    const made = (...args) => {
      const answer = value(...args);
      return drawn(answer) ? this.box(`${where}(${args.map((each) => this.name(each)).join()})`, answer) : answer;
    };
    this.calls.set(where, { value, made });
    return made;
  }
}

export function adapter(name, entry) {
  const nodes = Object.entries(entry.props).filter(([, kind]) => kind === "node").map(([prop]) => prop);
  const events = Object.entries(entry.props).filter(([, kind]) => kind === "event").map(([prop]) => prop);
  function Adapted({ children, ref, className, style, ...props }) {
    const [, again] = useState(0);
    const host = useRef(null);
    const busy = useRef(false);
    const [drawings] = useState(() => new Drawings(() => {
      if (busy.current) return void (busy.current = "more");
      queueMicrotask(() => flushSync(() => again((count) => count + 1)));
    }));
    busy.current ||= true;
    const given = {};
    const parts = [];
    for (const prop in props) {
      const value = props[prop];
      const kind = entry.props[prop];
      if (value === undefined) continue;
      if (kind === "event") continue;
      if (kind === "node") {
        if (words(value)) given[prop] = value;
        else if (value !== null && value !== false) parts.push(createElement("bisel-part", { slot: prop, key: prop }, value === true ? null : value));
      } else if (kind === "draw" || kind === "data+nodes") given[prop] = drawings.data(value, prop);
      else if (prop === "checked" && !kind) given.checked = value;
      else if (prop === "defaultChecked" || prop === "defaultValue") given[kind ? prop : prop === "defaultChecked" ? "checked" : "value"] = value;
      else given[prop] = value;
    }
    // Controlled in React means it's what the page says; the element would take the new value by itself.
    const latest = useRef(props);
    latest.current = props;
    useLayoutEffect(() => {
      const more = busy.current === "more";
      busy.current = false;
      if (more) again((count) => count + 1);
    });
    useLayoutEffect(() => {
      const element = host.current;
      const off = events.map((prop) => {
        const type = kebab(prop.slice(2));
        if (entry.asks?.includes(prop) && !latest.current[prop]) return () => {};
        const listener = (event) => {
          if (event.target !== element || !(event instanceof CustomEvent)) return;
          event.answer = latest.current[prop]?.(...event.args.map((each) => drawings.own(each)));
        };
        element.addEventListener(type, listener);
        return () => element.removeEventListener(type, listener);
      });
      const handle = element._handle ?? element.control ?? element;
      if (typeof ref === "function") ref(handle); else if (ref) ref.current = handle;
      return () => {
        off.forEach((each) => each());
        if (typeof ref === "function") ref(null); else if (ref) ref.current = null;
      };
    }, events.map((prop) => Boolean(props[prop])));
    // These count their children, or put something round each.
    const inside = typeof children === "function" ? undefined : name === "Carousel" || name === "StatGrid" ? Children.toArray(children).map((child, index) => createElement("bisel-part", { key: child?.key ?? index }, child)) : children === " " || (Array.isArray(children) && !children.length) ? createElement("wbr") : children;
    if (typeof children === "function") given.drawContent = drawings.data(children, "children");
    const rest = {};
    for (const prop in given) rest[prop] = given[prop];
    return createElement(entry.tag, { ref: host, class: className, style, suppressHydrationWarning: true, ...rest }, inside, parts,
      [...drawings.portals].map(([box, content]) => createPortal(content, box, String(box.portal))));
  }
  Adapted.displayName = name;
  return Adapted;
}
