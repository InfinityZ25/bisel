"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode, type RefObject } from "react";

import { centre, useCentred } from "../lib/centre.js";
import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, project, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";

import type { ButtonSize } from "./button.js";
import { useFieldGroup, useFormReset } from "./field.js";
import { Glide, rove } from "./thumb.js";

export type SegmentedOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  /** Needed when the label is only an icon. */
  name?: string;
  disabled?: boolean;
};

export type SegmentedProps<T extends string = string> = Omit<ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  /** What is being chosen. In a Field, whose label says so, it can be left out. */
  label?: string;
  options: SegmentedOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  size?: ButtonSize;
  /** As wide as its row, the segments sharing it. */
  full?: boolean;
  /** Adds the value to the form around it. */
  name?: string;
  className?: string;
};

const heights: Record<ButtonSize, string> = { sm: "h-control-sm text-caption [&_svg]:size-3.5", md: "h-control-md text-small [&_svg]:size-4", lg: "h-control-lg text-body [&_svg]:size-4.5" };

/**
 * Lets the selection be taken in hand and slid over the options. It stays under
 * the finger, taking the width of whatever it's over, and when it's let go it
 * settles on the nearest one that way. Glide places it the rest of the time;
 * this only borrows it.
 */
function useSlide(root: RefObject<HTMLElement | null>, { chosen, over, choose }: { chosen: unknown; over: (index: number | null) => void; choose: (index: number) => void }) {
  const spring = useRef<LiveSpring | null>(null);
  const release = useRef<(() => void) | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const latest = useRef({ over, choose });
  useIsomorphicLayoutEffect(() => {
    latest.current = { over, choose };
  });
  // Glide has just put it where the choice is. It gets there by itself.
  useIsomorphicLayoutEffect(() => redraw.current?.(), [chosen]);
  useEffect(() => () => {
    release.current?.();
    spring.current?.stop();
  }, []);

  return (event: PointerEvent<HTMLElement>) => {
    const group = root.current;
    const thumb = group?.querySelector<HTMLElement>(":scope > .bisel-thumb");
    const pressed = (event.target as Element).closest("[aria-checked=true]");
    if (!group || !thumb || thumb.hidden || !pressed || isOff(pressed) || event.button !== 0 || release.current) return;
    // On its way somewhere, it's caught where it is.
    const caught = Boolean(redraw.current);
    spring.current?.stop();

    const segments = [...group.querySelectorAll<HTMLButtonElement>(":scope > [role=radio]")];
    const places = segments.flatMap((segment, index) => (isOff(segment) ? [] : [{ index, middle: segment.offsetLeft + segment.offsetWidth / 2, width: segment.offsetWidth }])).sort((a, b) => a.middle - b.middle);
    const [first, last] = [places[0], places[places.length - 1]];
    const drawn = getComputedStyle(thumb);
    const seen = () => parseFloat(drawn.translate) + parseFloat(drawn.width) / 2;
    let from = seen();
    const scrolled = group.scrollLeft;
    const speed = velocityTracker();
    let letGoCursor: (() => void) | null = null;
    let pointer = event.clientX;
    let middle = from;
    let nearest = -1;

    /** The one the middle is over, or nearest to. */
    const away = (place: (typeof places)[number], x: number) => Math.abs(place.middle - x) - place.width / 2;
    const under = (x: number) => places.reduce((best, place) => (away(place, x) < away(best, x) ? place : best));
    const draw = (x: number) => {
      const next = places.findIndex((place) => place.middle >= x);
      const [a, b] = next === -1 ? [last, last] : next === 0 ? [first, first] : [places[next - 1], places[next]];
      // Between two it's between their widths. Past an end it can't leave the groove, so it's pressed against it.
      const past = a === b ? rubberband(x - a.middle, 14, 0.25) : 0;
      const width = a === b ? a.width - Math.abs(past) : a.width + ((b.width - a.width) * (x - a.middle)) / (b.middle - a.middle);
      thumb.style.width = `${width}px`;
      thumb.style.translate = `${(a === b ? a.middle + past : x) - (width + past) / 2}px ${thumb.style.translate.split(" ")[1] ?? 0}`;
    };

    group.setAttribute("data-held", "press");
    redraw.current = caught ? () => draw(middle) : null;
    const follow = () => {
      if (!letGoCursor) return;
      middle = from + pointer - event.clientX + group.scrollLeft - scrolled;
      draw(middle);
      const place = under(middle);
      if (place.index === nearest) return;
      nearest = place.index;
      latest.current.over(nearest);
      // In a row that scrolls, the ones out of sight come along.
      centre(group, segments[nearest]);
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      pointer = moved.clientX;
      if (!letGoCursor) {
        if (Math.abs(pointer - event.clientX) < 3) return;
        letGoCursor = holdCursor("grabbing");
        // It may have gone on sliding under a finger that only pressed.
        from = seen();
        group.setAttribute("data-held", "drag");
        redraw.current = () => draw(middle);
      }
      speed.add(moved.timeStamp, moved.clientX);
      follow();
    };
    /** The middle of the one that's chosen now. */
    const stands = () => {
      const segment = group.querySelector<HTMLElement>(":scope > [aria-checked=true]");
      return segment ? segment.offsetLeft + segment.offsetWidth / 2 : middle;
    };
    /** Sends it on from where it is, and lets Glide have it again once it's there. */
    const settle = (goal: number, thrown = 0) => {
      const settling: LiveSpring = createSpring(middle, (x, velocity) => {
        draw(x);
        if (x !== settling.target || velocity !== 0) return;
        // Had the choice been turned down, it goes back to the one that stands.
        if (Math.abs(stands() - x) > 0.5) return settling.to(stands());
        redraw.current = null;
        group.removeAttribute("data-held");
      }, 0.1);
      spring.current = settling;
      redraw.current = () => {
        draw(settling.value);
        if (Math.abs(stands() - settling.target) < 0.5) return;
        if (keyboardInitiated()) settling.jump(stands());
        else settling.to(stands());
      };
      group.setAttribute("data-held", "loose");
      settling.to(goal, { damping: Math.abs(thrown) > 300 ? 0.82 : 1, velocity: thrown });
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      letGoCursor?.();
      group.removeEventListener("scroll", follow);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      if (!letGoCursor && caught) return settle(stands());
      if (!letGoCursor) return group.removeAttribute("data-held");
      const thrown = speed.velocity();
      latest.current.over(null);
      if (cancelled) return settle(stands(), thrown);
      const goal = under(middle + project(thrown, 0.99));
      settle(goal.middle, thrown);
      swallowClick();
      latest.current.choose(goal.index);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      // Held still for a moment before letting go, it isn't thrown.
      speed.add(up.timeStamp, up.clientX);
      end(false);
    };
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end(true);
    group.addEventListener("scroll", follow);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
  };
}

/** One of a few, seen side by side: a view, a period, a unit. Two to five short words. Press one, or slide the selection over them. */
export function Segmented<T extends string>({ label, options, value, defaultValue, onValueChange, size = "md", full, name, className, onKeyDown, ...props }: SegmentedProps<T>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value);
  // Under the selection while it's being slid, and not chosen yet.
  const [over, setOver] = useState<number | null>(null);
  const chosen = value ?? own;
  const { name: sent, ...group } = useFieldGroup({ ...props, name, "aria-label": label ?? props["aria-label"] });
  const some = options.some((option) => option.value === chosen);
  const choose = (next: T) => {
    setOwn(next);
    if (next !== chosen) onValueChange?.(next);
  };
  // A choice that the page keeps is the page's to put back, unless it says what to.
  useFormReset(root, () => choose(defaultValue ?? value ?? options[0]?.value));
  const take = useSlide(root, {
    chosen,
    over: setOver,
    choose: (index) => {
      choose(options[index].value);
      document.getElementById(`${id}-${options[index].value}`)?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    },
  });

  useCentred(root, chosen);

  // A grid and not a flex: inside somebody's grid, WebKit gives a flex the width of all its options and nothing scrolls.
  return (
    <div
      role="radiogroup"
      {...group}
      onKeyDown={both(onKeyDown, (event) => {
        const usable = options.filter((option) => !option.disabled);
        const next = rove(event.key, usable.findIndex((option) => option.value === chosen), usable.length, event.currentTarget);
        if (next === null) return;
        event.preventDefault();
        choose(usable[next].value);
        document.getElementById(`${id}-${usable[next].value}`)?.focus();
      })}
      className={cn("bisel-segmented inline-grid max-w-full min-w-0 shrink-0 rounded-control forced-colors:border", heights[size], full ? "grid w-full" : "w-fit", className)}
    >
      <div ref={root} onPointerDown={take} className="fade-x relative flex min-w-0 items-stretch overflow-x-auto rounded-control p-0.5 [scrollbar-width:none]">
        {some && <Glide watch={chosen} className={cn("raised rounded-[max(0px,calc(var(--bisel-radius-control)-2px))] in-[fieldset:disabled]:opacity-50", options.find((option) => option.value === chosen)?.disabled && "opacity-50")} />}
        {options.map((option, index) => {
          const on = option.value === chosen;
          // With nothing chosen the first is where Tab arrives.
          const stop = on || (!some && index === options.findIndex((each) => !each.disabled));
          return (
            <button
              key={option.value}
              id={`${id}-${option.value}`}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={option.name}
              disabled={option.disabled}
              tabIndex={stop ? 0 : -1}
              onClick={() => choose(option.value)}
              className={cn(
                "focus-ring-inset relative inline-flex max-w-full shrink-0 items-center justify-center gap-1.5 rounded-[max(0px,calc(var(--bisel-radius-control)-2px))] px-3 font-medium whitespace-nowrap transition-[color] duration-(--bisel-duration-base) select-none disabled:cursor-not-allowed disabled:opacity-50",
                on ? "raised cursor-grab touch-pan-y in-data-thumb:border-0 in-data-thumb:bg-transparent in-data-thumb:bg-none in-data-thumb:shadow-none" : "cursor-pointer active:text-ink",
                (over === null ? on : over === index) ? "text-ink" : "text-ink-2 hover:text-ink",
                full && "min-w-0 flex-1",
              )}
            >
              {option.icon}
              {typeof option.label === "string" ? <span className="truncate">{option.label}</span> : option.label}
            </button>
          );
        })}
      </div>
      {sent && <input type="hidden" name={sent} value={chosen} />}
    </div>
  );
}
