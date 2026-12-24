/** How long the light takes to come round again, in milliseconds. waiting.css has the same. */
const ROUND = 2400;
/** How far the light, which leans, is behind at each pixel further down: the tangent of ten degrees. */
const LEAN = 0.176;
let observer: IntersectionObserver | null = null;

/**
 * One light passes over everything that's loading, as if it were all cut from
 * the same sheet. Each piece has its own strip of it, which the graphics card
 * moves while the page is busy; this says where on the page the piece stands,
 * and how far the light has got. Out of view there's no light at all. Asked of
 * an observer, neither costs the page a layout.
 */
export function underLight(element: HTMLElement | null) {
  if (!element) return;
  observer ??= new IntersectionObserver((entries) => {
    const late = `${-Math.round(performance.now() % ROUND)}ms`;
    for (const { target, isIntersecting, boundingClientRect: box } of entries) {
      target.toggleAttribute("data-away", !isIntersecting);
      if (!isIntersecting) continue;
      const { style } = target as HTMLElement;
      style.setProperty("--x", `${Math.round(box.x + (box.y - innerHeight / 2) * LEAN)}px`);
      style.setProperty("--late", late);
    }
  });
  observer.observe(element);
  return () => observer!.unobserve(element);
}
