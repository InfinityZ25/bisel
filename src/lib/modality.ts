/*
 * Whether the latest interaction came from the keyboard. Something opened or
 * closed from the keyboard is repeated many times a day, and motion would only
 * make it feel slow, so it appears and goes at once. The listeners capture, so
 * they run before the handlers that open or close.
 */
let keyboard = false;

if (typeof document !== "undefined") {
  const pointer = (event: Event) => {
    if (event.isTrusted) keyboard = false;
  };
  document.addEventListener("keydown", (event) => { if (event.isTrusted) keyboard = true; }, true);
  document.addEventListener("pointerdown", pointer, true);
  // A hover after typing is the pointer's, not the keyboard's.
  document.addEventListener("pointermove", pointer, { capture: true, passive: true });
}

/** True when the interaction being handled came from the keyboard; read it as something opens or closes. */
export const keyboardInitiated = () => keyboard;
