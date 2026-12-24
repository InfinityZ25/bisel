/*
 * A chart over the whole window. It stays where it is in the page and in
 * React, and only comes over everything else: moved to another place it would
 * lose its canvases, what it had focused and whatever is held in it.
 */

/** Lets nothing of an element be reached. A dialog still can: one that's asked for from here is meant to come over it. */
function quiet(element: Element, held: HTMLElement[]) {
  if (!(element instanceof HTMLElement) || element.inert || element instanceof HTMLDialogElement) return;
  if (element.querySelector("dialog")) return void [...element.children].forEach((child) => quiet(child, held));
  element.inert = true;
  held.push(element);
}

/** Puts an element over the page, and the page out of reach. Gives back what undoes it. */
export function fillWindow(element: HTMLElement): () => void {
  const held: HTMLElement[] = [];
  for (let at: Element = element; at !== document.body && at.parentElement; at = at.parentElement) for (const beside of at.parentElement.children) if (beside !== at) quiet(beside, held);
  element.popover = "manual";
  element.showPopover();
  return () => {
    for (const each of held) each.inert = false;
    if (element.matches(":popover-open")) element.hidePopover();
    element.popover = null;
  };
}
