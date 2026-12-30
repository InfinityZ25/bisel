/* Makes an element of a component. */
import { REFLECTED } from "./attributes.js";
import { inBrowser } from "./browser.js";
import { Part } from "./children.js";
import { lend, setValue, valueOf } from "./forms.js";
import { Host, type Props } from "./host.js";
import { describe, kebab, type Extra, type Kind, type Meta, type Spec } from "./meta.js";

export type Override = Extra & {
  adapt?: (props: Props, host: Host) => Props;
  /** What an element of this one can do that no other can. */
  methods?: Record<string, (this: Host & Props) => void>;
};

/** Whether someone else's elements are on the page has been said. Once is enough for all of them. */
let warned = false;

/**
 * Imported twice, by two packages or in two versions, the first one stays: a
 * browser can't take a definition back. The page works, but the two know
 * nothing of each other's open panels, so whoever made it is told.
 */
function taken(tag: string) {
  if (!customElements.get(tag)) return false;
  if (!warned) console.warn(`Bisel: <${tag}> is defined already, so this page has @bisel/elements twice, or another package's. The first one stays.`);
  warned = true;
  return true;
}

/** Answers with the class, for whoever asks what something is an instance of, or makes one of its own out of it. On a server that's only a name. */
export function define(Component: typeof Host.Component, spec: Spec, { adapt, methods, ...extra }: Override = {}): CustomElementConstructor {
  if (!inBrowser) return Host;
  if (taken(spec.tag)) return customElements.get(spec.tag)!;
  const meta = describe(spec, extra);
  class Element extends Host {
    static override meta = meta;
    static override Component = Component;
    static override adapt = adapt;
    static observedAttributes = [...new Set(["class", "style", "id", ...(meta.rest ? REFLECTED : []), ...Object.keys(meta.attrs)])];
  }
  const { prototype } = Element;
  for (const name in meta.props) {
    if (meta.props[name] === "event") continue;
    const property = propertyOf(name, meta);
    Object.defineProperty(prototype, name, { ...property, enumerable: true });
    // Vue looks for a property by the name that's written, and row-id has to find one too, or it would write a function out as an attribute.
    if (kebab(name) !== name) Object.defineProperty(prototype, kebab(name), property);
  }
  lend(prototype, meta);
  Object.defineProperties(prototype, Object.getOwnPropertyDescriptors(methods ?? {}));
  customElements.define(spec.tag, Element);
  return Element;
}

function propertyOf(name: string, meta: Meta): PropertyDescriptor & ThisType<Host> {
  const kind = meta.props[name];
  // id is already observed. Keep its reflection, including the spelling of numeric ids.
  if (name === "id") return Object.getOwnPropertyDescriptor(Element.prototype, "id")!;
  if (name === meta.native) return {
    configurable: true,
    get() { return valueOf(this, meta); },
    set(value) { setValue(this, meta, value); },
  };
  return {
    configurable: true,
    get() {
      // A prop can take a picture or a depth without hiding a DOM method from the page.
      if (name === "before" || name === "after" || name === "focus" || name === "blur") return Host.prototype[name];
      const value = this._given[name] ?? this._own?.[name];
      if (name === "title" || name === "role") return value instanceof Node ? value.textContent ?? "" : value == null ? (name === "role" ? null : "") : String(value);
      return value ?? (kind === "boolean" ? false : undefined);
    },
    set(value) {
      value = as(kind, value);
      if (Object.is(this._given[name], value)) return;
      if (value === undefined) delete this._given[name];
      else this._given[name] = value;
      this._later();
    },
  };
}

/** What's given to a property, as the component would have it. A framework may write a yes as the empty string. */
function as(kind: Kind, value: unknown) {
  // For data nothing at all can be an answer: no row, no date.
  if (value === undefined || (value === null && !kind.startsWith("data"))) return undefined;
  if (kind === "boolean") return value === "" || (Boolean(value) && value !== "false");
  return kind === "number" ? Number(value) : value;
}

if (inBrowser && !taken("bisel-part")) customElements.define("bisel-part", Part);
