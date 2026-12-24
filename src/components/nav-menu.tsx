"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { still } from "../lib/flip.js";
import { tabbedOut, useFloating, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ChevronDown, Menu as Bars } from "../lib/icons.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { IconButton } from "./button.js";
import { Dialog } from "./dialog.js";
import { Highlight } from "./menu.js";
import { Reveal } from "./motion.js";
import { useSettings, useWords } from "./provider.js";
import { rove } from "./thumb.js";

export type NavMenuItem = {
  label: ReactNode;
  /** Where it goes. */
  href?: string;
  /** Or what it opens: NavMenuLinks, usually in a grid with a width of its own. */
  content?: ReactNode;
  /** The part of the site being looked at. */
  active?: boolean;
};

export type NavMenuProps = Omit<ComponentProps<"nav">, "children"> & {
  /** What it's the navigation of. */
  label: string;
  items: NavMenuItem[];
  className?: string;
};

const FOCUSABLE = "a[href], button:not(:disabled), input, select, textarea, [tabindex='0']";
const MARGIN = 8;
const GAP = 12;
type Point = { x: number; y: number };

/** Whether the pointer, having left its entry, is still on the way to the panel's near side. */
function headingFor(panel: DOMRect, from: Point, at: Point) {
  const near = panel.top >= from.y ? panel.top : panel.bottom <= from.y ? panel.bottom : null;
  if (near === null) return false;
  const along = (at.y - from.y) / (near - from.y);
  if (along <= 0 || along > 1) return false;
  return at.x >= from.x + (panel.left - from.x) * along - 2 && at.x <= from.x + (panel.right - from.x) * along + 2;
}

const navMenuWords = { expandSidebar: say.expandSidebar };

/**
 * The navigation at the top of a site. Its entries share one panel: from one to
 * the next it moves and changes size, and what's in it slides the same way. On
 * a phone it's a button that opens a sheet.
 */
export function NavMenu({ label, items, className, onPointerMove, onPointerLeave, onKeyDown, onBlur, ...props }: NavMenuProps) {
  const { Link } = useSettings();
  const t = useWords(navMenuWords);
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  /** The last one that was open stays drawn while the panel goes. */
  const [shown, setShown] = useState(0);
  const [slides, setSlides] = useState(false);
  /** The last change was made from the keyboard, so the arrows don't turn. They're just turned. */
  const [quiet, setQuiet] = useState(false);
  const [hovered, setHovered] = useState<HTMLElement | null>(null);
  const [sheet, setSheet] = useState(false);
  const [unfolded, setUnfolded] = useState<number | null>(null);
  /** Opened by a press it stays; opened by hovering it goes with the pointer. */
  const pinned = useRef(false);
  const timer = useRef(0);
  const left = useRef<Point>({ x: 0, y: 0 });
  const springs = useRef<Record<"middle" | "width" | "height" | "tip", LiveSpring> | null>(null);

  const entry = (index: number) => list.current?.querySelector<HTMLElement>(`[data-entry="${index}"]`) ?? null;
  const show = (index: number) => {
    clearTimeout(timer.current);
    setQuiet(still());
    setSlides(open !== null && !still());
    setOpen(index);
    setShown(index);
  };
  const close = () => {
    clearTimeout(timer.current);
    pinned.current = false;
    setQuiet(still());
    setOpen(null);
  };
  const later = (act: () => void, wait: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(act, wait);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const panel = useFloating({
    open: open !== null,
    anchor: () => list.current,
    matchWidth: true,
    gap: GAP,
    onDismiss: (reason) => {
      if (reason === "escape" && open !== null) entry(open)?.focus({ preventScroll: true });
      close();
    },
  });

  /* The panel's box is one element: its middle, its size and its tip each have a spring. */
  const was = useRef(false);
  useIsomorphicLayoutEffect(() => {
    const [box, surface] = [panel.current, face.current];
    const content = box?.querySelector<HTMLElement>(`[data-content="${open}"]`);
    if (open === null || !box || !surface || !content) return void (was.current = false);
    if (!springs.current) {
      const draw = () => {
        const { middle, width, height, tip } = springs.current!;
        const start = middle.value - width.value / 2;
        surface.style.translate = `${start}px 0`;
        surface.style.width = `${width.value}px`;
        surface.style.height = `${height.value}px`;
        arrow.current!.style.translate = `${Math.max(20, Math.min(tip.value - start, width.value - 20))}px 0`;
        box.style.setProperty("--nav-x", `${tip.value}px`);
      };
      const live = () => createSpring(0, () => springs.current && draw(), 0.25);
      springs.current = { middle: live(), width: live(), height: live(), tip: live() };
    }
    const made = springs.current;
    const place = (jump: boolean) => {
      const [bar, button] = [list.current!.getBoundingClientRect(), entry(open)!.getBoundingClientRect()];
      const [width, height] = [content.offsetWidth, content.offsetHeight];
      const tip = button.x + button.width / 2;
      const start = Math.max(MARGIN, Math.min(tip - width / 2, document.documentElement.clientWidth - MARGIN - width));
      box.style.height = `${height}px`;
      const to = { middle: start + width / 2 - bar.x, width, height, tip: tip - bar.x };
      for (const key of ["middle", "width", "height", "tip"] as const) jump ? made[key].jump(to[key]) : made[key].to(to[key], { response: 0.34 });
    };
    place(!was.current || still());
    was.current = true;
    let first = true;
    const observer = new ResizeObserver(() => (first ? (first = false) : place(still())));
    observer.observe(content);
    const onResize = () => place(true);
    addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      removeEventListener("resize", onResize);
    };
  }, [open, panel]);
  useEffect(() => () => Object.values(springs.current ?? {}).forEach((spring) => spring.stop()), []);

  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const over = (event.target as Element).closest<HTMLElement>("[data-entry]");
    const at = { x: event.clientX, y: event.clientY };
    if (!over) return void (panel.current?.contains(event.target as Node) && clearTimeout(timer.current));
    if (over !== hovered) setHovered(over);
    const index = Number(over.dataset.entry);
    if (index === open || open === null) left.current = at;
    if (index === open) return clearTimeout(timer.current);
    const act = items[index].content ? () => show(index) : close;
    if (open === null) return over !== hovered && items[index].content ? later(act, 80) : undefined;
    // On the way to the panel it may cross the entries beside its own. Stopping on one opens it.
    if (headingFor(face.current!.getBoundingClientRect(), left.current, at)) later(act, 140);
    else act();
  };

  const press = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const inside = panel.current?.contains(target);
    const stops = open === null ? [] : [...(panel.current?.querySelectorAll<HTMLElement>(`[data-content="${open}"] :is(${FOCUSABLE})`) ?? [])];
    const go = (to: HTMLElement | null | undefined) => {
      if (!to) return;
      event.preventDefault();
      to.focus();
    };
    // The panel comes after the whole bar in the page. Tab goes through it as if it came after its entry.
    if (event.key === "Tab" && open !== null) {
      if (inside && event.shiftKey && target === stops[0]) return go(entry(open));
      if (inside && !event.shiftKey && target === stops[stops.length - 1]) {
        go(entry(open + 1));
        return close();
      }
      if (!inside && !event.shiftKey && target === entry(open)) return go(stops[0]);
      return;
    }
    if (inside && open !== null && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      const next = stops.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1);
      return go(next < 0 ? entry(open) : stops[Math.min(next, stops.length - 1)]);
    }
    const at = Number(target.closest<HTMLElement>("[data-entry]")?.dataset.entry ?? -1);
    if (at < 0) return;
    if (event.key === "ArrowDown" && items[at].content) {
      event.preventDefault();
      if (open === at) return go(stops[0]);
      pinned.current = true;
      return show(at);
    }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const next = rove(event.key, at, items.length, list.current!);
    if (next === null) return;
    go(entry(next));
    if (open !== null) items[next].content ? show(next) : close();
  };

  const entryClass = "focus-ring press relative flex h-control-md cursor-pointer items-center gap-1 rounded-control px-3.5 text-body whitespace-nowrap transition-colors duration-(--bisel-duration-press)";
  const marked = hovered ?? (open === null ? null : entry(open));
  return (
    <nav
      aria-label={label}
      {...props}
      data-instant={quiet || undefined}
      className={cn("min-w-0", className)}
      onPointerMove={both(onPointerMove, move)}
      onPointerLeave={both(onPointerLeave, (event) => {
        if (event.pointerType !== "mouse") return;
        setHovered(null);
        clearTimeout(timer.current);
        if (open !== null && !pinned.current) later(close, 220);
      })}
      onKeyDown={both(onKeyDown, press)}
      onBlur={both(onBlur, (event) => tabbedOut(event) && close())}
    >
      <ul ref={list} className="relative isolate flex w-max max-md:hidden">
        <Highlight at={marked} className="-z-1 over:rounded-control bg-surface-3" />
        {items.map((item, index) => {
          const look = cn(entryClass, item.active || index === open ? "text-ink" : "text-ink-2 hover:text-ink", item.active && "font-medium");
          return (
            <li key={index}>
              {item.content ? (
                <button
                  type="button"
                  data-entry={index}
                  aria-expanded={index === open}
                  aria-controls={`${id}-${index}`}
                  onClick={() => {
                    if (index === open && pinned.current) return close();
                    pinned.current = true;
                    if (index !== open) show(index);
                  }}
                  className={look}
                >
                  {item.label}
                  <ChevronDown aria-hidden className="bisel-nav-chevron icon-strong -me-1 size-3.5 text-ink-3" />
                </button>
              ) : (
                <Link href={item.href ?? "#"} data-entry={index} aria-current={item.active ? "page" : undefined} className={look}>{item.label}</Link>
              )}
            </li>
          );
        })}
      </ul>
      <div ref={panel} popover="manual" data-slides={slides || undefined} className="bisel-floating bisel-nav-panel max-md:hidden">
        <div ref={face} className="bisel-nav-face floating-surface rounded-card" onClick={(event) => (event.target as Element).closest("a[href]") && !event.metaKey && !event.ctrlKey && close()}>
          <div className="relative h-full overflow-clip rounded-card">
            {items.map((item, index) => item.content && (
              <div key={index} id={`${id}-${index}`} data-content={index} data-place={index === shown ? "on" : index < shown ? "before" : "after"} inert={index !== open} className="bisel-nav-content w-max max-w-[calc(100vw-1rem)]">
                {item.content}
              </div>
            ))}
          </div>
          <span ref={arrow} aria-hidden className="bisel-nav-tip" />
        </div>
      </div>

      <IconButton label={t.expandSidebar} aria-expanded={sheet} onClick={() => setSheet(true)} className="md:hidden"><Bars aria-hidden /></IconButton>
      <Dialog open={sheet} onClose={() => setSheet(false)} sheet dismissible title={label}>
        <ul className="-mx-2 grid">
          {items.map((item, index) => (
            <li key={index} className="border-b border-line last:border-0">
              {item.content ? (
                <>
                  <button type="button" aria-expanded={index === unfolded} onClick={() => { setQuiet(still()); setUnfolded(index === unfolded ? null : index); }} className="focus-ring-inset flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-item px-2 text-start text-title font-medium text-ink">
                    {item.label}
                    <ChevronDown aria-hidden className="bisel-nav-chevron icon-strong size-4 shrink-0 text-ink-3" />
                  </button>
                  <Reveal open={index === unfolded} className="pb-2">{item.content}</Reveal>
                </>
              ) : (
                <Link href={item.href ?? "#"} aria-current={item.active ? "page" : undefined} className="focus-ring-inset flex min-h-12 items-center rounded-item px-2 text-title font-medium text-ink">{item.label}</Link>
              )}
            </li>
          ))}
        </ul>
      </Dialog>
    </nav>
  );
}

export type NavMenuLinkProps = {
  href: string;
  icon?: ReactNode;
  description?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A place to go, in a NavMenu's panel. */
export function NavMenuLink({ href, icon, description, className, children }: NavMenuLinkProps) {
  const { Link } = useSettings();
  return (
    <Link href={href} className={cn("focus-ring-inset flex min-w-0 items-start gap-3 rounded-item p-2.5 transition-colors duration-(--bisel-duration-press) hover:bg-surface-3 active:bg-line", className)}>
      {icon && <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-ink-3 [&>svg]:size-4.5">{icon}</span>}
      <span className="min-w-0">
        <span className="block font-medium text-ink">{children}</span>
        {description && <span className="block text-small text-ink-3">{description}</span>}
      </span>
    </Link>
  );
}
