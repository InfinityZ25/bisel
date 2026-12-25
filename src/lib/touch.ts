import { isOff } from "./events.js";
import { feelOf } from "./feel.js";

export type TouchName = "tick" | "tap" | "press" | "thud" | "good" | "bad" | "warn";
/** Milliseconds on, off, on. A motor takes ten to get going, so what's under that is only just felt. */
const patterns: Record<TouchName, number[]> = { tick: [7], tap: [12], press: [18], thud: [42], good: [12, 70, 24], bad: [26, 44, 26, 44, 40], warn: [30, 90, 30] };

let latest = 0;

/** What a finger can be on that waits for it to be lifted. A link and what opens by itself are left alone: they'd lose what they do. */
const PRESSED = "button, [role='button'], [role^='menuitem'], [role='option'], [role='tab'], [role='radio']";
const itself = (control: HTMLElement) =>
  control.matches("a, summary, label, input") ||
  (control instanceof HTMLButtonElement && Boolean((control.form && control.type !== "button") || control.popoverTargetElement || control.getAttribute("commandfor")));

/**
 * An iPhone has no call for its motor. But a switch of its own ticks as it's
 * switched, seen or not, and a label passes a press on to it from anywhere.
 * Since iOS 26.5 the press has to be a finger's, and not a script's. So a label
 * comes to lie over whatever is being pressed, and if the app asks for a tick
 * meanwhile, the finger that lifts gives it.
 */
const iphone = /* @__PURE__ */ (() => {
  if (typeof document === "undefined" || "vibrate" in navigator || !("switch" in HTMLInputElement.prototype)) return null;
  const [turned, over, far] = [document.createElement("input"), document.createElement("label"), document.createElement("label")];
  turned.type = "checkbox";
  turned.setAttribute("switch", "");
  turned.id = far.htmlFor = "bisel-felt";
  over.ariaHidden = "true";
  // No top or left: it starts from where it stands in the control, whatever that is to it once it's pressed and takes a transform.
  over.style.cssText = "position:absolute;width:44px;height:44px;z-index:2147483647";
  let [on, asked, lifting, x, y] = [false, false, false, 0, 0];
  let late: ReturnType<typeof setTimeout> | undefined;
  const hear = <E extends Event>(types: string, listener: (event: E) => void) => types.split(" ").forEach((type) => addEventListener(type, listener as EventListener, { capture: true, passive: true }));
  const lift = () => {
    clearTimeout(late);
    if (on) over.remove();
    over.htmlFor = "";
    on = asked = lifting = false;
  };
  hear<PointerEvent>("pointerdown", (event) => {
    lift();
    const control = event.pointerType === "touch" && event.isPrimary && feelOf("touch") ? (event.target as Element).closest<HTMLElement>(PRESSED) : null;
    if (!control || isOff(control) || itself(control)) return;
    if (!turned.isConnected) document.head.append(turned, far);
    control.append(over);
    over.style.translate = "";
    const at = over.getBoundingClientRect();
    ({ clientX: x, clientY: y } = event);
    over.style.translate = `${x - at.x - 22}px ${y - at.y - 22}px`;
    on = true;
  });
  // It has turned into scrolling, or into a drag.
  hear("pointercancel", lift);
  hear<PointerEvent>("pointermove", (event) => on && Math.hypot(event.clientX - x, event.clientY - y) > 16 && lift());
  // Held for long, no click comes after it.
  hear("pointerup", () => on && (late = setTimeout(lift, 500)));
  hear("click input change", (event) => {
    // Ours, and nobody else's business.
    if (event.target === turned || event.target === far) return event.stopImmediatePropagation();
    if (!on || event.type !== "click") return;
    lifting = true;
    if (asked) over.htmlFor = turned.id;
    clearTimeout(late);
    // Once the browser has done its part, which comes after everybody has heard of it.
    late = setTimeout(lift);
  });
  return {
    /** Has the finger that's down give the first tick. false when there's none. */
    ask() {
      if (lifting) over.htmlFor = turned.id;
      else asked = on;
      return on;
    },
    /** Before iOS 26.5 a script could do it, at any time. */
    tick() {
      if (!far.isConnected) document.head.append(turned, far);
      far.click();
    },
  };
})();

/** Whether what's in the hand can be felt at all. */
export const canTouch = () => typeof navigator !== "undefined" && matchMedia("(pointer: coarse)").matches && ("vibrate" in navigator || Boolean(iphone));

/**
 * What the hand feels, on a phone that can. Where it can't, nothing happens, so
 * it's never the only answer. Yours is milliseconds on, off, on. An iPhone only
 * ticks, once, and only for a finger: call it from what a press does.
 */
export function touch(name: TouchName | number[]) {
  const much = feelOf("touch");
  const now = performance.now();
  // A motor that's asked every frame never stops, and says nothing.
  if (!much || now - latest < 24) return;
  const waits = iphone?.ask();
  if (!waits && navigator.userActivation?.hasBeenActive === false) return;
  latest = now;
  const pattern = (typeof name === "string" ? patterns[name] : name).map((time, index) => (index % 2 ? time : Math.max(4, Math.round(time * (0.35 + 0.65 * much)))));
  if ("vibrate" in navigator) navigator.vibrate(pattern);
  else if (iphone && canTouch()) {
    let at = 0;
    pattern.forEach((time, index) => {
      if (index % 2 === 0 && (index || !waits)) setTimeout(iphone.tick, at);
      at += time;
    });
  }
}

/**
 * A box ticks as it turns, which is before anyone is told: too late to ask. So
 * on an iPhone it's made a switch of the phone's own for that moment, between
 * the finger that lifts and the click.
 */
export function tickAsItTurns(target: EventTarget | null) {
  const box = target instanceof Element ? (target.closest("label")?.control ?? target) : null;
  if (!iphone || !feelOf("touch") || !(box instanceof HTMLInputElement) || box.type !== "checkbox" || isOff(box) || !canTouch()) return;
  box.setAttribute("switch", "");
  // It has been felt by the time it says that it changed.
  box.addEventListener("click", () => (latest = performance.now()), { capture: true, once: true });
  setTimeout(() => box.removeAttribute("switch"));
}
