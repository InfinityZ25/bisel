/*
 * What Bisel's components find when they ask for React: Preact, with what it
 * does differently put right. This Preact is the package's own, and an app
 * that has one too never meets it, so what's changed here is changed for
 * nobody else.
 */
import { options, type VNode } from "preact";
import { flushSync as flush } from "preact/compat";
import { useState } from "preact/hooks";

// @ts-expect-error Its types say it exports one thing. The module has them all by name.
export * from "preact/compat";

let ids = 0;
/** Preact counts ids from the root of each tree, and here every element is a root: they'd all be the same. */
export const useId = () => useState(() => `b${(ids++).toString(36)}`)[0];

let settle = () => {};
/** The elements say how to draw at once whichever of them are waiting to be. */
export const onFlush = (how: () => void) => void (settle = how);
/** A component that asks for this measures right after. The page round it may have answered with new props, which are drawn too. */
export const flushSync = <T>(change: () => T): T => flush(() => {
  const answer = change();
  settle();
  return answer;
});

/*
 * React runs the effects of a press at once; Preact leaves them all for after
 * the next frame. A dialog that opens from an effect would come a frame late,
 * and one that's shut and opened again quickly would mix the two up.
 */
const PRESSES = /^(?:click|dblclick|key|pointer(?:down|up)|mouse(?:down|up)|touch(?:start|end)|input|change|submit|reset|focus|blur|close|cancel|toggle|contextmenu|drop)/;
let hurry = false;
/** Draws what's waiting now, and what follows from it before anything else happens: for show() and close(). */
export function atOnce() {
  hurry = true;
  settle();
  hurry = false;
}
/** A page that isn't shown has no frames. Its effects wait this long at most. */
const UNSEEN_MS = 100;
options.requestAnimationFrame = (run) => {
  if (hurry || PRESSES.test(globalThis.event?.type ?? "")) return void queueMicrotask(run);
  const go = () => {
    clearTimeout(late);
    cancelAnimationFrame(frame);
    setTimeout(run);
  };
  const late = setTimeout(go, UNSEEN_MS);
  const frame = requestAnimationFrame(go);
};

/*
 * React holds a controlled field to its value: what a hand did to it that the
 * component didn't take is undone. A lever's gate and a code's boxes count on
 * it. Preact only writes a value when it draws, and with nothing changed it
 * doesn't.
 */
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const fields = new WeakMap<EventTarget, { value?: unknown; checked?: boolean }>();
const { diffed, event: heard } = options;
options.diffed = (vnode) => {
  diffed?.(vnode);
  // __e is what a published Preact calls the element it drew, for its own tools and for nobody to change.
  const { type, props, __e: element } = vnode as VNode & { __e?: Element };
  if (element && (type === "input" || type === "textarea" || type === "select")) fields.set(element, props as { value?: unknown; checked?: boolean });
};
options.event = (event: Event) => {
  const field = event.currentTarget as Field;
  if ((event.type === "input" || event.type === "change") && fields.has(field)) {
    // Once whatever it led to has been drawn: in here, and in the element round it.
    let turns = 3;
    const hold = () => {
      if (turns--) return queueMicrotask(hold);
      const { value, checked } = fields.get(field)!;
      if (checked != null && "checked" in field && field.checked !== checked) field.checked = checked;
      if (value != null && !/^(?:checkbox|radio|file)$/.test(field.type) && field.value !== String(value)) field.value = String(value);
    };
    queueMicrotask(hold);
  }
  return heard ? heard(event) : event;
};
