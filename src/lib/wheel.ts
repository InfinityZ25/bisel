/*
 * Where the scrolling under way began. A page being scrolled passes many things
 * under the pointer, and none of them may take the wheel from it: a control
 * only answers a movement that started on it.
 */
let began: EventTarget | null = null;
let latest = Number.NEGATIVE_INFINITY;

/** Longer than this without an event, and the next one is a new movement. */
export const WHEEL_REST = 180;

if (typeof document !== "undefined") {
  document.addEventListener(
    "wheel",
    (event) => {
      if (event.timeStamp - latest > WHEEL_REST) began = event.target;
      latest = event.timeStamp;
    },
    { capture: true, passive: true },
  );
}

export const wheelBeganIn = (element: Element | null) => began instanceof Node && Boolean(element?.contains(began));

/** The distance of a wheel event in pixels; some mice count in lines. */
export const wheelDistance = (event: WheelEvent) => event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
