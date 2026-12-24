const PRESSABLE = "a[href], button:not(:disabled), input:not([type=hidden], :disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']";

/**
 * Remembers what stands round an element, for when it isn't there any more:
 * the row whose menu asked to delete it, say. What it gives back moves the
 * focus to the nearest thing left, if nothing else has it.
 */
export function wayBack(from: Element | null): () => void {
  const round: (Element | null)[] = [];
  for (let at = from; at && at !== document.body; at = at.parentElement) round.push(at.nextElementSibling, at.previousElementSibling, at.parentElement);
  return () => {
    if (!from || from.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    for (const near of round) {
      if (!near?.isConnected || near === document.body) continue;
      const next = [near, ...near.querySelectorAll(PRESSABLE)].find((each): each is HTMLElement => each instanceof HTMLElement && each.matches(PRESSABLE) && each.checkVisibility());
      if (next) return next.focus({ preventScroll: true });
    }
  };
}
