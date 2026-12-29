/*
 * A controller, everywhere in here. Whatever's on the screen may take a button
 * or the stick for itself. What nobody takes moves a light from thing to thing,
 * and that's the page's own focus, so it's read out and it's pressed as any
 * other hand would.
 */
import { sound } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { rumble, startPads, type PadButton, type PadMore } from "../../parts/pad/pad.js";
import { pace, towards, type Way } from "../../parts/pad/way.js";

export type PadName = PadButton | PadMore;
/** Whoever says true has taken it. What comes up again is only told to whoever took it as it went down. */
export type Taker = {
  button?: (name: PadName, down: boolean, /** What the light's on. */ lit: HTMLElement | null) => boolean;
  /** One step that way, and again for as long as it's held. */
  way?: (way: Way, /** The cross, and not the stick. */ cross: boolean) => boolean;
  /** Both together, by how far, on every picture while they lean and once when they're let go. Up is less than nothing. */
  steer?: (x: number, y: number) => boolean;
  /** The other stick, in the same way. */
  lean?: (x: number, y: number) => boolean;
};
const takers: Taker[] = [];
/** Asked before whoever was there already. */
export function takePad(taker: Taker) {
  takers.push(taker);
  return () => void takers.splice(takers.indexOf(taker), 1);
}

/** A pad was the last thing touched, and whether its light's on anything. */
export type ByPad = "dark" | "lit" | null;
let by: ByPad = null;
const listeners = new Set<() => void>();
const watch = (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener));
export const useByPad = () => useSyncExternalStore(watch, () => by, () => null);
export const byPad = () => by !== null;
/** Looks again at what the light's on. What's taken off the screen doesn't say that it has gone. */
export let relight = () => {};
/** Felt in the hands, if that's what's in them. One that lies on the table would only rattle. */
export const shiver: typeof rumble = (...how) => void (by && rumble(...how));

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled, [type=hidden]), [role=radio]";
/** What stands for it on the screen: some of these are only there to be read out. */
const seenAs = (element: HTMLElement) => (element.matches("input") ? (element.closest("label") ?? element.parentElement ?? element) : element);
const boxOf = (element: HTMLElement) => {
  const { x, y, width, height } = seenAs(element).getBoundingClientRect();
  return { x, y, width, height };
};

/** Listens for as long as there's somebody to listen to. `back` is B where nothing else wants it, and `view` is the small one opposite the menu. */
export function startLight(root: HTMLElement, { back, view }: { back: () => void; view: () => void }) {
  const listening = new AbortController();
  const { signal } = listening;
  let [going, cross, steps, asked] = [null as Way | null, false, 0, 0];
  let ring: HTMLElement | null = null;
  /** Who has the stick, and who had each button as it went down. */
  let steering: Taker | null = null;
  const had = new Map<PadName, Taker>();

  /** Whatever's open over the rest, or the rest. */
  const layer = () => [...document.querySelectorAll<HTMLElement>("dialog:modal, [role=dialog]:popover-open")].at(-1) ?? root;
  const isSeen = (element: HTMLElement) => (element.tabIndex >= 0 || element.role === "radio") && !element.matches("[aria-disabled=true]:not([data-act])") && !element.closest("[inert]") && element.getClientRects().length > 0 && element.checkVisibility({ visibilityProperty: true });
  const all = () => [...layer().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isSeen);
  const lit = () => {
    const { activeElement: on } = document;
    return on instanceof HTMLElement && on.matches(FOCUSABLE) && !on.matches("[data-act], [aria-disabled=true]") && layer().contains(on) ? on : null;
  };
  /** Where there's one thing to do now, that's where it is while it's dark, and A does it. */
  const home = () => {
    const act = layer().querySelector<HTMLElement>("[data-act]");
    return act && isSeen(act) ? act : null;
  };
  const isHere = (element: HTMLElement) => {
    const { y, height } = boxOf(element);
    return y >= 0 && y + height <= innerHeight;
  };
  /** What there is to do on it, if that can be seen, or else whatever can. */
  const first = () => {
    const things = all();
    const here = things.filter(isHere);
    return here.find((each) => each.matches("[data-first]")) ?? here[0] ?? things[0];
  };
  /** Draws it round what it's on, and tells whoever shows what A is for now. */
  const draw = () => {
    const on = by ? lit() : null;
    const next = on && seenAs(on);
    if (next !== ring) {
      ring?.removeAttribute("data-lit");
      (ring = next)?.setAttribute("data-lit", "");
    }
    say(by && (on ? "lit" : "dark"));
  };
  relight = draw;
  const say = (next: ByPad) => {
    if (next === by) return;
    by = next;
    listeners.forEach((listener) => listener());
  };
  const now = (pad: boolean) => {
    if (pad === (by !== null)) return;
    say(pad ? "dark" : null);
    draw();
  };
  const put = (element: HTMLElement | undefined) => {
    if (!element) return;
    element.focus({ preventScroll: true });
    seenAs(element).scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  };

  /** What there is to scroll, where there's more of it than fits. */
  const page = () => (layer() === root ? root.querySelector<HTMLElement>("[data-scrolls]") : null);
  const scroll = (way: Way) => {
    const element = page();
    if (!element || way === "left" || way === "right") return false;
    const left = way === "down" ? element.scrollHeight - element.clientHeight - element.scrollTop : element.scrollTop;
    if (left < 2) return false;
    element.scrollBy({ top: (way === "down" ? 0.6 : -0.6) * element.clientHeight, behavior: "smooth" });
    return true;
  };
  /** One step that way. False at an edge. */
  const step = (way: Way): boolean => {
    const mine = layer() === root;
    if (mine && takers.findLast((each) => each.way?.(way, cross))) return true;
    const from = lit() ?? home();
    if (!from) return put(first()), true;
    if (from.matches("[type=range]") && (way === "left" || way === "right")) {
      (from as HTMLInputElement)[way === "right" ? "stepUp" : "stepDown"]();
      for (const type of ["input", "change"]) from.dispatchEvent(new Event(type, { bubbles: true }));
      sound("detent", { volume: 0.5 });
      return true;
    }
    const things = all().filter((each) => each !== from);
    const next = things[towards(boxOf(from), way, things.map(boxOf))];
    // What lies between them is there to be read, and isn't jumped over.
    if (next && page() && (way === "up" || way === "down")) {
      const { y, height } = boxOf(next);
      if ((y > innerHeight * 1.15 || y + height < innerHeight * -0.15) && scroll(way)) return true;
    }
    if (!next) {
      if (scroll(way)) return true;
      sound("thud", { volume: 0.25, pitch: 5 });
      rumble(0.5, 0, 60);
      return false;
    }
    if (next === home()) lit()!.blur();
    else put(next);
    sound("tick", { volume: 0.5 });
    rumble(0, 0.12, 18);
    return true;
  };
  const letGo = () => {
    cancelAnimationFrame(asked);
    going = null;
  };
  const hold = (way: Way) => {
    cancelAnimationFrame(asked);
    [going, steps] = [way, 0];
    const again = () => {
      steps += 1;
      if (!step(way)) return;
      const due = performance.now() + pace(steps);
      let looks = 0;
      // By pictures as well as by the clock: a pad's only looked at once in each, and on a slow screen a short press would go on for two.
      const wait = () => {
        looks += 1;
        if (looks > 3 && performance.now() >= due) again();
        else asked = requestAnimationFrame(wait);
      };
      asked = requestAnimationFrame(wait);
    };
    again();
  };
  const key = (name: string, type = "keydown") => (lit() ?? layer()).dispatchEvent(new KeyboardEvent(type, { key: name, code: name, bubbles: true, cancelable: true }));
  const close = () => {
    const open = layer();
    if (open instanceof HTMLDialogElement) open.dispatchEvent(new Event("cancel", { cancelable: true }));
    else key("Escape");
  };

  const press = (name: PadName, down: boolean) => {
    now(true);
    if (!down) {
      const whose = had.get(name);
      had.delete(name);
      if (whose) return void whose.button?.(name, false, lit());
      return void (name === "a" && key("Enter", "keyup"));
    }
    const mine = layer() === root;
    const whose = mine ? takers.findLast((each) => each.button?.(name, true, lit())) : undefined;
    if (whose) return void had.set(name, whose);
    const on = lit();
    switch (name) {
      case "a":
        if (!on) return put(first());
        rumble(0.2, 0.1, 30);
        // Whoever wants it held takes the key for themselves.
        if (key("Enter")) on.click();
        return;
      case "b": return mine ? back() : close();
      case "view": return mine ? view() : close();
      case "menu": {
        if (!mine) return close();
        const settings = [...root.querySelectorAll<HTMLElement>("[data-settings]")].find(isSeen);
        settings?.click();
        // What's in it may still be on its way. It's looked for a while, and after that the first step finds it.
        const seek = (times: number) => requestAnimationFrame(() => {
          if (layer() === root || lit() || !times) return;
          if (first()) put(first());
          else seek(times - 1);
        });
        return void (settings && seek(60));
      }
    }
  };
  startPads({
    onWay(way, _, byCross) {
      now(true);
      cross = byCross;
      if (!way || steering) letGo();
      else if (way !== going) hold(way);
    },
    onButton: press,
    onMore: press,
    onSteer(x, y) {
      const free = layer() === root && Boolean(x || y);
      const next = free ? (takers.findLast((each) => each.steer?.(x, y)) ?? null) : null;
      if (steering && steering !== next) steering.steer?.(0, 0);
      steering = next;
      if (next) now(true), letGo();
    },
    onLean(x, y) {
      // With something open over it there's nobody there to point at.
      const [lx, ly] = layer() === root ? [x, y] : [0, 0];
      if (takers.findLast((each) => each.lean?.(lx, ly))) return void ((lx || ly) && now(true));
      page()?.scrollBy({ top: Math.abs(y) > 0.2 ? y * 16 : 0 });
    },
  }, signal);

  const onHand = (event: Event) => {
    // A page that moves under a mouse that doesn't says that the mouse has moved. And a key nobody pressed is ours.
    if (!event.isTrusted || (event.type === "pointermove" && !(event as PointerEvent).movementX && !(event as PointerEvent).movementY)) return;
    now(false);
  };
  for (const type of ["pointermove", "pointerdown", "keydown"]) addEventListener(type, onHand, { capture: true, passive: true, signal });
  document.addEventListener("focusin", ({ target }) => {
    draw();
    // A page that has just come says its own name. The light goes to what there is to do on it.
    if (by && !lit()) requestAnimationFrame(() => by && !lit() && document.activeElement === target && put(all().find((each) => each.matches("[data-first]") && isHere(each))));
  }, { signal });
  // What it was on may have gone, and then nobody says so.
  document.addEventListener("focusout", () => by && requestAnimationFrame(draw), { signal });
  addEventListener("blur", letGo, { signal });
  return () => {
    letGo();
    listening.abort();
    now(false);
    relight = () => {};
  };
}
