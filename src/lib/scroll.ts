/** What scrolls an element: the nearest thing around it that can, itself included, or the page. */
export function scrollerOf(element: HTMLElement, across = false): HTMLElement {
  for (let at: HTMLElement | null = element; at && at !== document.body; at = at.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(at);
    if (/auto|scroll/.test(across ? overflowX : overflowY) && (across ? at.scrollWidth > at.clientWidth : at.scrollHeight > at.clientHeight)) return at;
  }
  return document.scrollingElement as HTMLElement;
}
