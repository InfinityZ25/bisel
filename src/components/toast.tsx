"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { tabbedOut, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Check, CircleAlert, Info, TriangleAlert, X } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, project, rubberband, unrubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { wordsOf } from "../lib/words.js";

import { Swap } from "./motion.js";
import { useWords } from "./provider.js";
import { Spinner } from "./spinner.js";

export type ToastTone = "neutral" | "good" | "warn" | "bad" | "loading";
export type ToastOptions = {
  tone?: ToastTone;
  /** A second line. */
  description?: ReactNode;
  /** One thing to do about it, like undoing it. */
  action?: { label: string; onSelect: () => void };
  /** How long it stays, in milliseconds. Infinity keeps it until it is dismissed. */
  duration?: number;
};
type Item = ToastOptions & {
  id: number;
  message: ReactNode;
  born: number;
  /** Goes up each time it says something else. */
  turn: number;
  /** "thrown" by a hand, which takes it away itself. */
  leaving?: "timed" | "thrown";
  /** Its time was up: nobody sent it away. */
  expired?: boolean;
};

/** A bundler puts the answer in its place, and takes out what's only for development. */
declare const process: { env: { NODE_ENV?: string } };

const SHOWN = 3;
const EXIT = 200;
/** After this long one has been noticed. */
const READ = 400;
/** How much of each one shows behind the one in front, and the space between them once they're spread out. */
const PEEK = 9;
const GAP = 8;
/** How much it gives when it's pulled up, which is no way out. */
const UP = 40;
/** Where the words fade out while the toast is still growing to fit them. The same length as in toast.css. */
const FADE = 12;
let items: Item[] = [];
let next = 1;
const empty: Item[] = [];
const listeners = new Set<() => void>();
const publish = (changed: Item[]) => {
  items = changed;
  listeners.forEach((listener) => listener());
};

function dismiss(id?: number, expired = false) {
  const going = (item: Item) => id === undefined || item.id === id;
  publish(items.map((item) => (going(item) ? { ...item, expired, leaving: item.leaving ?? "timed" } : item)));
  setTimeout(() => publish(items.filter((item) => !(item.leaving === "timed" && going(item)))), EXIT);
}
const letFly = (id: number) => publish(items.map((item) => (item.id === id ? { ...item, leaving: "thrown" } : item)));
const remove = (id: number) => publish(items.filter((item) => item.id !== id));

/** Said into an empty room, it would only seem not to work. */
let warned = false;
function lonely() {
  if (warned || typeof document === "undefined") return;
  warned = true;
  setTimeout(() => {
    if (!listeners.size) console.warn("Bisel: toast() was called and there's no <Toaster /> on the page to show it. Put one beside your app, once.");
    if (listeners.size > 1) console.warn("Bisel: there's more than one <Toaster /> on the page, and each shows every toast. Keep the one beside your app.");
  }, 1500);
}

function add(message: ReactNode, options: ToastOptions = {}): number {
  if (process.env.NODE_ENV !== "production") lonely();
  const id = next++;
  publish([...items, { id, message, born: Date.now(), turn: 0, ...options }]);
  return id;
}

/** Says that something happened. Call it from anywhere; one <Toaster /> in the page shows it. */
export const toast = Object.assign(add, {
  good: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "good", ...options }),
  warn: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "warn", ...options }),
  bad: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "bad", ...options }),
  /** Takes one away, or all of them. */
  dismiss: (id?: number) => dismiss(id),
  /** Changes one that is showing, in place. */
  update(id: number, message: ReactNode, options: ToastOptions = {}) {
    publish(items.map((item) => (item.id === id ? { ...item, action: undefined, description: undefined, duration: undefined, ...options, message, born: Date.now(), turn: item.turn + 1 } : item)));
  },
  /** One toast for work that takes a moment: waiting, then how it went. Gives back the same promise. */
  promise<T>(work: Promise<T>, says: { loading: ReactNode; good: ReactNode | ((value: T) => ReactNode); bad: ReactNode | ((error: unknown) => ReactNode) }): Promise<T> {
    const id = add(says.loading, { tone: "loading", duration: Number.POSITIVE_INFINITY });
    work.then(
      (value) => toast.update(id, typeof says.good === "function" ? says.good(value) : says.good, { tone: "good" }),
      (error) => toast.update(id, typeof says.bad === "function" ? says.bad(error) : says.bad, { tone: "bad" }),
    );
    return work;
  },
});

const icons: Record<ToastTone, ReactNode> = {
  neutral: <Info aria-hidden className="text-inverse-ink-2" />,
  good: <Check aria-hidden className="icon-strong text-inverse-good" />,
  warn: <TriangleAlert aria-hidden className="text-inverse-warn" />,
  bad: <CircleAlert aria-hidden className="text-inverse-bad" />,
  loading: <Spinner className="text-inverse-ink-2" />,
};

/**
 * Sending one away by hand: sideways, or down. It follows the finger, and what
 * decides is where the throw was heading, not how far it got.
 */
function useSwipe(id: number, face: React.RefObject<HTMLDivElement | null>, onHold: (held: boolean) => void) {
  const springs = useRef<{ x: LiveSpring; y: LiveSpring } | null>(null);
  const gesture = useRef<{ pointer: number; x: number; y: number; from: { x: number; y: number }; along: "x" | "y" | null; speed: ReturnType<typeof velocityTracker> } | null>(null);
  useEffect(() => {
    const draw = () => {
      const element = face.current;
      if (!element || !springs.current) return;
      const [x, y] = [springs.current.x.value, springs.current.y.value];
      element.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
      element.style.opacity = x || y > 0 ? String(Math.max(0, 1 - Math.max(Math.abs(x) / (element.offsetWidth * 0.9), y / (element.offsetHeight * 1.6)))) : "";
    };
    springs.current = { x: createSpring(0, draw), y: createSpring(0, draw) };
    const made = springs.current;
    return () => [made.x, made.y].forEach((spring) => spring.stop());
  }, [face]);
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || gesture.current || !springs.current) return;
      // Let go beside it, it hears of that too. A press on a button is still the button's.
      (event.target as Element).setPointerCapture(event.pointerId);
      const { x, y } = springs.current;
      // Pulled up, it's drawn less far than the hand has gone.
      gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: { x: x.value, y: y.value < 0 ? unrubberband(y.value, UP) : y.value }, along: null, speed: velocityTracker() };
      // Caught on its way back.
      x.jump(x.value);
      y.jump(y.value);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const held = gesture.current;
      if (event.pointerId !== held?.pointer || !springs.current) return;
      const [across, down] = [event.clientX - held.x, event.clientY - held.y];
      if (!held.along) {
        if (Math.hypot(across, down) < 5) return;
        held.along = Math.abs(across) > Math.abs(down) ? "x" : "y";
        event.currentTarget.setPointerCapture(event.pointerId);
        onHold(true);
      }
      held.speed.add(event.timeStamp, held.along === "x" ? event.clientX : event.clientY);
      if (held.along === "x") springs.current.x.jump(held.from.x + across);
      else {
        const to = held.from.y + down;
        springs.current.y.jump(to < 0 ? rubberband(to, UP) : to);
      }
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const held = gesture.current;
      if (event.pointerId !== held?.pointer || !springs.current || !face.current) return;
      gesture.current = null;
      const { x, y } = springs.current;
      // Only tapped, on its way back or not. It goes on home.
      if (!held.along) return [x, y].forEach((spring) => spring.to(0, { response: 0.34 }));
      onHold(false);
      // The click of a drag that began on a button isn't a press of it.
      swallowClick();
      const [spring, other] = held.along === "x" ? [x, y] : [y, x];
      if (event.type === "pointerup") held.speed.add(event.timeStamp, held.along === "x" ? event.clientX : event.clientY);
      const velocity = event.type === "pointerup" ? held.speed.velocity() : 0;
      const landing = spring.value + project(velocity);
      const { offsetWidth: width, offsetHeight: height } = face.current;
      const goes = held.along === "x" ? Math.abs(landing) > width * 0.5 : landing > height * 0.8;
      if (!goes) {
        other.to(0, { response: 0.34 });
        return spring.to(0, { response: 0.34, damping: 0.86, velocity });
      }
      letFly(id);
      spring.to(held.along === "x" ? Math.sign(landing) * width * 1.2 : height * 2, { response: 0.3, velocity });
      setTimeout(() => remove(id), 260);
    },
  };
}

const toastCardWords = { close: say.close };

function ToastCard({ item, paused, hidden, onHold, onGo }: { item: Item; paused: boolean; /** Further back than can be seen. */ hidden: boolean; onHold: (held: boolean) => void; /** Before it's sent away, while it may still have the focus. */ onGo: (card: HTMLElement) => void }) {
  const t = useWords(toastCardWords);
  // Longer words and something to press both ask for more time.
  const duration = item.duration ?? (item.action || item.description ? 7000 : item.tone === "bad" ? 6000 : 4000);
  const left = useRef(duration);
  useEffect(() => {
    left.current = duration;
  }, [duration, item.born]);
  useEffect(() => {
    if (paused || item.leaving || !Number.isFinite(duration)) return;
    const started = performance.now();
    const timer = setTimeout(() => dismiss(item.id, true), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(1000, left.current - (performance.now() - started));
    };
  }, [paused, duration, item.id, item.leaving, item.born]);
  // Moved to another layer as a dialog opens or closes, one already read doesn't make its entrance again. From the keyboard there is none.
  const [settled] = useState(() => Date.now() - item.born > READ || keyboardInitiated());
  const root = useRef<HTMLLIElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const swipe = useSwipe(item.id, face, onHold);
  const close = () => {
    onGo(root.current!);
    dismiss(item.id);
  };
  return (
    <li
      ref={root}
      data-toast={item.id} data-tone={item.tone ?? "neutral"}
      data-leaving={item.leaving}
      data-instant={settled || undefined}
      inert={hidden || undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      className="bisel-toast"
    >
      <div ref={face} onPointerDown={swipe.onPointerDown} onPointerMove={swipe.onPointerMove} onPointerUp={swipe.onPointerUp} onPointerCancel={swipe.onPointerUp} className="bisel-toast-face rounded-card text-small text-inverse-ink select-none">
        <div data-body className="flex w-full max-w-[min(26rem,calc(100vw-2rem))] items-start gap-2.5 py-2.5 ps-3.5 pe-2">
          <span className="bisel-toast-icon flex h-5 shrink-0 items-center [&_svg]:size-4"><Swap id={item.tone ?? "neutral"}>{icons[item.tone ?? "neutral"]}</Swap></span>
          <div data-words className="min-w-0 flex-1 overflow-clip">
            <Swap id={item.turn} className="w-(--words)">
              <p className="font-medium wrap-anywhere">{item.message}</p>
              {item.description && <p className="wrap-anywhere text-inverse-ink-2">{item.description}</p>}
            </Swap>
          </div>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onSelect();
                close();
              }}
              className="press bisel-appear -my-1 ms-1 inline-flex h-7 shrink-0 cursor-pointer items-center rounded-control border border-inverse-line px-2.5 font-medium outline-inverse-ink hover:bg-inverse-line focus-visible:outline-2 touch:-my-2 touch:h-9"
            >
              {item.action.label}
            </button>
          )}
          <button type="button" data-toast-close aria-label={t.close} onClick={close} className="press relative -my-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-inverse-ink-2 outline-inverse-ink before:absolute before:-inset-2 hover:bg-inverse-line hover:text-inverse-ink focus-visible:outline-2">
            <X aria-hidden className="size-3.5" />
          </button>
        </div>
      </div>
    </li>
  );
}

/** Says where each toast goes: behind the newest, or one over another when they're spread out. */
function arrange(list: HTMLElement, spread: boolean) {
  const cards = [...list.children].filter((card): card is HTMLElement => card instanceof HTMLElement && !card.dataset.leaving).reverse();
  const bodies = cards.map((card) => card.querySelector<HTMLElement>("[data-body]")!);
  // Their own size, whatever size they're being drawn at. All writes, all reads, then all writes.
  for (const body of bodies) {
    body.style.width = "max-content";
    body.style.setProperty("--words", "auto");
  }
  // The spare pixel is for the fraction these leave out, or the last word would wrap.
  const sizes = bodies.map((body) => ({ width: body.offsetWidth + 1, height: body.offsetHeight, words: body.querySelector<HTMLElement>("[data-words]")!.offsetWidth - FADE + 1 }));
  const front = sizes[0];
  let over = 0;
  cards.forEach((card, index) => {
    const own = sizes[index];
    const { width, height } = spread ? own : front;
    const depth = Math.min(index, SHOWN - 1);
    const scale = spread ? 1 : 1 - depth * 0.05;
    const put = (name: string, value: string | number) => card.style.setProperty(name, String(value));
    put("--w", `${width}px`);
    put("--h", `${height}px`);
    put("--y", `${spread ? -over : -(depth * PEEK + height * (1 - scale))}px`);
    put("--s", scale);
    put("--depth", spread ? 0 : depth);
    card.toggleAttribute("data-behind", !spread && index > 0);
    card.toggleAttribute("data-out", index >= SHOWN);
    bodies[index].style.width = "";
    bodies[index].style.setProperty("--words", `${own.words}px`);
    if (index < SHOWN) over += own.height + GAP;
  });
  const seen = sizes.slice(0, SHOWN);
  list.style.width = front ? `${spread ? Math.max(...seen.map((size) => size.width)) : front.width}px` : "";
  list.style.height = front ? `${spread ? over - GAP : front.height + (seen.length - 1) * PEEK}px` : "";
}

/** In a dialog the page's own bars are covered. What a toast would be in the way of there are the buttons at its foot, on a phone above all. */
function standOver(layer: HTMLElement, host: Element | null) {
  const inDialog = host && host !== document.body;
  const foot = inDialog ? [...host.querySelectorAll("[data-dialog-foot]")].at(-1)?.getBoundingClientRect() : undefined;
  // The dialog may still be on its way up: what counts is where it's going to be.
  const above = foot ? innerHeight - foot.top - ((host as HTMLElement).offsetTop - host!.getBoundingClientRect().top) : 0;
  const under = foot && above - foot.height < 64 && foot.left < innerWidth / 2 + 200 && foot.right > innerWidth / 2 - 200;
  const put = (name: string, value: number) => (inDialog ? layer.style.setProperty(name, `${Math.max(0, value)}px`) : layer.style.removeProperty(name));
  // Over the page it goes along with the bars there (bottom.ts).
  layer.toggleAttribute("data-over-bars", !inDialog);
  put("--bisel-nav-space", under ? above : 0);
  put("--bisel-bar-space", 0);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const keyOf = (item: Item) => `${item.id}.${item.turn}`;

/**
 * What a screen reader hears. It's in the page before any toast is, because
 * words that come in together with what announces them often go unread.
 */
function Said({ items }: { items: Item[] }) {
  const [said, setSaid] = useState<{ key: string; words: string }[]>([]);
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = heard.current;
    heard.current = new Set(items.map(keyOf));
    // In a new place, as a dialog opens or closes, only what has just happened is said there.
    const news = items
      .filter((item) => !item.leaving && (before ? !before.has(keyOf(item)) : Date.now() - item.born < READ))
      .map((item) => ({ key: keyOf(item), words: [wordsOf(document.querySelector(`[data-toast="${item.id}"] [data-words]`)), item.action?.label].filter(Boolean).join(". ") }));
    if (!news.length) return;
    setTimeout(() => setSaid((now) => [...now, ...news]), before ? 0 : 100);
    // Read by then. Anyone going through the page finds the toast itself, not its words twice.
    setTimeout(() => setSaid((now) => now.filter((each) => !news.includes(each))), 1100);
  }, [items]);
  return <div aria-live="polite" className="sr-only">{said.map((each) => <p key={each.key}>{each.words}</p>)}</div>;
}

export type ToasterProps = Omit<ComponentProps<"div">, "children"> & {
  /** Names the region for screen readers. */
  label?: string;
};

const toasterWords = { notifications: say.notifications };

/**
 * Where toasts show. Put one near the root of the app. Several stand behind
 * each other and spread out when they're pointed at. They wait while someone
 * reads them, and while the tab is hidden, and can be thrown away.
 */
export function Toaster({ label, className, ref, ...props }: ToasterProps) {
  const t = useWords(toasterWords);
  const all = useSyncExternalStore(subscribe, () => items, () => empty);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const staying = all.filter((item) => !item.leaving);
  const spread = over && staying.length > 1;

  // Everything outside an open modal dialog is inert, so the toasts move into the topmost one.
  const [find] = useState(() => () => setHost([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body));
  useEffect(() => {
    find();
    const observer = new MutationObserver(find);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // It can also go without closing, with the page it was on: deleting something from its own page does that.
  useEffect(() => {
    if (!host || host === document.body) return;
    const observer = new MutationObserver(() => host.isConnected || find());
    observer.observe(document.body, { subtree: true, childList: true });
    return () => observer.disconnect();
  }, [host, find]);

  // Something else has opened in the top layer since, and would cover them.
  const covered = useRef(false);
  useEffect(() => {
    const onToggle = (event: Event) => {
      if (event.target !== layer.current && (event as ToggleEvent).newState === "open") covered.current = true;
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, []);
  /** Where the focus was before it came in here. */
  const before = useRef<HTMLElement | null>(null);
  const passOn = (card: HTMLElement) => {
    if (!keyboardInitiated() || !card.contains(document.activeElement)) return;
    // The next one along gets it instead of the page. After the last, it goes back.
    const along = [card.previousElementSibling, card.nextElementSibling].find((each) => each && !each.matches("[data-leaving], [inert]"));
    (along?.querySelector<HTMLElement>("[data-toast-close]") ?? before.current)?.focus({ preventScroll: true });
  };
  const [newest, had] = [all.at(-1)?.id ?? 0, useRef<{ newest: number; host: Element | null }>({ newest: 0, host: null })];
  useIsomorphicLayoutEffect(() => {
    const [element, cards] = [layer.current, list.current];
    // Out of the page with its dialog, they come back in the next one's or the page's own.
    if (!element?.isConnected || !cards) return;
    const open = element.matches(":popover-open");
    const moved = had.current.host !== host;
    // Coming back to the top, or into a dialog, those already there are simply there.
    const again = moved || (open && covered.current && newest > had.current.newest);
    // From the keyboard they're all where they belong at once. One whose time is up still fades: no key did that.
    const still = again || (keyboardInitiated() && !all.some((item) => item.expired));
    if (still) cards.setAttribute("data-still", "");
    if (all.length && again && open) element.hidePopover();
    if (all.length && !element.matches(":popover-open")) element.showPopover();
    if (!all.length && open) element.hidePopover();
    if (again) covered.current = false;
    had.current = { newest, host };
    standOver(element, host);
    arrange(cards, spread);
    if (!still) return;
    void cards.offsetHeight;
    cards.removeAttribute("data-still");
  }, [all, host, spread, newest]);
  useEffect(() => {
    const onResize = () => list.current && arrange(list.current, spread);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [spread]);
  // With a finger, a tap spreads them and a tap elsewhere puts them back.
  useEffect(() => {
    if (!over) return;
    const onPointerDown = (event: globalThis.PointerEvent) => !list.current?.contains(event.target as Node) && setOver(false);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [over]);
  // The last one went with the pointer, or the focus, still on it.
  if (over && !staying.length) setOver(false);

  const layerRef = useMergedRefs(layer, ref);
  if (!host) return null;
  return createPortal(
    <>
      <Said items={all} />
      <div role="region" aria-label={label ?? t.notifications} {...props} ref={layerRef} popover="manual" className={cn("pointer-events-none fixed inset-x-0 top-auto bottom-[max(1rem,env(safe-area-inset-bottom))] translate-y-[calc(-1*(var(--bisel-nav-space,0px)+var(--bisel-bar-space,0px)))] transition-[translate] duration-(--bisel-duration-spring-fast) ease-spring motion-reduce:transition-none m-0 h-auto w-full overflow-visible border-0 bg-transparent p-0", className)}>
        <ol
          ref={list}
          onPointerEnter={(event) => event.pointerType === "mouse" && setOver(true)}
          onPointerLeave={(event) => event.pointerType === "mouse" && setOver(false)}
          onClick={(event) => !(event.target as Element).closest("button") && setOver(true)}
          onFocus={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) before.current = event.relatedTarget as HTMLElement | null;
            if (event.target.matches(":focus-visible")) setOver(true);
          }}
          onBlur={(event) => tabbedOut(event) && setOver(false)}
          className="bisel-toasts"
        >
          {all.map((item) => {
            const back = staying.length - 1 - staying.indexOf(item);
            const beyond = !item.leaving && back >= SHOWN;
            return <ToastCard key={item.id} item={item} paused={over || held || hidden || beyond} hidden={beyond} onHold={setHeld} onGo={passOn} />;
          })}
        </ol>
      </div>
    </>,
    host,
  );
}
