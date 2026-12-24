/** What's said in it, without its buttons, or what is only drawn. */
export function wordsOf(element: Element | null | undefined) {
  if (!element) return "";
  const words: string[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.trim();
    if (text && !walker.currentNode.parentElement?.closest("[aria-hidden=true], [data-leave], button")) words.push(text);
  }
  return words.join(" ");
}
