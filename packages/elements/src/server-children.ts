/*
 * The page's half of server-draw.ts. An element that a server drew doesn't
 * draw itself anew: it takes up what's there, and Preact goes over that and
 * puts right what isn't as it would have it. So nothing moves, a field that's
 * being typed in stays one, what was scrolled stays where it was, and a
 * framework that comes next finds the children it wrote, in their order.
 */
import { boxes, Part, type Place } from "./children.js";
import type { Host } from "./host.js";
import { OF } from "./server-marks.js";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const CONTROL = /^(?:input|textarea|select)$/;
/** What it has in it now, if that isn't what it came with: someone was quicker than the script. */
function changed(control: Control) {
  if (control instanceof HTMLSelectElement) {
    // Without a choice that says it's the one, it's the first.
    const first = [...control.options].findLast((option) => option.defaultSelected) ?? control.options[0];
    return first && !first.selected ? control.value : undefined;
  }
  if (control.type === "checkbox" || control.type === "radio") {
    const { checked, defaultChecked } = control as HTMLInputElement;
    return checked === defaultChecked ? undefined : checked;
  }
  return control.type === "file" || control.value === control.defaultValue ? undefined : control.value;
}

/** Lets a component know of that as if it was done now. One that leaves its value to the browser has it still, and hears nothing. */
function again(control: Control, said: string | boolean) {
  const key = typeof said === "boolean" ? "checked" : "value";
  const it = control as unknown as Record<string, unknown>;
  if (!control.isConnected || it[key] === said) return;
  it[key] = said;
  control.dispatchEvent(new Event(key === "checked" || control instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

/** Goes through what's an element's own, and not into its slots: what's there is the page's, or another's. */
function look(node: Element, slots: Element[], controls: Control[]) {
  if (node.localName === "bisel-slot") return void slots.push(node);
  if (CONTROL.test(node.localName)) controls.push(node as Control);
  for (const child of node.children) look(child, slots, controls);
}

/**
 * Finds the children of an element that came drawn, for its place and for
 * those of its parts, and leaves what's drawn as it is. Answers with what
 * there's to do once it has been drawn over. A copy of a page has no marks, and
 * goes by the names of its slots.
 */
export function takeUp(host: Host, words: string, place: Place, pieces: string[] = []) {
  const slots: Element[] = [];
  const controls: Control[] = [];
  let kept: HTMLTemplateElement | undefined;
  // What's drawn, and not what an element says are its children.
  for (const node of host.childNodes) {
    if (!(node instanceof Element)) continue;
    if (node.localName === "template" && node.hasAttribute(OF)) kept = node as HTMLTemplateElement;
    else look(node, slots, controls);
  }

  // A component that shows a thing twice has a second slot for it, without a mark: that one is filled again from the first.
  const marked = slots.some((slot) => slot.hasAttribute(OF));
  const all = slots.find((slot) => (marked ? slot.getAttribute(OF) === "0" : !slot.hasAttribute("name")));
  if (kept) {
    place.fill(kept.content);
    // In there they were nobody's. Now a framework may ask one of them what it can do.
    customElements.upgrade(place.lot);
    kept.remove();
  } else if (all) place.take(all);
  else if (words) place.lot.append(words);

  const parts: (Element | undefined)[] = [...place.at.children].filter((child) => child.localName === "bisel-part" || pieces.includes(child.localName));
  for (const slot of slots) {
    const at = marked ? Number(slot.getAttribute(OF) ?? 0) - 1 : parts.findIndex((each) => slot.hasAttribute("name") && each?.slot === slot.getAttribute("name"));
    const [part] = at < 0 ? [] : parts.splice(at, 1, undefined);
    if (!part) continue;
    customElements.upgrade(part);
    if (part instanceof Part) part._give(host).take(slot);
    // A piece of this one hasn't begun yet, and takes in its children by itself.
    else part.append(...slot.childNodes);
  }

  const done = controls.flatMap((control) => {
    const said = changed(control);
    return said === undefined ? [] : [() => again(control, said)];
  });
  return () => {
    for (const each of done) each();
    // Those that were here first were drawn without knowing what they're in.
    for (const slot of slots) for (const each of slot.querySelectorAll<Host>("[data-bisel]")) {
      if (each._root && boxes.get(each.parentElement!.closest("bisel-slot")!) !== each._under) each.connectedCallback();
    }
  };
}
