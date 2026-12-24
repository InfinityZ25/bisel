/**
 * A caller's handler and the component's own, in that order. preventDefault in
 * the caller's keeps the component from doing its part, as it does with the
 * browser's.
 */
export const both =
  <E extends { defaultPrevented: boolean }>(theirs: ((event: E) => void) | undefined, ours: (event: E) => void) =>
  (event: E) => {
    theirs?.(event);
    if (!event.defaultPrevented) ours(event);
  };

/** Whether a control can't be used: it's disabled, or a fieldset around it is. The styles ask the same with `:is([data-disabled], fieldset:disabled *)`. */
export const isOff = (element: Element | null | undefined) => Boolean(element?.matches(":disabled, [data-disabled], fieldset:disabled *"));
