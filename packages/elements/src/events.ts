/*
 * What an element says. onCheckedChange is heard as checked-change: an event
 * that doesn't bubble, with the new value in detail. preventDefault() keeps
 * the old one.
 */
import { DRAWN, inBrowser } from "./browser.js";
import { own } from "./drawable.js";
import type { Host } from "./host.js";
import { eventName } from "./meta.js";

// Not every server has them.
const Said = (globalThis.CustomEvent ?? class {}) as typeof CustomEvent;

/**
 * An event of an element of Bisel's. detail is the value, or what happened. A
 * component's function may be told more than one thing: args has them all. And
 * a few want an answer: a form its errors, a button when it's done. Whoever
 * hears it writes that in answer.
 */
export class BiselEvent<Detail = unknown> extends Said<Detail> {
  answer: unknown;
  constructor(type: string, readonly args: unknown[], detail: Detail) {
    super(type, { detail, cancelable: true });
  }
}

/** Something happened. A value it holds is already the new one when it's heard of, and goes back if whoever hears it says no. */
export function say(host: Host, prop: string, args: unknown[]) {
  args = args.map(own);
  const { meta } = host.constructor as typeof Host;
  const value = meta.goes[prop];
  const native = value !== undefined && value === meta.native;
  // Given a value it's the page's to hold, and the element does for it. Not given one, the component holds its own.
  const held = value === undefined || native ? null : value in host._given || meta.needsTwo?.includes(value) ? host._given : (host._own ??= {});
  const before = held?.[value];
  // A dialog that says it's closed says no more than that.
  if (held) held[value] = prop === "onClose" ? false : args[0];
  const event = new BiselEvent(eventName(prop), args, args.length > 1 && value === undefined ? args : args[0]);
  if (!host.dispatchEvent(event) && value !== undefined) {
    if (native) (host._control as unknown as Record<string, unknown>)[value] = !args[0];
    else if (before === undefined) delete held![value];
    else held![value] = before;
  }
  if (held && held === host._given) host._later();
  return event.answer;
}

/*
 * A button that's busy isn't pressed, and React's onClick isn't told. The
 * page's listeners are on the element round it, and may have been there before
 * it was one of ours, so the press is stopped where it's off, once the
 * component has seen it. One listener for the page, before it gets to any of
 * them.
 */
const stop = (event: Event) => event.stopPropagation();
if (inBrowser) document.addEventListener("click", (event) => {
  const off = (event.target as Element).closest?.("[aria-disabled=true]");
  // One of ours, and not something of the page's that's inside one.
  if (!off?.closest(`bisel-slot, [${DRAWN}]`)?.hasAttribute(DRAWN)) return;
  event.preventDefault();
  off.addEventListener("click", stop, { once: true });
}, true);

/* A form of ours says submit itself, once what's in it is right. The browser's own would be heard as well, and before. */
if (inBrowser) document.addEventListener("submit", (event) => {
  const form = event.target as Element;
  if (form.parentElement?.localName === "bisel-form") form.addEventListener("submit", stop, { once: true });
}, true);
