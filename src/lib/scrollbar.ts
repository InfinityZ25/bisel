/**
 * What covers the page keeps it from scrolling (dialog.css), and its scrollbar
 * goes. Where that took room, the room is kept so that nothing moves
 * (scrollbar-gutter), and Chrome would also make room for one that never was
 * there. So this is said before anything opens.
 */
export function mindScrollbar() {
  const root = document.documentElement;
  // Under something that's open already it has gone, and what was found then still holds.
  if (getComputedStyle(root).overflowY !== "hidden") root.toggleAttribute("data-bisel-scrollbar", innerWidth - root.clientWidth > 2);
}

/** What covers the page now, one over another, and whether it's the whole window. */
const covers = new Map<Element, "" | "window">();
const say = () => {
  const root = document.documentElement;
  if (covers.size) root.setAttribute("data-bisel-covered", [...covers.values()].find(Boolean) ?? "");
  else root.removeAttribute("data-bisel-covered");
};
/**
 * Holds the page still under something, until `uncover`. It's said to the page
 * here because a stylesheet can only find out with :has(), and one of those on
 * `html` has Chrome look for it in everything that's added or changed anywhere.
 */
export function cover(element: Element, how: "" | "window" = "") {
  covers.set(element, how);
  say();
}
export function uncover(element: Element) {
  if (covers.delete(element)) say();
}
