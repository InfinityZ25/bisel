/*
 * The native control in an element. It's in the page and not in a shadow, so
 * forms, labels, autofill and screen readers deal with the real thing. A
 * component that leaves its value to the browser has it there and nowhere
 * else, and what the control can say and do the element can too.
 */
import type { Host } from "./host.js";
import type { Meta } from "./meta.js";

type Loose = Record<string, unknown>;
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isList = (control: Element): control is HTMLSelectElement => control.localName === "select";

/** As it leaves the page: drawn again, it's to have in it what it had. */
export function keepValue(host: Host) {
  const { native } = (host.constructor as typeof Host).meta;
  if (native && host._control) host._kept = (host._control as unknown as Loose)[native];
}

/** Drawn, it takes the value that was asked for before there was a control. */
export function restoreValue(host: Host) {
  const { native } = (host.constructor as typeof Host).meta;
  const control = host._control as Control | null;
  if (!native || !control) return;
  if (!isList(control)) {
    if (host._kept !== undefined) (control as unknown as Loose)[native] = host._kept;
    host._kept = undefined;
    return;
  }
  // A list is told which one before it has its choices, and again when they're others. So what was asked for is kept, or what someone chose since.
  control.onchange ??= () => void (host._kept = control.value);
  const choices = Array.from(control.options, (option) => option.value).join("\n");
  if (offered.get(control) === choices) return;
  offered.set(control, choices);
  const first = host._given.value;
  // Where a form's reset goes back to.
  if (first !== undefined) for (const option of control.options) option.defaultSelected = option.value === first;
  const value = host._kept ?? first;
  if (value !== undefined && control.value !== value) control.value = value as string;
}
/** What each list had to choose from when it was last told. A form that's reset changes the choice and not these. */
const offered = new WeakMap<HTMLSelectElement, string>();

export function valueOf(host: Host, meta: Meta) {
  const native = meta.native!;
  if (host._control) return (host._control as unknown as Loose)[native];
  return host._kept ?? host._given[native] ?? (native === "checked" ? false : "");
}
export function setValue(host: Host, meta: Meta, value: unknown) {
  const native = meta.native!;
  const control = host._control;
  const next = native === "checked" ? Boolean(value) : (value ?? "");
  if (control) (control as unknown as Loose)[native] = next;
  if (!control || isList(control)) host._kept = next;
}

/**
 * The element keeps its id, so a label for it is sent on to the control in it.
 * A Field has seen to its own.
 */
export function idOfControl(host: Host) {
  if (!host.id || host.closest("bisel-field")) return undefined;
  // In a shadow of someone else's, ids and labels are that shadow's own.
  const label = (host.getRootNode() as ParentNode).querySelector<HTMLLabelElement>(`label[for="${CSS.escape(host.id)}"], label[for="${CSS.escape(host.id)}-control"]`);
  if (label) host._labelled = label.htmlFor = `${host.id}-control`;
  return host._labelled;
}

const SAYS = ["value", "checked", "validity", "validationMessage", "willValidate", "form", "files", "selectionStart", "selectionEnd", "indeterminate"];
const DOES = ["checkValidity", "reportValidity", "setCustomValidity", "select", "setSelectionRange", "showPicker"];
/** Attributes with a property of the same name, on a native one. Some are there or not, and some have words. */
const FLAGS = ["disabled", "required", "readOnly", "multiple"];
const WORDS = ["name", "type", "placeholder", "min", "max", "step", "pattern"];

/** Gives a class what its control has: properties, functions, and those of a component's own handle. */
export function lend(prototype: Host, { control, element, handle = [], props }: Meta) {
  const add = (names: string[], as: (name: string) => PropertyDescriptor) => {
    for (const name of names) if (!(name in props)) Object.defineProperty(prototype, name, { configurable: true, ...as(name) });
  };
  if (control || element === "HTMLButtonElement") {
    add(FLAGS, (name) => ({
      enumerable: true,
      get(this: Host) { return this.hasAttribute(name) && this.getAttribute(name) !== "false"; },
      set(this: Host, value) { this.toggleAttribute(name, value === "" || (Boolean(value) && value !== "false")); },
    }));
    add(WORDS, (name) => ({
      enumerable: true,
      get(this: Host) { return this.getAttribute(name) ?? ""; },
      set(this: Host, value) { if (value == null) this.removeAttribute(name); else this.setAttribute(name, value); },
    }));
  }
  if (control) add(SAYS, (name) => ({
    get(this: Host) { return (this._control as unknown as Loose | null)?.[name]; },
    set(this: Host, value) { if (this._control) (this._control as unknown as Loose)[name] = value; },
  }));
  const acts = (names: string[], of: (host: Host) => object | null) => add(names, (name) => ({
    value(this: Host, ...args: unknown[]) {
      const it = of(this) as Record<string, (...args: unknown[]) => unknown> | null;
      return it?.[name](...args);
    },
  }));
  if (control) acts(DOES, (host) => host._control);
  acts(handle, (host) => host._handle);
}
