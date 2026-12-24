"use client";

import { MoreHorizontal } from "lucide-react";
import { Fragment, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";

import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu.js";
import { useBisel } from "./provider.js";
import { Glide, rove } from "./thumb.js";
import { TipBubble } from "./tooltip.js";

type ToolBase = {
  id: string;
  /** What it does, in a word or two. Shown on hover, and beside its icon in the menu. */
  label: string;
  disabled?: boolean;
};

/** Does something. */
export type ToolbarAction = ToolBase & { icon: ReactNode; onSelect: () => void };
/** On or off, apart from the others: bold, a grid. */
export type ToolbarToggle = ToolBase & { icon: ReactNode; pressed: boolean; onPressedChange: (pressed: boolean) => void };
/** One of a few: where the text goes, which tool is in hand. */
export type ToolbarChoice = ToolBase & { value: string; onValueChange: (value: string) => void; options: { value: string; label: string; icon: ReactNode }[] };
export type ToolbarItem = ToolbarAction | ToolbarToggle | ToolbarChoice;

export type ToolbarProps = {
  /** What the tools are for. */
  label: string;
  /** In groups, with a line between two. The first ones stay longest when there's less room. */
  groups: ToolbarItem[][];
  className?: string;
};

const face = "focus-ring-inset press relative grid size-control-sm shrink-0 cursor-pointer place-items-center rounded-control text-ink-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 [&>svg]:size-4";

function Tool({ id, label, stop, onStop, disabled, onClick, className, children, ...props }: { id: string; label: string; stop: boolean; onStop: (id: string) => void; disabled?: boolean; onClick: () => void; className?: string; children: ReactNode } & ({ "aria-pressed"?: boolean; role?: undefined } | { role: "radio"; "aria-checked": boolean })) {
  const button = useRef<HTMLButtonElement>(null);
  return (
    <button ref={button} type="button" data-tool={id} aria-label={label} tabIndex={stop ? 0 : -1} disabled={disabled} onFocus={() => onStop(id)} onClick={onClick} className={cn(face, className)} {...props}>
      {children}
      <TipBubble lazy anchor={() => button.current}>{label}</TipBubble>
    </button>
  );
}

/**
 * Tools for what's on screen, in one bar. The arrows move along it and Tab
 * leaves it. What doesn't fit goes into a menu at the end, from the last to the
 * first, and comes back when there's room.
 */
export function Toolbar({ label, groups, className }: ToolbarProps) {
  const { t } = useBisel();
  const outer = useRef<HTMLDivElement>(null);
  const items = groups.flatMap((group, at) => group.map((item, index) => ({ item, first: index === 0 && at > 0, group: at })));
  const [room, setRoom] = useState({ fits: items.length, ready: false });
  const [stop, setStop] = useState<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    const element = outer.current!;
    const measure = () => {
      const widths = [...element.querySelectorAll<HTMLElement>("[data-unit]")].map((unit) => unit.offsetWidth);
      const more = element.querySelector<HTMLElement>("[data-more]")!.offsetWidth;
      const whole = element.clientWidth - 4;
      let used = widths.reduce((sum, width) => sum + width, 0);
      let fits = widths.length;
      while (fits > 0 && used + (fits < widths.length ? more : 0) > whole) used -= widths[(fits -= 1)];
      setRoom((now) => (now.fits === fits && now.ready ? now : { fits, ready: now.ready }));
    };
    measure();
    // What was away before anybody saw it doesn't go in front of them.
    const frame = requestAnimationFrame(() => setRoom((now) => ({ ...now, ready: true })));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items.length]);

  const { fits } = room;
  const shown = items.slice(0, fits);
  const away = items.slice(fits);
  const ids = [...shown.flatMap(({ item }) => (item.disabled ? [] : "options" in item ? item.options.map((option) => `${item.id}/${option.value}`) : [item.id])), ...(away.length ? ["more"] : [])];
  const at = stop && ids.includes(stop) ? stop : ids[0];
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tool = (event.target as HTMLElement).closest<HTMLElement>("[data-tool]")?.dataset.tool;
    if (!tool || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const next = rove(event.key, ids.indexOf(tool), ids.length, event.currentTarget);
    if (next === null) return;
    event.preventDefault();
    outer.current?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(ids[next])}"]`)?.focus();
  };
  const common = (id: string) => ({ id, stop: id === at, onStop: setStop });

  const draw = (item: ToolbarItem) => {
    if ("options" in item)
      return (
        <div role="radiogroup" aria-label={item.label} className="relative isolate flex">
          <Glide watch={item.value} className="-z-1 rounded-control bg-accent-soft" />
          {item.options.map((option) => (
            <Tool key={option.value} {...common(`${item.id}/${option.value}`)} role="radio" aria-checked={option.value === item.value} label={option.label} disabled={item.disabled} onClick={() => item.onValueChange(option.value)} className={option.value === item.value ? "text-accent-ink hover:text-accent-ink not-in-data-thumb:bg-accent-soft" : undefined}>
              {option.icon}
            </Tool>
          ))}
        </div>
      );
    if ("pressed" in item)
      return (
        <Tool {...common(item.id)} aria-pressed={item.pressed} label={item.label} disabled={item.disabled} onClick={() => item.onPressedChange(!item.pressed)} className={cn("isolate", item.pressed && "text-accent-ink hover:text-accent-ink")}>
          <span aria-hidden data-on={item.pressed || undefined} className="bisel-tool-on absolute inset-0 -z-1 rounded-control bg-accent-soft" />
          {item.icon}
        </Tool>
      );
    return <Tool {...common(item.id)} label={item.label} disabled={item.disabled} onClick={item.onSelect} className="active:bg-surface-3">{item.icon}</Tool>;
  };

  return (
    <div ref={outer} className={cn("flex w-full min-w-0", className)}>
      <div role="toolbar" aria-label={label} data-ready={room.ready || undefined} onKeyDown={onKeyDown} className="bisel-toolbar raised flex max-w-full min-w-0 rounded-control p-0.5">
        <div className="flex min-w-0 overflow-clip rounded-control">
          {items.map(({ item, first }, index) => (
            <span key={item.id} data-away={index >= fits || undefined} inert={index >= fits} className="bisel-tool-unit">
              <span className="min-w-0 overflow-clip">
                <span data-unit className="flex w-max items-center">
                  {first && <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line-strong" />}
                  {draw(item)}
                </span>
              </span>
            </span>
          ))}
        </div>
        <span data-away={!away.length || undefined} inert={!away.length} className="bisel-tool-unit shrink-0">
          <span className="min-w-0 overflow-clip">
            <span data-more className="flex w-max items-center">
              {fits > 0 && <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line-strong" />}
              <Menu label={t.more} trigger={<button type="button" data-tool="more" aria-label={t.more} tabIndex={at === "more" ? 0 : -1} onFocus={() => setStop("more")} className={cn(face, "aria-expanded:bg-surface-3 aria-expanded:text-ink active:bg-surface-3")}><MoreHorizontal aria-hidden /></button>}>
                {away.map(({ item, group }, index) => (
                  <Fragment key={item.id}>
                    {index > 0 && away[index - 1].group !== group && <MenuSeparator />}
                    {"options" in item ? (
                      <>
                        <MenuLabel>{item.label}</MenuLabel>
                        {item.options.map((option) => <MenuItem key={option.value} icon={option.icon} checked={option.value === item.value} disabled={item.disabled} onSelect={() => item.onValueChange(option.value)}>{option.label}</MenuItem>)}
                      </>
                    ) : "pressed" in item ? (
                      <MenuItem icon={item.icon} checked={item.pressed} disabled={item.disabled} onSelect={() => item.onPressedChange(!item.pressed)}>{item.label}</MenuItem>
                    ) : (
                      <MenuItem icon={item.icon} disabled={item.disabled} onSelect={item.onSelect}>{item.label}</MenuItem>
                    )}
                  </Fragment>
                ))}
              </Menu>
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}
