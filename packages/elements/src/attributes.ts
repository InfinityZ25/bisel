/*
 * What an element's attributes say. Those of the component become props, by
 * the kind of each. The rest belong to the native element in it: they're given
 * to that, and the few that would be said twice, or to nobody, are taken off
 * the one round it.
 */
import type { Kind } from "./meta.js";

const YES = new Set("disabled required readonly checked multiple autofocus inert novalidate formnovalidate reversed loop muted controls open default".split(" "));
/** What a component reads by React's name, when HTML's is another. */
const NAMES: Record<string, string> = { readonly: "readOnly", autofocus: "autoFocus", tabindex: "tabIndex", maxlength: "maxLength", minlength: "minLength", autocomplete: "autoComplete", inputmode: "inputMode", enterkeyhint: "enterKeyHint", novalidate: "noValidate", formaction: "formAction", spellcheck: "spellCheck" };

/** Stays on the element, and says nothing to the component. Vue and Svelte mark theirs with data-v- and data-s-, and their styles have to reach what's drawn. */
export const STAYS = /^(?:id|slot|is|listens|hidden|dir|lang|class|style|part|exportparts|on.*|data-(?!v-|s-|autofocus|dialog).*)$/;
/** On an element that isn't really there these would say something twice, or to nobody. */
export const TAKEN = /^(?:title|role|tabindex|autofocus|accesskey|aria-.*|data-v-.*|data-s-.*|data-autofocus)$/;
/** What a page may only say of one element. */
export const SAID_ONCE = /^(?:role|tabindex|aria-.*)$/i;
/** Those of them that JavaScript also sets by a property, such as ariaLabel. The browser has to tell of these, or nobody would. */
export const REFLECTED = "title role tabindex accesskey autofocus aria-label aria-description aria-current aria-expanded aria-haspopup aria-hidden aria-pressed aria-disabled aria-invalid aria-live aria-busy".split(" ");

/** The prop of the native element that an attribute stands for. */
export const native = (name: string, value: string | null): [string, unknown] => [NAMES[name] ?? name, value === null ? undefined : YES.has(name) ? value !== "false" : value];

function json(value: string, prop: string) {
  try {
    return JSON.parse(value);
  } catch {
    console.warn(`Bisel: "${prop}" isn't JSON. A framework that drew before the elements were defined writes an object out as words, so define them first, or give it as a property.`);
  }
}

/** From markup, a format is what Intl.NumberFormat takes. No other function can be written there. */
function format(value: string, prop: string) {
  if (!/format/i.test(prop)) return undefined;
  const { locale, ...options } = json(value, prop) ?? {};
  const { format } = new Intl.NumberFormat(locale, options);
  return (number: number) => format(number);
}

function guess(value: string) {
  if (value === "true" || value === "") return true;
  if (value === "false") return false;
  return Number.isNaN(Number(value)) ? value : Number(value);
}

/** What an attribute says, as the prop would have it. */
export function read(kind: Kind, value: string, prop: string): unknown {
  if (kind === "string" || kind === "node") return value;
  if (kind === "boolean") return value !== "false";
  if (kind === "number") return value === "" ? undefined : Number(value);
  if (kind === "mixed") return guess(value);
  if (kind === "function") return format(value, prop);
  return json(value, prop);
}
