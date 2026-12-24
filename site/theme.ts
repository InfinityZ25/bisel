/* The visitor's own theme, kept between pages and visits. */
import { createSpring, defaultTheme, keyboardInitiated, prefersReducedMotion, readThemeCode, themeCode, themeStyle, type LiveSpring, type Theme } from "bisel";
import { useMemo, useSyncExternalStore } from "react";

const KEY = "bisel-site-theme";
/** What the samples wear: each its own look, or all of them the visitor's theme. */
export type Dress = "own" | "mine";
type Saved = { code?: string; vars?: Record<string, string>; locale?: string; dress?: Dress; /** From before themes had codes. */ hue?: number; chroma?: number; radius?: string };

/** Runs before the first paint, so a saved theme never flashes. A theme in the address, or a sample in the visitor's, takes a moment longer: the page waits for it, out of sight. */
export const earlyScript = `try{var r=document.documentElement,t=JSON.parse(localStorage.getItem("${KEY}")||"{}"),k;for(k in t.vars)r.style.setProperty(k,t.vars[k]);if(/[?&]theme=/.test(location.search)||t.dress=="mine"&&/\\/samples\\/./.test(location.pathname))r.dataset.waiting=""}catch(e){}`;

type State = { theme: Theme; locale: string; dress: Dress; /** From a link someone sent, and not the visitor's yet. */ sent: boolean; past: Theme[]; future: Theme[] };
const first: State = { theme: defaultTheme, locale: "en-US", dress: "own", sent: false, past: [], future: [] };
let state = first;
let read = false;
/** What the page is wearing right now, which is neither one theme nor the other while it turns. */
let worn: Numbers | null = null;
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
      state = { ...state, theme: (saved.code && readThemeCode(saved.code)) || old || defaultTheme, locale: saved.locale ?? state.locale, dress: saved.dress ?? "own" };
    } catch {
      // Nothing saved, or nowhere to save it.
    }
    // The page was dressed in it before any of this ran.
    worn = numbersOf(state.theme);
  }
  return state;
}

function set(next: Partial<State>, save = true) {
  state = { ...get(), ...next };
  if (save) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ code: themeCode(state.theme), vars: themeStyle(state.theme), locale: state.locale, dress: state.dress }));
    } catch {
      // It still holds for this visit.
    }
  }
  listeners.forEach((listener) => listener());
}

/* A theme as numbers, so that one can turn into another. Every colour is worked out from these, so all of them go together. */
const ends = { pill: 20, soft: 10, square: 5, sharp: 0 };
type Numbers = Record<"main" | "highlight" | "third" | "paper" | "dusk" | "chroma" | "tint" | "light" | "dark" | "line" | "shine" | "shadow" | "round" | "ends", number>;
const hues = ["main", "highlight", "third", "paper", "dusk"] as const;
const numbersOf = (theme: Theme): Numbers => {
  const { hue, highlight, third, paper, chroma, tint, light, dark, line, shine, shadow, round, shape } = theme;
  const page = { own: null, main: hue, highlight: hue + highlight, third: hue + third }[paper];
  return { main: hue, highlight: hue + highlight, third: hue + third, paper: page ?? 88, dusk: page ?? 266, chroma, tint, light, dark, line, shine, shadow, round, ends: ends[shape] };
};
const variables = (now: Numbers) => ({
  "--bisel-hue": now.main,
  "--bisel-highlight-turn": now.highlight - now.main,
  "--bisel-third-turn": now.third - now.main,
  "--bisel-paper-hue": now.paper,
  "--bisel-dusk-hue": now.dusk,
  "--bisel-chroma": now.chroma,
  "--bisel-tint": now.tint,
  "--bisel-shade-light": now.light,
  "--bisel-shade-dark": now.dark,
  "--bisel-edge-line": now.line,
  "--bisel-edge-light": now.shine,
  "--bisel-edge-shadow": now.shadow,
  "--bisel-round": now.round,
  "--bisel-radius-control": `${now.ends}px`,
});
const on = new Map<string, string>();
const put = (values: object) => {
  for (const [name, value] of Object.entries(values)) {
    if (on.get(name) === String(value)) continue;
    on.set(name, String(value));
    document.documentElement.style.setProperty(name, String(value));
  }
};

let melting: LiveSpring | null = null;
/** What it's in, or on its way to. */
let goal: Theme | null = null;

let still: ReturnType<typeof setTimeout> | undefined;
/** While the theme moves, no button fades to a colour that's about to change again. See site.css. */
const turning = () => {
  if (!still) document.documentElement.dataset.turning = "";
  clearTimeout(still);
  still = setTimeout(() => {
    still = undefined;
    delete document.documentElement.dataset.turning;
  }, 120);
};

/**
 * Dresses the whole page, toasts and all: in a sample's look, or back in the
 * visitor's own. Melting, one theme turns into the other on the way, and hues go
 * round the wheel the short way.
 */
export function wear(look: Partial<Theme> = get().theme, { melt = false } = {}) {
  const next = { ...defaultTheme, ...look };
  if (goal && same(goal, next)) return;
  goal = next;
  const to = numbersOf(next);
  const from = worn;
  melting?.stop();
  melting = null;
  turning();
  const arrive = () => {
    worn = to;
    put(themeStyle(next));
  };
  if (!melt || !from || keyboardInitiated() || prefersReducedMotion()) return arrive();
  // Letters, size and the kind of line can't be half way.
  put(themeStyle(next));
  const ahead = { ...to };
  for (const key of hues) ahead[key] = from[key] + (((to[key] - from[key]) % 360) + 540) % 360 - 180;
  const step = (share: number) => {
    turning();
    if (share >= 1) return arrive();
    worn = Object.fromEntries((Object.keys(to) as (keyof Numbers)[]).map((key) => [key, from[key] + (ahead[key] - from[key]) * share])) as Numbers;
    put(variables(worn));
  };
  step(0);
  melting = createSpring(0, step, 0.002);
  melting.to(1, { response: 0.55 });
}

let last = { step: "", at: 0 };
type Change = { /** What's being moved: a drag is one step to undo, however many changes it made. */ step?: string; /** Turns into it, when it's not under the hand. */ melt?: boolean };

export function changeTheme(change: Partial<Theme>, { step = "", melt = false }: Change = {}) {
  const { theme, past } = get();
  const next = { ...theme, ...change };
  if (same(theme, next) && !state.sent) return;
  const now = Date.now();
  const going = step !== "" && step === last.step && now - last.at < 1200;
  last = { step, at: now };
  set({ theme: next, sent: false, past: going ? past : [...past.slice(-99), theme], future: [] });
  wear(next, { melt });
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

export const setLocale = (locale: string) => set({ locale }, !get().sent);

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
