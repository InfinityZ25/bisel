/** A colour of the theme's as light: as much of each as it takes to make it, the most of them all of it. */
export function lightOf(element: HTMLElement, name: string, most: number): [number, number, number] {
  const probe = Object.assign(document.createElement("span"), { hidden: true });
  probe.style.color = `var(${name})`;
  element.append(probe);
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  pen.fillRect(0, 0, 1, 1);
  const parts = [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((value) => (value / 255) ** 2.2);
  const top = Math.max(...parts, 0.01);
  // Lit, a colour is deeper than it is on paper.
  return parts.map((value) => (value / top) ** 1.2 * most) as [number, number, number];
}
