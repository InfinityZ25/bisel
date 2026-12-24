"use client";

import { useId, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import { useCentred } from "../lib/centre.js";
import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";

import { Count } from "./badge.js";
import { Settle } from "./face.js";
import { Swap } from "./motion.js";
import { useSettings } from "./provider.js";
import { Glide, rove } from "./thumb.js";

/* The line is drawn under the row and not by it, so it stays whole when the tabs scroll and fade. */
const lineClass = "min-w-0 border-b border-line";
/* Each tab has room around its word for the focus ring, taken back at the ends so the words still start where the panel does. */
const listClass = "fade-x relative -mx-2 -mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]";
const tabClass = (on: boolean) =>
  cn(
    "focus-ring-inset relative inline-flex h-10 max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-item px-2 text-body font-medium whitespace-nowrap transition-[color] duration-(--bisel-duration-press) select-none [&>svg]:size-4 touch:h-11",
    on ? "text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent in-data-thumb:after:hidden" : "text-ink-3 hover:text-ink active:text-ink",
  );
const underline = <T,>(watch: T) => <Glide watch={watch} className="flex items-end px-2 after:h-0.5 after:w-full after:rounded-full after:bg-accent" />;

export type TabItem<T extends string = string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  count?: ReactNode;
  /** What the tab shows. */
  content: ReactNode;
};

export type TabsProps<T extends string = string> = Omit<ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  /** What the tabs divide. */
  label: string;
  items: TabItem<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Keeps the hidden panels in the page, with whatever was typed in them. */
  keepMounted?: boolean;
  /** A panel comes in from the side its tab is on, and the page makes room for its height. Turn it off for panels that are heavy to draw. */
  slide?: boolean;
  className?: string;
};

/** Parts of one thing, one at a time, in the same place. For tabs that are pages of their own, use TabLinks. */
export function Tabs<T extends string>({ label, items, value, defaultValue, onValueChange, keepMounted = false, slide = true, className, ...props }: TabsProps<T>) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue ?? items[0]?.value);
  const chosen = value ?? own;
  const choose = (next: T) => {
    setOwn(next);
    if (next !== chosen) onValueChange?.(next);
  };
  const list = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  useCentred(list, chosen);

  // Which way the last change went, for what takes its place.
  const at = (of: T) => items.findIndex((item) => item.value === of);
  const [last, setLast] = useState<{ value: T; way: 1 | 0 | -1; moves: boolean }>({ value: chosen, way: 0, moves: false });
  if (last.value !== chosen) setLast({ value: chosen, way: at(chosen) < at(last.value) ? -1 : 1, moves: !still() });

  const panel = (item: TabItem<T>) => (
    <div
      key={item.value}
      id={`${id}-panel-${item.value}`}
      role="tabpanel"
      aria-labelledby={`${id}-tab-${item.value}`}
      hidden={item.value !== chosen}
      tabIndex={0}
      data-enter={(keepMounted && slide && last.moves) || undefined}
      className="bisel-tab-panel focus-ring mt-4 rounded-item"
      style={{ "--way": last.way } as CSSProperties}
    >
      {item.content}
    </div>
  );
  const showing = items.find((item) => item.value === chosen);
  const swapped = slide && !keepMounted && showing;

  return (
    <div className={cn("min-w-0", className)} {...props}>
      <div className={lineClass}>
        <div
          ref={list}
          role="tablist"
          aria-label={label}
          onKeyDown={(event) => {
            const next = rove(event.key, at(chosen), items.length, event.currentTarget);
            if (next === null) return;
            event.preventDefault();
            choose(items[next].value);
            document.getElementById(`${id}-tab-${items[next].value}`)?.focus();
          }}
          className={listClass}
        >
          {showing && underline(chosen)}
          {items.map((item, index) => {
            const on = item.value === chosen;
            return (
              <button key={item.value} id={`${id}-tab-${item.value}`} type="button" role="tab" aria-selected={on} aria-controls={on || keepMounted ? `${id}-panel-${item.value}` : undefined} tabIndex={on || (!showing && index === 0) ? 0 : -1} onClick={() => choose(item.value)} className={tabClass(on)}>
                {item.icon}
                {typeof item.label === "string" ? <span className="truncate">{item.label}</span> : item.label}
                {item.count !== undefined && <Count tone={on ? "accent" : "neutral"}>{item.count}</Count>}
              </button>
            );
          })}
        </div>
      </div>
      <Settle watch={slide ? chosen : ""} side="height" element={() => panels.current}>
        <div ref={panels} className="flow-root">
          {swapped ? <Swap id={chosen} direction={last.way}>{panel(swapped)}</Swap> : items.filter((item) => item.value === chosen || keepMounted).map(panel)}
        </div>
      </Settle>
    </div>
  );
}

export type TabLink = { href: string; label: ReactNode; icon?: ReactNode; count?: ReactNode };
export type TabLinksProps = Omit<ComponentProps<"nav">, "children"> & { label: string; items: TabLink[]; /** The href of the page being shown. */ current: string };

/** The same look for pages of their own: links, with an address each. */
export function TabLinks({ label, items, current, className, ...props }: TabLinksProps) {
  const { Link } = useSettings();
  const list = useRef<HTMLDivElement>(null);
  useCentred(list, current);
  return (
    <nav aria-label={label} className={cn(lineClass, className)} {...props}>
      <div ref={list} className={listClass}>
        {items.some((item) => item.href === current) && underline(current)}
        {items.map((item) => {
          const on = item.href === current;
          return (
            <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={tabClass(on)}>
              {item.icon}
              {typeof item.label === "string" ? <span className="truncate">{item.label}</span> : item.label}
              {item.count !== undefined && <Count tone={on ? "accent" : "neutral"}>{item.count}</Count>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
