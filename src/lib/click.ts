/** The click that follows a drag isn't one. Call it as the drag ends, and if a click comes right after, nothing hears of it. After a finger it can take a moment: say how many milliseconds. */
export function swallowClick(within = 0) {
  const waiting = new AbortController();
  const stop = () => waiting.abort();
  const options = { capture: true, signal: waiting.signal };
  addEventListener(
    "click",
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      stop();
    },
    options,
  );
  // The next press is another matter, and its click is its own.
  addEventListener("pointerdown", stop, options);
  setTimeout(stop, within);
}
