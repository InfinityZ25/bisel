"use client";

import { Check, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "../lib/cn.js";

import { useBisel } from "./provider.js";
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
type Item = ToastOptions & { id: number; message: ReactNode; born: number; leaving?: boolean };

const SHOWN = 3;
const EXIT = 160;
let items: Item[] = [];
let next = 1;
const empty: Item[] = [];
const listeners = new Set<() => void>();
const publish = (changed: Item[]) => {
  items = changed;
  listeners.forEach((listener) => listener());
};

function dismiss(id?: number) {
  const going = (item: Item) => id === undefined || item.id === id;
  publish(items.map((item) => (going(item) ? { ...item, leaving: true } : item)));
  setTimeout(() => publish(items.filter((item) => !(item.leaving && going(item)))), EXIT);
}

function add(message: ReactNode, options: ToastOptions = {}): number {
  const id = next++;
  publish([...items, { id, message, born: Date.now(), ...options }]);
  return id;
}

/** Says that something happened. Call it from anywhere; one <Toaster /> in the page shows it. */
export const toast = Object.assign(add, {
  good: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "good", ...options }),
  warn: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "warn", ...options }),
  bad: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "bad", ...options }),
  /** Takes one away, or all of them. */
  dismiss,
  /** Changes one that is showing, in place. */
  update(id: number, message: ReactNode, options: ToastOptions = {}) {
    publish(items.map((item) => (item.id === id ? { ...item, action: undefined, description: undefined, duration: undefined, ...options, message, born: Date.now() } : item)));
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

function ToastCard({ item, paused }: { item: Item; paused: boolean }) {
  const { t } = useBisel();
  // Longer words and something to press both ask for more time.
  const duration = item.duration ?? (item.action || item.description ? 7000 : item.tone === "bad" ? 6000 : 4000);
  const left = useRef(duration);
  useEffect(() => {
    left.current = duration;
  }, [duration, item.born]);
  useEffect(() => {
    if (paused || item.leaving || !Number.isFinite(duration)) return;
    const started = performance.now();
    const timer = setTimeout(() => dismiss(item.id), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(1000, left.current - (performance.now() - started));
    };
  }, [paused, duration, item.id, item.leaving, item.born]);
  // Moved to another layer as a dialog opens or closes, one already read doesn't make its entrance again.
  const [settled] = useState(() => Date.now() - item.born > 400);
  return (
    <li
      data-leaving={item.leaving || undefined}
      data-instant={settled || undefined}
      className="bisel-toast pointer-events-auto flex w-max max-w-[min(26rem,calc(100vw-2rem))] items-start gap-2.5 rounded-card bg-inverse py-2.5 ps-3.5 pe-2 text-small text-inverse-ink shadow-float"
    >
      <span className="flex h-5 shrink-0 items-center [&_svg]:size-4">{icons[item.tone ?? "neutral"]}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{item.message}</p>
        {item.description && <p className="text-inverse-ink-2">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onSelect();
            dismiss(item.id);
          }}
          className="press -my-1 ms-1 inline-flex h-7 shrink-0 cursor-pointer items-center rounded-control border border-inverse-line px-2.5 font-medium outline-inverse-ink hover:bg-inverse-line focus-visible:outline-2 touch:h-9"
        >
          {item.action.label}
        </button>
      )}
      <button type="button" aria-label={t.close} onClick={() => dismiss(item.id)} className="press relative -my-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-inverse-ink-2 outline-inverse-ink before:absolute before:-inset-2 hover:bg-inverse-line hover:text-inverse-ink focus-visible:outline-2">
        <X aria-hidden className="size-3.5" />
      </button>
    </li>
  );
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Where toasts show. Put one near the root of the app. They wait while pointed at, and while the tab is hidden. */
export function Toaster({ label = "Notifications", className }: { /** Names the region for screen readers. */ label?: string; className?: string }) {
  const { t } = useBisel();
  const all = useSyncExternalStore(subscribe, () => items, () => empty);
  const [hovered, setHovered] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const layer = useRef<HTMLDivElement>(null);

  // Everything outside an open modal dialog is inert, so the toasts move into the topmost one.
  useEffect(() => {
    const find = () => setHost([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body);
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
  // In the top layer, above anything that opened before it.
  useEffect(() => {
    const element = layer.current;
    if (!element) return;
    if (element.matches(":popover-open")) element.hidePopover();
    if (all.length) element.showPopover();
  }, [all.length, host]);

  if (!host) return null;
  const shown = all.slice(-SHOWN);
  return createPortal(
    <div ref={layer} popover="manual" role="region" aria-label={label === "Notifications" ? t.notifications : label} className={cn("pointer-events-none fixed inset-x-0 top-auto bottom-[max(1rem,env(safe-area-inset-bottom))] m-0 h-auto w-full overflow-visible border-0 bg-transparent p-0", className)}>
      <ol
        aria-live="polite"
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="flex flex-col items-center gap-2 px-4"
      >
        {shown.map((item) => <ToastCard key={item.id} item={item} paused={hovered || hidden} />)}
      </ol>
    </div>,
    host,
  );
}
