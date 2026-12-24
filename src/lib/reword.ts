/**
 * Other words in an element that holds nothing else. The text itself changes:
 * another in its place would have the browser look at every :has() on the page
 * again, which for figures that change all the time is most of what they cost.
 */
export function reword(element: Element, words: string) {
  const text = element.firstChild;
  if (text instanceof Text && !text.nextSibling) text.data = words;
  else element.textContent = words;
}
