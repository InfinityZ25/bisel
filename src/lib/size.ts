type Read = () => void | (() => void);

/** Everything on the page that's being watched. One observer for all of it costs far less than one each. */
const readers = new WeakMap<Element, Set<Read>>();
let observer: ResizeObserver | null = null;

function tell(entries: ResizeObserverEntry[]) {
  const due = new Set<Read>();
  for (const { target } of entries) readers.get(target)?.forEach((read) => due.add(read));
  // All reads, then all writes: a hundred of them ask the browser for one layout, not a hundred.
  const writes: (() => void)[] = [];
  const attempt = <T,>(work: () => T) => {
    try {
      return work();
    } catch (error) {
      reportError(error);
    }
  };
  for (const read of due) {
    const write = attempt(read);
    if (write) writes.push(write);
  }
  for (const write of writes) attempt(write);
}

/**
 * Calls `read` when any of the elements has changed size, and once at the start:
 * after the browser has laid the page out and before it draws it, so measuring
 * then costs nothing. What it wants to change goes in the function it returns.
 * Something that takes no room, such as a panel that's hidden, is told of once
 * it does.
 */
export function onSize(elements: Iterable<Element>, read: Read): () => void {
  observer ??= new ResizeObserver(tell);
  const watched = [...elements];
  for (const element of watched) {
    const known = readers.get(element);
    if (known) {
      known.add(read);
      // Observing it again is what tells the newcomer how big it is.
      observer.unobserve(element);
    } else readers.set(element, new Set([read]));
    observer.observe(element);
  }
  return () => {
    for (const element of watched) {
      const known = readers.get(element);
      if (!known?.delete(read) || known.size) continue;
      readers.delete(element);
      observer!.unobserve(element);
    }
  };
}
