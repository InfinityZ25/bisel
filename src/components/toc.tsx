"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { still } from "../lib/flip.js";
import { createSpring } from "../lib/spring.js";

import { useWords } from "./provider.js";

export type ContentsItem = {
  /** The id of its heading in the page. */
  id: string;
  label: ReactNode;
  /** How deep it is: 1 for a part, 2 for a part of a part. */
  level?: number;
};

export type ContentsProps = {
  items: ContentsItem[];
  /** The line over the list. "On this page" when left out. */
  title?: ReactNode;
  /** Pixels at the top of the page that something covers, like a bar that stays. */
  offset?: number;
  className?: string;
};

const scroller = (element: Element): Element | null => {
  for (let at = element.parentElement; at && at !== document.body && at !== document.documentElement; at = at.parentElement) if (/(auto|scroll|hidden)/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
  return null;
};

const contentsWords = { onThisPage: say.onThisPage };

/**
 * The page's headings, with a mark beside the ones being read. It follows the
 * scroll, and stretches over every part that's in view.
 */
export function Contents({ items, title, offset = 0, className }: ContentsProps) {
  const t = useWords(contentsWords);
  const list = useRef<HTMLDivElement>(null);
  const key = items.map((item) => item.id).join(" ");

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const mark = element.querySelector<HTMLElement>("[data-mark]")!;
    const links = [...element.querySelectorAll<HTMLAnchorElement>("a")];
    let [top, bottom] = [0, 0];
    const draw = () => {
      mark.style.translate = `0 ${top}px`;
      mark.style.height = `${Math.max(0, bottom - top)}px`;
    };
    const ends = [createSpring(0, (at) => { top = at; draw(); }, 0.2), createSpring(0, (at) => { bottom = at; draw(); }, 0.2)];
    let frame = 0;
    let seen = "";
    const read = () => {
      frame = 0;
      const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
      const box = headings.find(Boolean) && scroller(headings.find(Boolean)!);
      const area = box?.getBoundingClientRect();
      const [from, to] = area ? [area.top, area.bottom] : [offset, innerHeight];
      const tops = headings.map((heading) => heading?.getBoundingClientRect().top ?? Infinity);
      // A part goes on until the next heading. A sliver at the bottom isn't being read yet.
      let on = links.filter((_, index) => tops[index] < to - 48 && (tops[index + 1] ?? Infinity) > from + 24);
      if (!on.length && links.length) on = [links[0]];
      const now = on.map((link) => link.hash).join(" ");
      if (now === seen) return;
      const quiet = !seen || still();
      seen = now;
      for (const link of links) link.toggleAttribute("data-on", on.includes(link));
      links.forEach((link) => (link === on[0] ? link.setAttribute("aria-current", "location") : link.removeAttribute("aria-current")));
      const places = [on[0].offsetTop, on[on.length - 1].offsetTop + on[on.length - 1].offsetHeight];
      mark.hidden = false;
      places.forEach((at, end) => (quiet ? ends[end].jump(at) : ends[end].to(at, { response: 0.34 })));
    };
    const later = () => (frame ||= requestAnimationFrame(read));
    read();
    // Scrolls don't bubble, but they can be caught on the way down, whatever scrolls.
    document.addEventListener("scroll", later, { capture: true, passive: true });
    const observer = new ResizeObserver(() => {
      seen = "";
      later();
    });
    observer.observe(element);
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", later, true);
      observer.disconnect();
      ends.forEach((end) => end.stop());
    };
  }, [key, offset]);

  // The browser goes there as it always does, only not in one jump.
  const go = (event: MouseEvent, id: string) => {
    const heading = document.getElementById(id);
    if (!heading || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const box = scroller(heading);
    const behavior = still() ? "instant" : "smooth";
    if (box) {
      // Inside a box that scrolls by itself, the page around it stays where it is.
      event.preventDefault();
      const above = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
      return box.scrollBy({ top: heading.getBoundingClientRect().top - box.getBoundingClientRect().top - above, behavior });
    }
    const root = document.documentElement;
    root.style.scrollBehavior = behavior === "smooth" ? behavior : "";
    setTimeout(() => (root.style.scrollBehavior = ""), 900);
  };

  return (
    <nav aria-label={typeof title === "string" ? title : t.onThisPage} className={cn("min-w-0 text-small", className)}>
      <p className="pb-2 font-medium text-ink">{title ?? t.onThisPage}</p>
      <div ref={list} className="relative">
        <span aria-hidden className="absolute inset-y-0 start-0 w-px rounded-full bg-line" />
        <span aria-hidden data-mark hidden className="absolute start-[-0.5px] top-0 w-0.5 rounded-full bg-accent" />
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={(event) => go(event, item.id)}
                style={{ paddingInlineStart: `${0.875 + ((item.level ?? 1) - 1) * 0.75}rem` }}
                className="focus-ring-inset block rounded-e-mark py-1 text-ink-3 transition-colors duration-(--bisel-duration-base) hover:text-ink data-on:text-ink touch:py-3"
              >
                <span className="line-clamp-2">{item.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
