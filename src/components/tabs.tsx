"use client";

import { useId, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { Count } from "./badge.js";
import { useBisel } from "./provider.js";
import { rove, Thumb } from "./thumb.js";

const listClass = "relative flex min-w-0 gap-5 overflow-x-auto border-b border-line [scrollbar-width:none]";
const tabClass = (on: boolean) =>
  cn(
    "focus-ring-inset relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-t-item text-body font-medium whitespace-nowrap transition-colors duration-(--bisel-duration-press) select-none [&>svg]:size-4 touch:h-11",
    on ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent in-data-thumb:after:hidden" : "text-ink-3 hover:text-ink",
  );
const underline = <T,>(watch: T) => <Thumb watch={watch} className="flex items-end after:h-0.5 after:w-full after:rounded-full after:bg-accent" />;

export type TabItem<T extends string = string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  count?: ReactNode;
  /** What the tab shows. */
  content: ReactNode;
};

export type TabsProps<T extends string = string> = {
  /** What the tabs divide. */
  label: string;
  items: TabItem<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Keeps the hidden panels in the page, with whatever was typed in them. */
  keepMounted?: boolean;
  className?: string;
};

/** Parts of one thing, one at a time, in the same place. For tabs that are pages of their own, use TabLinks. */
export function Tabs<T extends string>({ label, items, value, defaultValue, onValueChange, keepMounted = false, className }: TabsProps<T>) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue ?? items[0]?.value);
  const chosen = value ?? own;
  const choose = (next: T) => {
    setOwn(next);
    if (next !== chosen) onValueChange?.(next);
  };
  return (
    <div className={cn("min-w-0", className)}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={(event) => {
          const next = rove(event.key, items.findIndex((item) => item.value === chosen), items.length);
          if (next === null) return;
          event.preventDefault();
          choose(items[next].value);
          document.getElementById(`${id}-tab-${items[next].value}`)?.focus();
        }}
        className={listClass}
      >
        {underline(chosen)}
        {items.map((item) => {
          const on = item.value === chosen;
          return (
            <button key={item.value} id={`${id}-tab-${item.value}`} type="button" role="tab" aria-selected={on} aria-controls={on || keepMounted ? `${id}-panel-${item.value}` : undefined} tabIndex={on ? 0 : -1} onClick={() => choose(item.value)} className={tabClass(on)}>
              {item.icon}
              {item.label}
              {item.count !== undefined && <Count tone={on ? "accent" : "neutral"}>{item.count}</Count>}
            </button>
          );
        })}
      </div>
      {items.map((item) =>
        item.value === chosen || keepMounted ? (
          <div key={item.value} id={`${id}-panel-${item.value}`} role="tabpanel" aria-labelledby={`${id}-tab-${item.value}`} hidden={item.value !== chosen} tabIndex={0} className="focus-ring rounded-item pt-4">
            {item.content}
          </div>
        ) : null,
      )}
    </div>
  );
}

export type TabLink = { href: string; label: ReactNode; icon?: ReactNode; count?: ReactNode };
export type TabLinksProps = { label: string; items: TabLink[]; /** The href of the page being shown. */ current: string; className?: string };

/** The same look for pages of their own: links, with an address each. */
export function TabLinks({ label, items, current, className }: TabLinksProps) {
  const { Link } = useBisel();
  return (
    <nav aria-label={label} className={cn(listClass, className)}>
      {underline(current)}
      {items.map((item) => {
        const on = item.href === current;
        return (
          <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={tabClass(on)}>
            {item.icon}
            {item.label}
            {item.count !== undefined && <Count tone={on ? "accent" : "neutral"}>{item.count}</Count>}
          </Link>
        );
      })}
    </nav>
  );
}
