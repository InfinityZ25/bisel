/*
 * One light goes from thing to thing, and it's the page's own focus: whoever
 * reads the screen aloud goes along with it. Arrow keys and a pad say a way, and
 * what's there is worked out from where things are.
 */
import { sound, touch } from "@bisel/react";

import { startPads, type PadButton, type PadMore, type Pads } from "../../parts/pad/pad.js";
import { pace, towards, type Way } from "../../parts/pad/way.js";
import { makeRing, type Ink } from "./ring.js";

export type By = "keys" | "pad" | "hand" | "finger";
export type Light = {
  /** Puts it on something, as when a room opens. */
  put: (element: HTMLElement | null | undefined) => void;
  /** What it's on, if it's on anything. */
  readonly on: HTMLElement | null;
  rumble: Pads["rumble"];
  /** Puts it out for as long as there's something better to look at. */
  dim: (dim: boolean) => void;
  /** The colour it has round a cartridge, and whatever is about one. */
  ink: (ink: Ink) => void;
  /** Looks again at where it belongs: what it's on may stand somewhere else now. */
  again: () => void;
  stop: () => void;
};
export type LightOptions = {
  /** Everything it can be on, unless something is open over it. */
  root: HTMLElement;
  /** Escape, or B. */
  onBack: () => void;
  /** The other buttons of a pad, by what's written on them. Whether it was for anything. */
  onButton: (name: "x" | "y" | "l" | "r" | "menu") => void;
  /** The second stick, on every picture while it leans, and once when it's let go. */
  onLean: (x: number, y: number) => void;
  /** All of a pad before it's any of these, down and up. True if a game has taken it. */
  onRaw: (name: PadButton | PadMore | Way, down: boolean, moment: number, index?: number) => boolean;
  /** What the machine is being used with now, for what the hints say. */
  onBy: (by: By) => void;
};

/** What somebody who handles a way themselves listens for. Preventing it says that it has been dealt with. */
export type WayEvent = CustomEvent<{ way: Way; /** One of many, with the key held down. */ quick: boolean }>;
const WAY = "consola-way";

const keys: Record<string, Way> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const names: Record<Way, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };
const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex='0']";

export function startLight({ root, onBack, onButton, onLean, onRaw, onBy }: LightOptions): Light {
  const ring = makeRing(() => lost());
  const listening = new AbortController();
  const { signal } = listening;
  /** Which thing of a row it was last on, so that it's there again on the way back. */
  const kept = new WeakMap<Element, HTMLElement>();
  let by: By | null = null;
  let dim = false;
  let [going, steps, timer] = [null as Way | null, 0, undefined as ReturnType<typeof setTimeout> | undefined];

  onBy(matchMedia("(pointer: coarse)").matches ? "finger" : "hand");
  const now = (next: By) => {
    if (next === by) return;
    by = next;
    onBy(next);
    light();
  };
  const byLight = () => by === "keys" || by === "pad";
  /** Drawn for whoever steers by it, and not round what is all there is on the screen anyway. */
  const light = () => ring.show(byLight() && !dim && !document.activeElement?.matches("[data-ring-none]"));

  /** Whatever is open over the rest, or the rest. */
  const layer = (): HTMLElement => [...document.querySelectorAll<HTMLElement>("dialog:modal")].at(-1) ?? root;
  const isSeen = (element: HTMLElement) => element.tabIndex >= 0 && !element.closest("[inert]") && element.getClientRects().length > 0 && element.checkVisibility({ visibilityProperty: true });
  const all = () => [...layer().querySelectorAll<HTMLElement>(FOCUSABLE)].filter((each) => !each.matches("[data-skip]") && isSeen(each));
  const active = () => {
    const { activeElement } = document;
    return activeElement instanceof HTMLElement && activeElement !== document.body && activeElement !== root && layer().contains(activeElement) && activeElement !== layer() ? activeElement : null;
  };
  /** Something to begin with: where it's told to, or whatever is nearest to where the light was when that went. */
  const first = () => {
    const things = all();
    const wanted = things.find((each) => each.matches("[data-first]"));
    const { box } = ring;
    if (wanted || !box || !things.length) return wanted ?? things[0];
    const away = (each: HTMLElement) => {
      const { x, y, width, height } = each.getBoundingClientRect();
      return Math.hypot(x + width / 2 - box.x - box.width / 2, y + height / 2 - box.y - box.height / 2);
    };
    return things.reduce((best, each) => (away(each) < away(best) ? each : best));
  };
  const put = (element: HTMLElement | null | undefined, quick = false) => {
    if (!element) return;
    element.focus({ preventScroll: true, focusVisible: byLight() } as FocusOptions);
    element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: quick ? "auto" : "smooth" });
  };

  /** Where it is, to whoever is looking for the next one. The one that stands for all of a shelf is as wide as that. */
  const boxOf = (element: HTMLElement) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return element.matches("[data-across]") ? { x: 0, y, width: innerWidth, height } : { x, y, width, height };
  };
  /** One step that way. False at an edge. */
  const step = (way: Way, quick: boolean): boolean => {
    const from = active();
    if (!from) return put(first()), true;
    const asked = new CustomEvent(WAY, { detail: { way, quick }, bubbles: true, cancelable: true });
    if (!from.dispatchEvent(asked)) return !(asked as WayEvent & { edge?: boolean }).edge;
    const things = all().filter((each) => each !== from);
    let next: HTMLElement | undefined = things[towards(boxOf(from), way, things.map(boxOf))];
    const row = next?.closest("[data-keep]");
    if (row && !row.contains(from)) {
      const before = kept.get(row);
      if (before?.isConnected && isSeen(before)) next = before;
    }
    if (!next) {
      ring.bump(way);
      sound("thud", { volume: 0.25, pitch: 5 });
      touch("tick");
      pads.rumble(0.5, 0, 60);
      return false;
    }
    put(next, quick);
    sound("tick", { volume: 0.5 });
    if (by === "pad") pads.rumble(0, 0.12, 18);
    return true;
  };
  const hold = (way: Way) => {
    clearTimeout(timer);
    [going, steps] = [way, 0];
    const again = () => {
      steps += 1;
      // It bumps once, and then it's leaned against.
      if (step(way, steps > 2)) timer = setTimeout(again, pace(steps));
    };
    again();
  };
  const letGo = () => {
    clearTimeout(timer);
    going = null;
  };

  const isText = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || target.matches("textarea, input:not([type=range], [type=checkbox], [type=radio])"));
  /** One that goes from side to side by itself: up and down lead past it. */
  const isSideways = (target: EventTarget | null) => target instanceof HTMLElement && target.matches("[role=radio], [role=slider], input[type=range]");

  const onKey = (event: KeyboardEvent) => {
    const way = keys[event.key];
    if (event.isTrusted) {
      if (way || event.key === "Tab" || event.key === "Enter" || event.key === " ") now("keys");
    }
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    // What's open over the rest closes itself, and only that.
    if (event.key === "Escape") return void (layer() === root && onBack());
    // Held down it would take it off the shelf and put it back until they let go.
    if (event.key === "Enter" && event.repeat && event.target instanceof HTMLButtonElement) return event.preventDefault();
    if (event.key === "Enter" && active()) ring.press();
    else if (event.key === "Enter" && !event.repeat && layer() === root) put(first());
    if (!way || isText(event.target) || !(event.target === document.body || event.target === root || layer().contains(event.target as Node))) return;
    if (isSideways(event.target) && (way === "left" || way === "right")) return;
    event.preventDefault();
    if (!event.repeat || going !== way) hold(way);
  };
  addEventListener("keydown", (event) => {
    // These take all four ways for themselves. Up and down are ours.
    if ((event.key === "ArrowUp" || event.key === "ArrowDown") && isSideways(event.target)) {
      event.stopPropagation();
      onKey(event);
    }
  }, { capture: true, signal });
  addEventListener("keydown", onKey, { signal });
  addEventListener("keyup", (event) => keys[event.key] === going && letGo(), { signal });
  addEventListener("blur", letGo, { signal });

  const onHand = (event: PointerEvent) => {
    // A page that moves under a mouse that doesn't says that the mouse has moved.
    if (event.type === "pointermove" && !event.movementX && !event.movementY) return;
    now(event.pointerType === "touch" ? "finger" : "hand");
  };
  addEventListener("pointermove", onHand, { passive: true, signal });
  addEventListener("pointerdown", onHand, { passive: true, signal });
  // A press on nothing takes the focus off whatever has it. Here it stays, and the next key goes on from there.
  root.addEventListener("mousedown", (event) => {
    if (layer() === root && !(event.target as Element).closest(`${FOCUSABLE}, label, select, textarea`)) event.preventDefault();
  }, { signal });

  /** Where the line goes: round the thing itself, or round what stands for it. */
  const round = (element: HTMLElement) => (element.dataset.ringAt ? root.querySelector<HTMLElement>(`[data-ring-name="${element.dataset.ringAt}"]`) : null) ?? element.closest<HTMLElement>("[data-ring]") ?? (element.matches("input[type=range]") ? (element.parentElement ?? element) : element);
  /** What it was on went away. Nobody has to look for it: it's on whatever is nearest. */
  const lost = () => void (byLight() && requestAnimationFrame(() => {
    if (!signal.aborted && document.hasFocus() && byLight() && !active() && (document.activeElement === document.body || document.activeElement === root)) put(first());
  }));
  root.addEventListener("focusin", (event) => {
    const element = event.target as HTMLElement;
    const row = element.closest("[data-keep]");
    if (row) kept.set(row, element);
    // A dialog that was opened by hand gives it back to the page as a whole: Safari focuses no button that's clicked.
    if (element === root) return lost();
    if (element.matches("dialog")) return;
    ring.to(round(element), steps > 2, Boolean(element.closest("[data-own]")));
    light();
  }, { signal });
  root.addEventListener("focusout", (event) => void (event.relatedTarget || lost()), { signal });

  const say = (key: string, type = "keydown") => {
    const target = active() ?? layer();
    return target.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }));
  };
  let leant: Way | null = null;
  const pads = startPads({
    onWay(way, moment) {
      now("pad");
      const before = leant;
      leant = way;
      if (before) onRaw(before, false, moment);
      if (way && onRaw(way, true, moment)) return;
      if (!way) return letGo();
      const on = active();
      // A key that nobody pressed moves no slider by itself.
      if (on instanceof HTMLInputElement && on.type === "range" && (way === "left" || way === "right")) {
        on[way === "right" ? "stepUp" : "stepDown"]();
        for (const type of ["input", "change"]) on.dispatchEvent(new Event(type, { bubbles: true }));
        sound("detent", { volume: 0.5 });
      } else say(names[way]);
    },
    onButton(name, down, moment, index) {
      now("pad");
      if (onRaw(name, down, moment, index)) return;
      if (name === "a") {
        if (!down) return void say("Enter", "keyup");
        const on = active();
        if (!on) return put(first());
        ring.press();
        // Whoever wants it held takes the key for themselves.
        if (say("Enter")) on.click();
      } else if (!down) return;
      else if (name === "b") {
        const open = layer();
        if (open instanceof HTMLDialogElement) open.dispatchEvent(new Event("cancel", { cancelable: true }));
        else if (say("Escape")) return;
      } else onButton(name);
    },
    // Only a game has anything to do for these.
    onMore(name, down, moment, index) {
      now("pad");
      onRaw(name, down, moment, index);
    },
    onLean,
  }, signal);

  return {
    put,
    get on() {
      return active();
    },
    rumble: pads.rumble,
    ink: ring.ink,
    dim(next) {
      dim = next;
      light();
    },
    again() {
      const on = active();
      if (on) ring.to(round(on), false, Boolean(on.closest("[data-own]")));
    },
    stop() {
      letGo();
      listening.abort();
      ring.stop();
    },
  };
}

/** For whoever goes from thing to thing in a way of its own: the shelf, a game. What it says back is `false` for an edge. */
export function onWay(element: HTMLElement, go: (way: Way, quick: boolean) => boolean | "edge") {
  const hear = (event: Event) => {
    const { way, quick } = (event as WayEvent).detail;
    const went = go(way, quick);
    if (!went) return;
    event.preventDefault();
    if (went === "edge") (event as WayEvent & { edge?: boolean }).edge = true;
  };
  element.addEventListener(WAY, hear);
  return () => element.removeEventListener(WAY, hear);
}
