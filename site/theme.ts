/* The visitor's own theme, kept between pages and visits. */
import { defaultTheme, keyboardInitiated, readThemeCode, themeCode, themeStyle, type Theme } from "bisel";
import { useMemo, useSyncExternalStore } from "react";

import { pictured } from "../src/lib/passing.js";

const KEY = "bisel-site-theme";
/** What the samples wear: each its own look, or all of them the visitor's theme. */
export type Dress = "own" | "mine";
type Saved = { code?: string; vars?: Record<string, string>; dress?: Dress; /** From before themes had codes. */ hue?: number; chroma?: number; radius?: string };

/** Runs before the first paint, so a saved theme never flashes. A theme in the address, or a sample in the visitor's, takes a moment longer: the page waits for it, out of sight. */
export const earlyScript = `try{var r=document.documentElement,t=JSON.parse(localStorage.getItem("${KEY}")||"{}"),k;for(k in t.vars)r.style.setProperty(k,t.vars[k]);if(/[?&]theme=/.test(location.search)||t.dress=="mine"&&/\\/samples\\/./.test(location.pathname))r.dataset.waiting=""}catch(e){}`;

type State = { theme: Theme; dress: Dress; /** From a link someone sent, and not the visitor's yet. */ sent: boolean; past: Theme[]; future: Theme[] };
const first: State = { theme: defaultTheme, dress: "own", sent: false, past: [], future: [] };
let state = first;
let read = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const same = (one: Theme, other: Theme) => themeCode(one) === themeCode(other);

function get(): State {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved;
      const old = saved.hue === undefined ? null : ({ ...defaultTheme, hue: saved.hue, chroma: saved.chroma ?? defaultTheme.chroma, shape: ({ "10px": "soft", "5px": "square" } as const)[saved.radius ?? ""] ?? "pill" } satisfies Theme);
      state = { ...state, theme: (saved.code && readThemeCode(saved.code)) || old || defaultTheme, dress: saved.dress ?? "own" };
    } catch {
      // Nothing saved, or nowhere to save it.
    }
  }
  return state;
}

function set(next: Partial<State>, save = true) {
  state = { ...get(), ...next };
  if (save) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ code: themeCode(state.theme), vars: themeStyle(state.theme), dress: state.dress }));
    } catch {
      // It still holds for this visit.
    }
  }
  listeners.forEach((listener) => listener());
}

const on = new Map<string, string>();
const put = (values: object) => {
  for (const [name, value] of Object.entries(values)) {
    if (on.get(name) === String(value)) continue;
    on.set(name, String(value));
    document.documentElement.style.setProperty(name, String(value));
  }
};

/** What it's in, or on its way to. */
let goal: Theme | null = null;
/** The sun while a hand has it, anywhere between the quarters a theme can hold. */
let sun: number | null = null;

let still: ReturnType<typeof setTimeout> | undefined;
/** While the theme moves, no button fades to a colour that's about to change again. See site.css. */
const turning = () => {
  if (!still) document.documentElement.dataset.turning = "";
  clearTimeout(still);
  still = setTimeout(() => {
    still = undefined;
    delete document.documentElement.dataset.turning;
  }, 160);
};

let due = 0;
let free = 0;
/** Every element works its colours out again. For a big page that's most of a frame, so it's done once for each change. */
function paint() {
  cancelAnimationFrame(due);
  due = 0;
  turning();
  put({ ...themeStyle(goal!), ...(sun !== null && { "--bisel-sun": sun }) });
}
/**
 * The same under a hand: once a frame at most. A page that can't do it within
 * two frames leaves as long again free, so what the hand is on still keeps up.
 */
function follow() {
  if (due) return;
  const step = () => {
    const now = performance.now();
    if (now < free) return void (due = requestAnimationFrame(step));
    paint();
    // Comes round once this frame has been worked out and drawn.
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      const took = performance.now() - now;
      free = took > 33 ? now + took * 2 : 0;
      port1.close();
    };
    port2.postMessage(null);
  };
  due = requestAnimationFrame(step);
}

/** The last change: what it moved, and when. */
let last = { step: "", at: 0 };

let fading: ViewTransition | null = null;
/** The page as it was, fading into the page as it is. Two pictures: nothing has to be worked out on the way. A press ends it, and the next shuffle is already here. */
function melt() {
  const root = document.documentElement;
  root.dataset.melting = "";
  const mine = (fading = pictured(paint));
  const done = () => {
    if (fading !== mine) return;
    fading = null;
    delete root.dataset.melting;
  };
  mine.finished.then(done, done);
}

/**
 * Dresses the whole page, toasts and all: in a sample's look, or back in the
 * visitor's own. Melting, one theme fades into the other. Under a hand it's as
 * often as the page can.
 */
export function wear(look: Partial<Theme> = get().theme, { melt: melts = false, held = false } = {}) {
  const next = { ...defaultTheme, ...look };
  if (goal && same(goal, next)) return;
  goal = next;
  if (!held) sun = null;
  // Another picture of the page is on its way already, and this goes along in it.
  const busy = document.documentElement.matches("[data-bisel-morph], [data-bisel-spreading]");
  // And there's nothing to fade from until the page has been seen: a slow machine would only be longer about showing it.
  const seen = performance.getEntriesByName("first-contentful-paint").length > 0;
  if (melts && !busy && seen && "startViewTransition" in document && !keyboardInitiated()) return melt();
  fading?.skipTransition();
  if (held) follow();
  else paint();
}

/** Puts the sun where the hand has it. null when it's back on one of the theme's own places. */
export function holdSun(at: number | null) {
  if (sun === at) return;
  sun = at;
  // However long it's held, it's one step to undo.
  if (last.step === "sun") last.at = Date.now();
  follow();
}

/** Since when a finger or a button of the mouse has been down. 0 when none is. */
let pressed = 0;
if (typeof document !== "undefined") {
  const hold = (event: Event) => (pressed = event.type === "pointerdown" ? Date.now() : 0);
  for (const name of ["pointerdown", "pointerup", "pointercancel"]) document.addEventListener(name, hold, { capture: true, passive: true });
}

type Change = { /** What's being moved: a drag is one step to undo, however many changes it made. */ step?: string; /** Fades into it, unless the last one was a moment ago. */ melt?: boolean };

export function changeTheme(change: Partial<Theme>, { step = "", melt = false }: Change = {}) {
  const { theme, past } = get();
  const next = { ...theme, ...change };
  if (same(theme, next) && !state.sent) return;
  const now = Date.now();
  // What's still in the hand is the same drag, however long somebody thinks about it half way.
  const going = step !== "" && step === last.step && (now - last.at < 1200 || (pressed > 0 && last.at >= pressed));
  // Turned from notch to notch faster than it can fade, it doesn't: a hand would be ahead of the page all the way.
  const quick = going && now - last.at < 320;
  last = { step, at: now };
  set({ theme: next, sent: false, past: going ? past : [...past.slice(-99), theme], future: [] });
  wear(next, { melt: melt && !quick, held: step !== "" && (quick || !melt) });
}

/** Steps back and forward through what has been tried. */
export function travel(way: "back" | "on") {
  const { theme, past, future } = get();
  const next = way === "back" ? past[past.length - 1] : future[0];
  if (!next) return;
  last = { step: "", at: 0 };
  set({ theme: next, sent: false, ...(way === "back" ? { past: past.slice(0, -1), future: [theme, ...future] } : { past: [...past, theme], future: future.slice(1) }) });
  wear(next, { melt: true });
}

/** Tries on a theme someone sent. The visitor's own is one step back, and nothing is saved until they say so. */
export function tryOn(theme: Theme) {
  const mine = get().theme;
  if (same(mine, theme)) return;
  set({ theme, sent: true, past: [...state.past, mine], future: [] }, false);
  wear(theme);
}
export const keepSent = () => set({ sent: false });

/** What the samples wear from here on. A theme in the address has had its turn. */
export function setDress(dress: Dress) {
  set({ dress }, !get().sent);
  const address = new URL(location.href);
  if (!address.searchParams.has("theme")) return;
  address.searchParams.delete("theme");
  history.replaceState(history.state, "", address);
  listeners.forEach((listener) => listener());
}

export const useSite = () => useSyncExternalStore(subscribe, get, () => first);
export const useTheme = () => useSite().theme;

/** The theme in the address, if there's one: ?theme=46Z0T-0H259-51T2X */
export function useSentTheme(): Theme | null {
  const search = useSyncExternalStore(onAddress, () => location.search, () => "");
  return useMemo(() => (search.includes("theme=") ? readThemeCode(search) : null), [search]);
}
function onAddress(listener: () => void) {
  addEventListener("popstate", listener);
  const unsubscribe = subscribe(listener);
  return () => {
    removeEventListener("popstate", listener);
    unsubscribe();
  };
}
