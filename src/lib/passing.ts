/** The nearest thing both of them are in, which is what a browser says was clicked. */
function shared(one: Element, other: Element): Element | null {
  let element: Element | null = one;
  while (element && !element.contains(other)) element = element.parentElement;
  return element;
}

/**
 * While one picture of the page turns into the next, the browser has only the
 * picture: whatever is pressed, it's the page that hears of it. So a press ends
 * it there and then, and goes to what it was meant for.
 */
function pressThrough(transition: ViewTransition): void {
  const root = document.documentElement;
  const listening = new AbortController();
  const stop = () => listening.abort();
  let meant: Element | null = null;
  addEventListener(
    "pointerdown",
    (event) => {
      if (event.target !== root) return;
      transition.skipTransition();
      meant = document.elementFromPoint(event.clientX, event.clientY);
      if (!meant || meant === root) return;
      event.stopImmediatePropagation();
      meant.dispatchEvent(new PointerEvent("pointerdown", event));
    },
    { capture: true, signal: listening.signal },
  );
  // The click comes when it's let go, and it still belongs to the page. With a finger it may already have found its own way.
  addEventListener(
    "click",
    (event) => {
      const under = event.target === root && document.elementFromPoint(event.clientX, event.clientY);
      const target = under && meant && shared(meant, under);
      meant = null;
      if (!target || target === root) return;
      event.stopImmediatePropagation();
      target.closest<HTMLElement>("input, textarea, select, [contenteditable]")?.focus({ preventScroll: true });
      target.dispatchEvent(new MouseEvent("click", event));
    },
    { capture: true, signal: listening.signal },
  );
  // Over, or ended by another one, or by the window being turned: none of those is anybody's mistake.
  transition.ready.catch(() => {});
  const over = () => (meant ? addEventListener("click", () => setTimeout(stop), { once: true, capture: true }) : stop());
  transition.finished.then(over, over);
}

/**
 * Makes a change with the page as a picture before and after it, for the
 * browser to turn one into the other. The change comes first and the sight
 * second: if the browser hasn't taken its picture in this time, and Safari's
 * engine has been seen to wait for it without end, the change is simply made.
 */
export function pictured(change: () => void): ViewTransition {
  let made = false;
  const once = () => {
    if (made) return;
    made = true;
    change();
  };
  const transition = document.startViewTransition(once);
  const late = setTimeout(() => {
    once();
    transition.skipTransition();
  }, 400);
  const begun = () => clearTimeout(late);
  transition.updateCallbackDone.then(begun, begun);
  pressThrough(transition);
  return transition;
}
