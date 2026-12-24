/** The click that follows a drag isn't one. Call it as the drag ends, and if a click comes right after, nothing hears of it. After a finger it can take a moment: say how many milliseconds. */
export function swallowClick(within = 0) {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => removeEventListener("click", swallow, true), within);
}
