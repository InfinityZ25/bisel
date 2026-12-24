/**
 * A soft light along the line that was hit. It has to be asked for while the
 * line is still there: a moment later it's a trade, and no longer an order.
 */
export function hitLine(frame: HTMLElement | null, line: string, side: number) {
  const tag = frame?.querySelector<HTMLElement>(`[data-line="${CSS.escape(line)}"]`);
  const plot = frame?.querySelector<HTMLElement>(".bisel-market-plot");
  if (!tag || !plot) return;
  const [box, within] = [tag.getBoundingClientRect(), plot.getBoundingClientRect()];
  const light = document.createElement("i");
  light.className = "contango-hit";
  light.setAttribute("aria-hidden", "true");
  light.dataset.side = side > 0 ? "up" : "down";
  light.style.top = `${box.top + box.height / 2 - within.top}px`;
  light.style.right = `${within.right - box.left}px`;
  plot.append(light);
  light.addEventListener("animationend", () => light.remove());
  // Where nothing moves, nothing ends either.
  setTimeout(() => light.remove(), 1600);
}
