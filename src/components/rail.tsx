"use client";

import { Fragment, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { createFlow, dropPath } from "../lib/flow.js";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Pin } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";

import { Reveal } from "./motion.js";
import { PlaceBadge, PlaceIcon, PlaceLink, PlaceNews, placeId, usePlaces, type Place, type WhereProps } from "./place.js";
import { useWords } from "./provider.js";
import { rove } from "./thumb.js";
import { TipBubble } from "./tooltip.js";

export type RailProps = Omit<ComponentProps<"nav">, "children" | "defaultValue"> &
  WhereProps & {
    /** The same list a TabBar takes. Neighbours with the same `group` stand under its name. */
    places: Place[];
    /** Above them: whose app it is. The first thing in it stays when the rest is shut, as wide as an icon. */
    header?: ReactNode;
    /** Below them, laid out the same way: who you are, say. */
    footer?: ReactNode;
    /** Open for good, with the page beside it making room. */
    open?: boolean;
    /** Open for good from the start. */
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Shut, it opens over the page while a pointer or the keyboard is in it, and the button at its foot keeps it there. Or it opens only with that button, and then each icon says its name by itself. */
    opens?: "pointer" | "button";
    /** Each group can be put away under its name. */
    folds?: boolean;
    /** The groups that are put away at first, by name. */
    defaultFolded?: string[];
    className?: string;
  };

/** On the way across it to somewhere else, a pointer hasn't asked for anything. */
const ENTER_MS = 90;
/** And past its edge for a moment it hasn't left. */
const LEAVE_MS = 220;
/** How near an end of the list a row may be and still be seen whole: that's where it fades. */
const CLEAR = 32;

/** The selection: a drop round the icon, and behind the words what it leaves. */
function bead(root: HTMLElement) {
  const list = root.querySelector<HTMLElement>(".bisel-rail-list")!;
  const path = list.querySelector<SVGPathElement>(".bisel-rail-bead path")!;
  const strip = list.querySelector<HTMLElement>(".bisel-rail-strip")!;
  const glow = list.querySelector<HTMLElement>(".bisel-rail-glow")!;
  const flow = createFlow(draw);
  /** How far it reaches from the middle to either side. Put away with its group it's only a dash. */
  const girth = flow.spring();
  let [middle, round, lively] = [0, 0, 0];
  /** As long as it is at one end of its way or the other. Only past that is it pulled out of shape: a drop that turns into a dash just gets smaller. */
  let whole = 0;
  let known: Element | null = null;
  /** Each with its icon as it is, and once more as it is on the drop. */
  let cells: { rest: HTMLElement; lit: HTMLElement; top: number; height: number; width: number }[] = [];
  let seen = false;

  function draw() {
    const { low, high, at, speed } = flow;
    const stretch = (Math.max(0, high - low - whole) / (Math.max(24, whole) * 1.5)) * (speed < 0 ? -1 : 1);
    const drop = { middle, half: girth.value, round, stretch, upright: true };
    path.setAttribute("d", dropPath({ ...drop, low, high }));
    glow.style.transform = strip.style.transform = `translateY(${at.toFixed(2)}px)`;
    // Its light has its shape only at rest.
    glow.style.opacity = String(girth.value > 12 ? Math.max(0, 1 - 3 * Math.abs(stretch)) : 0);
    // The colours turn exactly at its edge: the one is cut out in its shape, and the other round it.
    for (const { rest, lit, top, height, width } of cells) {
      const shape = low < top + height && high > top ? dropPath({ ...drop, low: low - top, high: high - top }) : "";
      if (!shape && !lit.style.clipPath) continue;
      // Once it's there it's all on it, also what sticks out: a long count isn't one colour here and another there.
      const there = low < top + 0.5 && high > top + height - 0.5 && girth.value > width / 2 - 0.5;
      lit.style.clipPath = there ? "none" : shape && `path("${shape}")`;
      rest.style.clipPath = there ? "inset(50%)" : shape && `path(evenodd, "M-99-99H${width + 99}V${height + 99}H-99Z${shape}")`;
    }
  }

  /** Where it belongs: round the icon of the place you're in, or on the name of the group that's put away with it. */
  function find() {
    round = parseFloat(getComputedStyle(strip).borderTopLeftRadius) || 0;
    const at = list.querySelector("[data-holds] .bisel-rail-rule") ?? list.querySelector("[data-on] .bisel-rail-cell");
    const outer = list.getBoundingClientRect();
    /** As it's laid out, also while the page draws it larger or smaller than that. */
    const share = list.offsetHeight / outer.height || 1;
    const placed = (element: Element) => {
      const { top, height, width } = element.getBoundingClientRect();
      return { top: (top - outer.top) * share, height: height * share, width: width * share };
    };
    cells = [...list.querySelectorAll(".bisel-rail-cell")].map((cell) => {
      const [rest, lit] = cell.children as unknown as HTMLElement[];
      return { rest, lit, ...placed(cell) };
    });
    root.toggleAttribute("data-nowhere", !at);
    root.toggleAttribute("data-dash", Boolean(at?.matches(".bisel-rail-rule")));
    if (!at) return void cells.forEach(({ rest, lit }) => (rest.style.clipPath = lit.style.clipPath = ""));
    middle = placed(path.ownerSVGElement!).width / 2;
    const box = placed(at);
    return { at, from: box.top, to: box.top + box.height, half: box.width / 2 };
  }

  /** Where you are has to be seen. Only its own list is moved for it, never the page. */
  function bring({ from, to }: { from: number; to: number }, instant: boolean) {
    const scroller = list.parentElement!;
    const { clientHeight } = scroller;
    /** From the top of what's seen to the top of the list. */
    const off = list.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    const [top, bottom] = [from + off - CLEAR, to + off + CLEAR];
    seen = clientHeight > 0;
    const by = top < 0 ? top : Math.max(0, Math.min(bottom - clientHeight, top));
    if (seen && Math.abs(by) > 1) scroller.scrollBy({ top: by, behavior: instant ? "instant" : "smooth" });
  }

  return {
    go() {
      lively = Number(getComputedStyle(root).getPropertyValue("--bisel-lively")) || 0;
      const to = find();
      const instant = still() || !known;
      root.toggleAttribute("data-at-once", keyboardInitiated());
      if (to?.at === known && !flow.moving && !instant) return this.stay();
      known = to?.at ?? null;
      if (!to) return;
      bring(to, instant);
      whole = Math.max(flow.goal, to.to - to.from);
      if (instant) {
        flow.put(to.from, to.to);
        flow.together(() => girth.jump(to.half));
        return draw();
      }
      flow.to(to.from, to.to, { lively });
      girth.to(to.half, { response: 0.3 });
    },
    /** The rows have moved under it: a group's opening, or the window has another height. */
    stay() {
      const to = find();
      if (!to) return;
      // It has come out only now, with more room than there was before.
      if (!seen) bring(to, true);
      if (flow.moving) return flow.to(to.from, to.to, { lively });
      flow.put(to.from, to.to);
      if (girth.velocity === 0) flow.together(() => girth.jump(to.half));
      draw();
    },
    stop() {
      flow.stop();
      girth.stop();
    },
  };
}

/** Open while something's in it. Nothing's drawn again for it: it's one attribute. Kept open it's there as well, so that let go of it shuts once it's left and not under the hand. */
function usePeek(root: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!on || !element) return;
    const listening = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (yes: boolean, after = 0, instant = false) => {
      clearTimeout(timer);
      const set = () => {
        element.toggleAttribute("data-at-once", instant);
        element.toggleAttribute("data-peek", yes);
      };
      if (after) timer = setTimeout(set, after);
      else set();
    };
    const hear = <K extends keyof HTMLElementEventMap>(type: K, handle: (event: HTMLElementEventMap[K]) => void) => element.addEventListener(type, handle, listening);
    hear("pointerenter", (event) => event.pointerType === "mouse" && show(true, element.matches("[data-peek], [data-open]") ? 0 : ENTER_MS));
    hear("pointerleave", (event) => event.pointerType === "mouse" && !element.querySelector(":focus-visible") && show(false, LEAVE_MS));
    hear("focusin", (event) => (event.target as Element).matches(":focus-visible") && show(true, 0, true));
    hear("focusout", (event) => !element.contains(event.relatedTarget as Node | null) && !element.matches(":hover") && show(false, 0, keyboardInitiated()));
    hear("keydown", (event) => event.key === "Escape" && element.hasAttribute("data-peek") && show(false, 0, true));
    return () => {
      clearTimeout(timer);
      listening.abort();
      element.removeAttribute("data-peek");
    };
  }, [root, on]);
}

/** A name for what's shut, under the pointer. */
function Tip({ children }: { children: ReactNode }) {
  const here = useRef<HTMLSpanElement>(null);
  return <><span ref={here} hidden /><TipBubble lazy side="right" anchor={() => here.current?.parentElement?.querySelector("a, button") ?? null}>{children}</TipBubble></>;
}

const railWords = { collapseSidebar: say.collapseSidebar, expandSidebar: say.expandSidebar, keepOpen: say.keepOpen };

/**
 * The places of an app down the side of a wide screen: icons that open into
 * words. Shut, it takes the room of the icons, and opens over the page without
 * moving any of it. What shows where you are flows from one to the next.
 */
export function Rail({ label, places, value, defaultValue, onValueChange, header, footer, open: given, defaultOpen = false, onOpenChange, opens = "pointer", folds = false, defaultFolded = [], className, ref, onKeyDown, ...props }: RailProps) {
  const t = useWords(railWords);
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const [current, go] = usePlaces({ value, defaultValue, onValueChange });
  const [own, setOwn] = useState(defaultOpen);
  const open = given ?? own;
  const [folded, setFolded] = useState(() => new Set(defaultFolded));
  usePeek(root, opens === "pointer");

  const groups: { name?: string; places: Place[] }[] = [];
  for (const place of places) {
    const last = groups.at(-1);
    if (last && last.name === place.group) last.places.push(place);
    else groups.push({ name: place.group, places: [place] });
  }

  const engine = useRef<ReturnType<typeof bead> | null>(null);
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const made = bead(element);
    engine.current = made;
    made.go();
    element.setAttribute("data-ready", "");
    // The strip is a hair smaller inside where the theme is rounder: that's how a new shape is heard of.
    const stop = onSize(element.querySelectorAll(".bisel-rail-list, .bisel-rail-strip"), () => () => made.stay());
    return () => {
      engine.current = null;
      stop();
      made.stop();
      element.removeAttribute("data-ready");
    };
  }, []);
  const layout = `${current}\n${[...folded].join("\n")}\n${places.map(placeId).join("\n")}`;
  useIsomorphicLayoutEffect(() => engine.current?.go(), [layout]);

  const toggle = () => {
    const element = root.current!;
    element.toggleAttribute("data-at-once", keyboardInitiated());
    setOwn(!open);
    onOpenChange?.(!open);
  };
  const named = !open && opens === "button";
  /** Under the pointer it's open already, and what's left to ask is that it stays. */
  const keeps = opens === "pointer";
  const button = keeps ? t.keepOpen : open ? t.collapseSidebar : t.expandSidebar;

  return (
    <nav
      {...props}
      ref={useMergedRefs(root, ref)}
      aria-label={label}
      data-open={open || undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const from = (event.target as Element).closest<HTMLElement>(".bisel-rail-place, .bisel-rail-fold");
        if (event.defaultPrevented || !from || !root.current) return;
        const all = [...root.current.querySelectorAll<HTMLElement>(".bisel-rail-list :is(.bisel-rail-place, .bisel-rail-fold)")].filter((each) => !each.closest("[inert]"));
        const next = rove(event.key, all.indexOf(from), all.length, root.current);
        if (next === null) return;
        event.preventDefault();
        all[next].focus();
      }}
      className={cn("bisel-rail", className)}
    >
      <div className="bisel-rail-window">
        <span aria-hidden className="bisel-rail-lift" />
        <div className="bisel-rail-panel">
          <div className="bisel-rail-inner">
            {header && <div className="bisel-rail-end">{header}</div>}
            <div className="bisel-rail-scroll fade-y">
              <div className="bisel-rail-list">
                <span aria-hidden className="bisel-rail-strip" />
                <span aria-hidden className="bisel-rail-glow" />
                <svg aria-hidden className="bisel-rail-bead">
                  <defs><linearGradient id={`${id}-face`} x2="0" y2="1"><stop /><stop offset=".5" /><stop offset="1" /></linearGradient></defs>
                  <path fill={`url(#${id}-face)`} />
                </svg>
                {groups.map(({ name, places }, index) => {
                  const shut = folds && name !== undefined && folded.has(name);
                  const rows = (
                    <ul id={`${id}-${index}`}>
                      {places.map((place) => {
                        const on = placeId(place) === current;
                        return (
                          <li key={placeId(place)} data-on={on ? "" : undefined}>
                            <PlaceLink place={place} current={on} go={go} className="bisel-rail-place">
                              <span className="bisel-rail-cell">
                                <span aria-hidden className="bisel-rail-rest"><PlaceIcon place={{ ...place, chosenIcon: undefined }} look="still" /><PlaceBadge>{place.badge}</PlaceBadge></span>
                                <span aria-hidden className="bisel-rail-lit"><PlaceIcon place={place} look="solid" /><PlaceBadge>{place.badge}</PlaceBadge></span>
                              </span>
                              <span className="bisel-rail-word">{place.label}</span>
                              <PlaceNews>{place.badge}</PlaceNews>
                              {place.badge !== undefined && place.badge !== true && place.badge !== 0 && <span aria-hidden className="bisel-rail-count">{place.badge}</span>}
                            </PlaceLink>
                            {named && <Tip>{place.label}</Tip>}
                          </li>
                        );
                      })}
                    </ul>
                  );
                  if (name === undefined) return <Fragment key={index}>{rows}</Fragment>;
                  const heading = <><span aria-hidden className="bisel-rail-rule" /><span className="bisel-rail-name">{name}</span></>;
                  return (
                    <div key={name} role="group" aria-label={name} data-holds={shut && places.some((place) => placeId(place) === current) ? "" : undefined}>
                      {folds ? (
                        <>
                          <button type="button" aria-expanded={!shut} aria-controls={shut ? undefined : `${id}-${index}`} className="bisel-rail-fold" onClick={() => setFolded((now) => { const next = new Set(now); if (!next.delete(name)) next.add(name); return next; })}>
                            {heading}
                            <ChevronDown aria-hidden className="icon-strong" />
                          </button>
                          {named && <Tip>{name}</Tip>}
                          <Reveal open={!shut}>{rows}</Reveal>
                        </>
                      ) : (
                        <><div aria-hidden className="bisel-rail-fold">{heading}</div>{rows}</>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="bisel-rail-foot">
              {footer && <div className="bisel-rail-end">{footer}</div>}
              <div>
                <button type="button" aria-label={button} aria-pressed={keeps ? open : undefined} onClick={toggle} className="bisel-rail-place">
                  <span className="bisel-rail-cell">
                    {keeps ? <Pin aria-hidden className="bisel-rail-pin" /> : <span className="bisel-swap rtl:-scale-x-100"><PanelLeftClose aria-hidden data-hidden={!open || undefined} /><PanelLeftOpen aria-hidden data-hidden={open || undefined} /></span>}
                  </span>
                  <span className="bisel-rail-word">{button}</span>
                </button>
                {named && <Tip>{t.expandSidebar}</Tip>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
