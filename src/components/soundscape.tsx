"use client";

import { useEffect } from "react";

import { isOff } from "../lib/events.js";
import { useFeel } from "../lib/feel.js";
import { setSoundKit, sound, type SoundKit, type SoundName, type SoundOptions } from "../lib/sound.js";
import { tickAsItTurns, touch, type TouchName } from "../lib/touch.js";

export type SoundscapeProps = {
  /** What everything sounds as if it were made of. */
  kit?: SoundKit;
  /** How loud the controls are against what your app plays by itself, from 0 to 1. */
  volume?: number;
  /** Lets a phone's motor answer too, where there's one and it's allowed. */
  haptics?: boolean;
  /** Every letter typed makes a sound as well. Ask before you turn it on for someone. */
  typing?: boolean;
};

const PRESSED = "button, summary, a[href], [role='button'], [role^='menuitem'], [role='option'], [role='tab'], [role='radio']";
/** How many notches a slider has to an ear, whatever its steps: more would run together. */
const NOTCHES = 24;
/** Longer after a press than this, what opens wasn't asked for with it: a card that comes up under the pointer. */
const ASKED = 900;

function listen({ volume, haptics, typing }: { volume: number; haptics: boolean; typing: boolean }) {
  const stop = new AbortController();
  const hear = <E extends Event>(type: string, listener: (event: E) => void) => document.addEventListener(type, listener as EventListener, { capture: true, passive: true, signal: stop.signal });
  let acted = -ASKED;

  /** What an element says it sounds like. "none" is silence, for it and for all it holds. */
  const own = (element: Element) => element.closest<HTMLElement>("[data-sound]")?.dataset.sound as SoundName | "none" | undefined;
  const say = (name: SoundName, element: Element, options?: SoundOptions, felt?: TouchName) => {
    const said = own(element);
    if (said === "none") return;
    sound(said ?? name, { from: element, ...options, volume: volume * (options?.volume ?? 1) });
    if (haptics && felt) touch(felt);
  };
  const controlOf = (event: Event) => {
    const control = event.target instanceof Element ? event.target.closest<HTMLElement>(PRESSED) : null;
    return control && !isOff(control) && control.ariaDisabled !== "true" ? control : null;
  };
  /** Chosen from several: it slides there instead of clicking. Or on and off, and still a button. */
  const isChoice = (control: HTMLElement) => control.matches("[role='tab'], [role='radio']");

  let held: HTMLElement | null = null;
  hear<PointerEvent>("pointerdown", (event) => {
    acted = performance.now();
    held = null;
    // A finger that comes down may be about to scroll. It's heard when it turns out to have been a tap.
    if (event.button !== 0 || event.pointerType === "touch") return;
    held = controlOf(event);
    if (held && !own(held) && !isChoice(held)) say("press", held);
  });
  hear<PointerEvent>("pointerup", (event) => {
    if (held && !own(held) && !isChoice(held) && !held.ariaPressed && held === controlOf(event)) say("release", held);
  });
  if (haptics) hear("mouseup", ({ target }) => target instanceof Element && own(target) !== "none" && tickAsItTurns(target));
  hear<KeyboardEvent>("keydown", () => (acted = performance.now()));
  hear<MouseEvent>("click", (event) => {
    const control = controlOf(event);
    if (!control) return;
    if (own(control)) say("tap", control, undefined, "tap");
    else if (isChoice(control)) (control.ariaSelected ?? control.ariaChecked) !== "true" && say("slide", control, { volume: 1 }, "tick");
    // Before the page has heard of it, so it's about to be the other.
    else if (control.ariaPressed) say(control.ariaPressed === "true" ? "off" : "on", control, undefined, "tap");
    // With a mouse it has been heard going down and up.
    else if (held !== control) say("tap", control, undefined, "tap");
    held = null;
  });
  hear("change", ({ target }) => {
    if (target instanceof HTMLSelectElement) say("tap", target);
    if (!(target instanceof HTMLInputElement) || !/^(checkbox|radio)$/.test(target.type)) return;
    const { checked } = target;
    if (target.role === "switch") say(checked ? "on" : "off", target, undefined, "tap");
    else if (target.type === "radio") say("tap", target, { pitch: 2 }, "tick");
    else say("tap", target, { pitch: checked ? 5 : -2 }, "tick");
  });

  /** The notch each slider stands on. */
  const notches = new WeakMap<HTMLInputElement, number>();
  hear<InputEvent>("input", ({ target, inputType }) => {
    if (target instanceof HTMLInputElement && target.type === "range") {
      const [low, high, step] = [Number(target.min || 0), Number(target.max || 100), Number(target.step) || 1];
      const share = (Number(target.value) - low) / (high - low || 1);
      const notch = Math.floor(share * Math.min(NOTCHES, (high - low) / step) + 0.001);
      const before = notches.get(target);
      notches.set(target, notch);
      const end = share <= 0 || share >= 1;
      if (notch !== before) say(end && before !== undefined ? "tap" : "detent", target, { pitch: share * 14 - 7 }, end ? "tap" : "tick");
    } else if (typing && inputType && target instanceof Element) {
      const back = inputType.startsWith("delete");
      say(inputType === "insertLineBreak" ? "press" : "tick", target, { volume: 0.5, pitch: back ? -9 : Math.random() * 5 - 5 });
    }
  });

  /** Opened, or closed again, because somebody just asked for it. */
  const opened = (element: Element, open: boolean, options?: SoundOptions) => performance.now() - acted < ASKED && say(open ? "open" : "close", element, options);
  /** The newest toast there has been, and what each one was the last time it was looked at. */
  let newest = 0;
  const tones = new WeakMap<Element, SoundName | "">();
  const lookAt = (list: Element) => {
    for (const card of list.querySelectorAll<HTMLElement>("[data-toast]")) {
      const is = card.dataset.tone;
      const tone: SoundName | "" = is === "loading" ? "" : is === "good" || is === "warn" || is === "bad" ? is : "notice";
      const before = tones.get(card);
      const isNew = Number(card.dataset.toast) > newest;
      tones.set(card, tone);
      if (tone && (isNew || (before !== undefined && before !== tone))) say(tone, card, undefined, tone === "good" || tone === "bad" || tone === "warn" ? tone : "tap");
      newest = Math.max(newest, Number(card.dataset.toast));
    }
  };
  let toasts: MutationObserver | undefined;
  hear<ToggleEvent>("toggle", (event) => {
    const target = event.target as HTMLElement;
    // A dialog is heard as it opens. One that leaves goes back to the top layer for a moment, which is nobody's business.
    if (target instanceof HTMLDialogElement || target.matches("[role='tooltip'], [role='group'], [data-above]")) return;
    if (target instanceof HTMLDetailsElement) return void opened(target, target.open, { volume: 0.7 });
    const list = target.querySelector(".bisel-toasts");
    if (!list) return void opened(target, event.newState === "open");
    toasts?.disconnect();
    if (event.newState !== "open") return;
    toasts = new MutationObserver(() => lookAt(list));
    toasts.observe(list, { childList: true, subtree: true, attributeFilter: ["data-tone"] });
    lookAt(list);
  });
  // Not every browser says so when a dialog opens. What it does to the element is the same in all of them.
  const dialogs = new MutationObserver((changes) => changes.forEach(({ target }) => target instanceof HTMLDialogElement && opened(target, target.open, { pitch: -5 })));
  dialogs.observe(document, { subtree: true, attributeFilter: ["open"] });
  return () => {
    stop.abort();
    dialogs.disconnect();
    toasts?.disconnect();
  };
}

/**
 * Gives every control its sound, and none of them knows. Put it in the page
 * once: it draws nothing, and listens for what buttons, switches, sliders,
 * tabs, menus, dialogs and toasts already tell the page. While the sound is off
 * it doesn't even do that. Anything can choose its own with data-sound="coin",
 * or be left out, with all it holds, with data-sound="none".
 */
export function Soundscape({ kit, volume = 0.8, haptics = false, typing = false }: SoundscapeProps) {
  const [feel] = useFeel();
  const on = feel.sound > 0 || (haptics && feel.touch > 0);
  useEffect(() => void (kit && setSoundKit(kit)), [kit]);
  useEffect(() => (on ? listen({ volume, haptics, typing }) : undefined), [on, volume, haptics, typing]);
  return null;
}
