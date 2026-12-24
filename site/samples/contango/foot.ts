/* What's pressed is at the foot of the page: on a phone nearly all of it, at a desk the day. What pops up there stands above it, and not on what a hand is on its way to. */
const feet = new Set<Element>();
let watch: ResizeObserver | undefined;

function measure() {
  const top = Math.min(...[...feet].map((each) => each.getBoundingClientRect().top));
  document.documentElement.style.setProperty("--bisel-bar-space", `${Math.max(0, Math.round(innerHeight - top) - 4)}px`);
}

/** A `ref` for whatever is pressed down there. The highest one there is counts. */
export function foot(element: HTMLElement | null) {
  if (!element) return;
  watch ??= new ResizeObserver(measure);
  if (!feet.size) watch.observe(document.documentElement);
  feet.add(element);
  watch.observe(element);
  return () => {
    feet.delete(element);
    watch!.unobserve(element);
    if (feet.size) return measure();
    watch!.disconnect();
    document.documentElement.style.removeProperty("--bisel-bar-space");
  };
}
