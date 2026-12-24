/*
 * The room may be lying on its side, on a phone that's held upright and can't be
 * told to turn. Whatever asks where a hand is asks here, and is answered as
 * somebody looking at the room would say it.
 */

/** A quarter of a turn, or none. Said by the styles, which know what shape the page is. */
export const isTurned = (element: Element) => getComputedStyle(element.closest(".noct-lies") ?? element).rotate === "90deg";

/** Where a hand is on something, from its own top left corner, and how large that is. */
export function handOn(element: Element, { clientX, clientY }: { clientX: number; clientY: number }) {
  const box = element.getBoundingClientRect();
  return isTurned(element) ? { x: clientY - box.top, y: box.right - clientX, width: box.height, height: box.width } : { x: clientX - box.left, y: clientY - box.top, width: box.width, height: box.height };
}

/** Takes something from how it stood on the page a moment ago to how it stands now, turning if it has been turned. */
export function settleFrom(element: HTMLElement, was: { box: DOMRect; wide: number; turned: boolean }) {
  const now = element.getBoundingClientRect();
  const turned = isTurned(element);
  const middle = (box: DOMRect) => [box.left + box.width / 2, box.top + box.height / 2];
  const [[fromX, fromY], [toX, toY]] = [middle(was.box), middle(now)];
  const [x, y] = turned ? [fromY - toY, toX - fromX] : [fromX - toX, fromY - toY];
  const angle = Number(was.turned) * 90 - Number(turned) * 90;
  element.animate([{ transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${was.wide / element.offsetWidth})` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
}
export const standing = (element: HTMLElement) => ({ box: element.getBoundingClientRect(), wide: element.offsetWidth, turned: isTurned(element) });
