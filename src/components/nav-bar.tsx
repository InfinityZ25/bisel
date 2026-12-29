"use client";

import { useRef, useState, type ComponentProps, type CSSProperties, type MouseEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { prefersReducedMotion } from "../lib/spring.js";

import { Modal } from "./dialog.js";
import { Reveal } from "./motion.js";
import { NavMenu, type NavMenuItem } from "./nav-menu.js";
import { useSettings, useWords } from "./provider.js";

export type NavBarProps = Omit<ComponentProps<"header">, "children"> & {
  /** What it's the navigation of. */
  label: string;
  /** Whose site it is, at the start: a name, a mark, usually a link home. It gives way first, down to a few letters. */
  brand: ReactNode;
  /** Where it goes, and what it opens: the same as a NavMenu's. Where they don't all fit they're in the sheet, as on a phone. */
  items: NavMenuItem[];
  /** At the end, for one or two buttons. On a phone they're at the foot of the sheet. */
  actions?: ReactNode;
  /**
   * What becomes of it as the page goes under: a bar that blurs what passes
   * towards the edge, a pill that closes up and rises off the page, three
   * pieces that run together into one, or a printed box, with all that opens
   * from it in print as well.
   */
  variant?: "bar" | "floating" | "split" | "ink";
  /** Goes away on the way down the page and comes back on the way up. */
  hides?: boolean;
  /** A line that says how much of the page has been read. It stays when the bar goes. */
  progress?: boolean;
};

/** Between what's in the pill once it has closed up, before the first of it and after the last. */
const [GAP, START, END] = [20, 20, 8];
/** The least of a name that's still a name, before the links make room for it. */
const LEAST = 96;
/** How far down the printed box comes up from its rule. */
const PAST = 20;
const words = { expandSidebar: say.expandSidebar, close: say.close };

/** What the element scrolls with: the nearest box that scrolls, or the page. */
function scrollerOf(element: Element) {
  for (let at = element.parentElement; at && at !== document.body && at !== document.documentElement; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return document.scrollingElement ?? document.documentElement;
}

/**
 * The top of a site or an app. It's as far along as the page is: every part of
 * it is tied to the scroll and stops and turns round with it. Put it first in
 * what scrolls.
 */
export function NavBar({ label, brand, items, actions, variant = "bar", hides = false, progress = false, className, ref, ...props }: NavBarProps) {
  const { Link } = useSettings();
  const t = useWords(words);
  const [root, row] = [useRef<HTMLElement>(null), useRef<HTMLDivElement>(null)];
  const [open, setOpen] = useState(false);
  /** Where the bar is in the window, as it opens: from there it grows. */
  /** What the sheet opens from: the bar's own shape, and from where its name and its button are in it to where they are in the sheet. */
  const [from, setFrom] = useState({ shape: "0px", name: "0px", button: "0px" });
  const [unfolded, setUnfolded] = useState<number | null>(null);
  const gathers = variant === "floating" || variant === "split";

  // Whether it all fits, and where each piece ends up. Worked out once for each width of the window, so scrolling only has to move them.
  useIsomorphicLayoutEffect(() => {
    const box = row.current!;
    const pieces = [...box.querySelectorAll<HTMLElement>(":scope > .bisel-navbar-piece")];
    const acting = box.querySelector<HTMLElement>(".bisel-navbar-actions");
    return onSize([box, ...pieces, ...(acting ? [acting] : [])], () => {
      const look = getComputedStyle(box);
      const links = pieces[1].offsetWidth;
      const left = box.clientWidth - Number.parseFloat(look.paddingLeft) - Number.parseFloat(look.paddingRight) - links - (acting?.offsetWidth ?? 0) - Number.parseFloat(look.columnGap) * (acting ? 2 : 1);
      // As wide as all that's left for it, the name would like more.
      const tight = links > 0 && left < LEAST && pieces[0].offsetWidth >= left - 1;
      root.current!.toggleAttribute("data-tight", tight);
      const narrow = tight || !links;
      if (!narrow) setOpen(false);
      if (!gathers) return;
      const room = box.clientWidth;
      const mirrored = look.direction === "rtl";
      const [gap, start, end] = variant === "split" ? [0, 0, 0] : [GAP, START, END];
      // Counted from where the line starts. Which way that is, the styles know.
      const all = pieces.map((piece, index) => ({ index, width: index === 1 && narrow ? 0 : piece.offsetWidth, from: mirrored ? room - piece.offsetLeft - piece.offsetWidth : piece.offsetLeft })).filter(({ width }) => width);
      const wide = all.reduce((sum, { width }) => sum + width, 0) + gap * (all.length - 1) + start + end;
      const closes = !narrow && wide < room && !prefersReducedMotion();
      const margin = closes ? (room - wide) / 2 : 0;
      return () => {
        const set = (name: string, value: number) => box.style.setProperty(name, `${value.toFixed(1)}px`);
        box.toggleAttribute("data-closes", closes);
        set("--navbar-margin", margin);
        let at = margin + start;
        for (const { index, width, from } of all) {
          const to = closes || index === 0 ? at : index === 2 ? room - end - width : from;
          set(`--navbar-to-${index}`, to - from);
          at += width + gap;
        }
      };
    });
  }, [variant, gathers, Boolean(actions)]);

  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const scroller = scrollerOf(element);
    const tied = CSS.supports("animation-timeline: scroll()");
    const prints = variant === "ink";
    if (tied && !hides && !prints) return;
    const page = scroller === document.scrollingElement;
    let last = scroller.scrollTop;
    const move = () => {
      const top = scroller.scrollTop;
      if (!tied) {
        element.style.setProperty("--navbar-at", String(Math.max(0, top) / 16));
        element.style.setProperty("--navbar-read", String(top / Math.max(1, scroller.scrollHeight - scroller.clientHeight)));
      }
      if (prints) element.toggleAttribute("data-past", top > PAST);
      // A nudge is not a change of mind, and what's in use doesn't go.
      if (Math.abs(top - last) < 6) return;
      if (hides) element.toggleAttribute("data-away", top > last && top > 120 && !element.querySelector(":focus-visible, [aria-expanded=true]"));
      last = top;
    };
    move();
    const target = page ? document : scroller;
    target.addEventListener("scroll", move, { passive: true });
    return () => target.removeEventListener("scroll", move);
  }, [hides, variant]);

  const show = (event: MouseEvent<HTMLElement>) => {
    const { clientWidth } = document.documentElement;
    const box = (row.current!.querySelector(".bisel-navbar-surface") ?? root.current!).getBoundingClientRect();
    const by = (element: Element, start: boolean) => {
      const { left, right, top, height } = element.getBoundingClientRect();
      return `${start ? `calc(${left}px - 1.25rem)` : `calc(1.25rem - ${clientWidth - right}px)`} calc(${top + height / 2}px - var(--navbar) / 2)`;
    };
    const ltr = getComputedStyle(root.current!).direction === "ltr";
    setFrom({
      shape: [box.top, clientWidth - box.right, innerHeight - box.bottom, box.left].map((side) => `${Math.max(0, side)}px`).join(" "),
      name: by(row.current!.querySelector(".bisel-navbar-brand")!, ltr),
      button: by(event.currentTarget, !ltr),
    });
    setOpen(true);
  };
  const line = progress && <span aria-hidden className="bisel-navbar-line" />;
  const lines = (crossed: boolean) => <span aria-hidden className={cn("bisel-navbar-lines", crossed && "bisel-navbar-cross")}><i /><i /></span>;
  const round = "bisel-navbar-narrow focus-ring grid size-control-md shrink-0 cursor-pointer place-items-center rounded-control text-ink";
  // Nothing at the end of a wide bar without actions, so nothing under it either.
  const cell = ["", "bisel-navbar-wide", actions ? "" : "bisel-navbar-narrow"];
  // A name that has to give way ends in dots, and keeps the ring round it.
  const name = <div className="bisel-navbar-brand flex min-w-0 items-center whitespace-nowrap">{typeof brand === "string" ? <span>{brand}</span> : brand}</div>;
  // The longest word in the sheet says how large they can all be.
  const longest = Math.max(8, ...items.flatMap((item) => (typeof item.label === "string" ? item.label.split(/\s+/).map((word) => word.length) : [])));
  return (
    <header ref={useMergedRefs(root, ref)} data-variant={variant} onFocus={() => root.current?.removeAttribute("data-away")} className={cn("bisel-navbar pointer-events-none sticky top-0 z-20", variant === "ink" && "bisel-theme", className)} {...props}>
      <div className="bisel-navbar-slide layered">
        {variant === "bar" && (
          <>
            {[0, 1, 2].map((index) => <span key={index} aria-hidden className="bisel-navbar-haze" />)}
            <span aria-hidden className="bisel-navbar-tint" />
          </>
        )}
        <div ref={row} data-last={!actions || undefined} className="bisel-navbar-row relative isolate mx-auto grid h-full max-w-6xl items-center justify-between gap-x-4">
          {variant !== "bar" && (
            <span aria-hidden className="bisel-navbar-surface">
              {/* A pill that changes width and keeps its ends round is two of them, one from each side. Their edges go under both. */}
              {gathers && ["start", "middle", "end"].map((side) => <i key={side} className="bisel-navbar-shade" data-side={side} />)}
              {gathers && ["start", "end"].map((side) => <i key={side} className="bisel-navbar-fill" data-side={side} />)}
              {line}
            </span>
          )}
          {/* From the back: the shadows, the edges of the necks, what they're made of, and the necks. */}
          {variant === "split" && ["shade", "rim", "fill", "neck"].flatMap((part) => (part === "shade" || part === "fill" ? cell.map((hidden, index) => <span key={part + index} aria-hidden data-cell={index} className={cn(`bisel-navbar-${part}`, hidden)} />) : ["start", "end"].map((side) => <span key={part + side} aria-hidden data-cell="1" data-side={side} data-rim={part === "rim" || undefined} className="bisel-navbar-neck bisel-navbar-wide" />)))}
          <div data-cell="0" className="bisel-navbar-piece pointer-events-auto grid min-w-0 items-center text-title font-semibold text-ink">{name}</div>
          <div data-cell="1" className={cn("bisel-navbar-piece pointer-events-auto grid items-center", cell[1])}>
            <NavMenu label={label} items={items} />
          </div>
          <div data-cell="2" className={cn("bisel-navbar-piece pointer-events-auto flex shrink-0 items-center gap-2", cell[2])}>
            {actions && <div className="bisel-navbar-actions bisel-navbar-wide flex items-center gap-2">{actions}</div>}
            <button type="button" aria-label={t.expandSidebar} aria-expanded={open} aria-haspopup="dialog" onClick={show} className={round}>{lines(false)}</button>
          </div>
        </div>
      </div>
      {(variant === "bar" || hides) && line}
      <Modal open={open} onClose={() => setOpen(false)} style={{ "--navsheet-from": from.shape } as CSSProperties} className="bisel-navsheet bisel-navbar-narrow over:m-0 over:h-dvh over:max-h-none over:w-full over:max-w-none over:rounded-none">
        <div className="flex min-h-full flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <h2 className="sr-only">{label}</h2>
          <div className="flex h-(--navbar) shrink-0 flex-row-reverse items-center justify-between gap-4 text-title font-semibold">
            <button type="button" aria-label={t.close} data-dialog-close onClick={() => setOpen(false)} className={cn("bisel-navsheet-end", round)} style={{ "--by": from.button } as CSSProperties}>{lines(true)}</button>
            <div className="bisel-navsheet-end min-w-0" style={{ "--by": from.name } as CSSProperties}>{name}</div>
          </div>
          <nav aria-label={label} className="bisel-navsheet-body flex-1 pt-4">
            <ul style={{ "--longest": longest, "--taken": items.some((item) => item.content) ? "5.5rem" : "2.5rem" } as CSSProperties}>
              {items.map((item, index) => {
                const word = <span className="bisel-navsheet-word"><span className="bisel-navsheet-letters">{item.label}</span></span>;
                return (
                  <li key={index} style={{ "--index": index } as CSSProperties}>
                    {item.content ? (
                      <>
                        <button type="button" aria-expanded={index === unfolded} data-instant={still() || undefined} onClick={() => setUnfolded(index === unfolded ? null : index)} className="bisel-navsheet-entry focus-ring-inset flex w-full cursor-pointer items-center justify-between gap-4 rounded-item text-start">
                          {word}
                          <span aria-hidden className="bisel-navsheet-plus"><i /><i /></span>
                        </button>
                        <Reveal open={index === unfolded} className="-mx-2.5 pb-4">{item.content}</Reveal>
                      </>
                    ) : (
                      <Link href={item.href ?? "#"} aria-current={item.active ? "page" : undefined} className="bisel-navsheet-entry focus-ring-inset flex w-full items-center rounded-item">{word}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          {actions && <div className="bisel-navsheet-foot flex flex-wrap gap-2 pt-8" style={{ "--index": items.length } as CSSProperties}>{actions}</div>}
        </div>
      </Modal>
    </header>
  );
}
