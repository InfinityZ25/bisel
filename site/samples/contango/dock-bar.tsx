import { Glide, IconButton, Menu, MenuItem, MenuSeparator, Submenu, cn, everyFrame, sound, toast } from "@bisel/react";
import { ChevronDown, ChevronUp, MoreHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { close, fold, isOpen, move, openOn, panels as all, presets, show, titles, type PanelId, type Preset, type Spot } from "./model/desk.js";
import { deskNow, get, set, setDesk, useStore } from "./store.js";

/** The names over a stack: press one and it's in front, take it by the hand and it's put down somewhere else. */

export type Zone = { x: number; y: number; width: number; height: number; to: Spot };
export const change = setDesk;
/** Brings a panel to the front, from wherever it is. Where there isn't room for everything, another one goes. */
export function reveal(panel: PanelId) {
  set((now) => ({ fore: [panel, ...now.fore.filter((each) => each !== panel)].slice(0, 4), back: null }));
  change((desk) => show(desk, panel));
}
/** Something has been picked out of a panel, and the chart shows it. If it's behind that panel it comes forward, and Escape is the way back. */
export function toChart() {
  const desk = deskNow(get());
  const over = desk.flatMap(({ stacks }) => stacks).find(({ panels }) => panels.includes("chart"));
  if (!isOpen(desk, "chart") || !over || over.shown === "chart") return;
  reveal("chart");
  set({ back: over.shown });
}

/** Follows a name that's been taken off its bar, and finds where it would go. */
export function useCarry(area: RefObject<HTMLDivElement | null>) {
  const [zone, setZone] = useState<Zone | null>(null);
  const [carried, setCarried] = useState<PanelId | null>(null);
  const over = useRef<AbortController | null>(null);
  useEffect(() => () => over.current?.abort(), []);

  const find = (x: number, y: number): Zone | null => {
    const frame = area.current!.getBoundingClientRect();
    for (const element of area.current!.querySelectorAll<HTMLElement>("[data-stack]")) {
      const box = element.getBoundingClientRect();
      if (x < box.left - 3 || x > box.right + 3 || y < box.top - 3 || y > box.bottom + 3) continue;
      const [column, stack] = element.dataset.stack!.split("|").map(Number);
      const [left, top] = [box.left - frame.left, box.top - frame.top];
      const [across, down] = [(x - box.left) / box.width, (y - box.top) / box.height];
      const whole = { x: left, y: top, width: box.width, height: box.height };
      // On the bar it's among the names. Near an edge it's beside, over or under.
      if (y - box.top < 34) return { ...whole, to: { column, stack, how: "into" } };
      if (across < 0.16) return { x: left, y: 0, width: box.width * 0.45, height: frame.height, to: { column, how: "before" } };
      if (across > 0.84) return { x: left + box.width * 0.55, y: 0, width: box.width * 0.45, height: frame.height, to: { column, how: "after" } };
      if (down < 0.3) return { ...whole, height: box.height / 2, to: { column, stack, how: "above" } };
      if (down > 0.7) return { ...whole, y: top + box.height / 2, height: box.height / 2, to: { column, stack, how: "below" } };
      return { ...whole, to: { column, stack, how: "into" } };
    }
    return null;
  };

  const carry = (event: React.PointerEvent<HTMLElement>, panel: PanelId) => {
    if (event.button || event.pointerType === "touch") return;
    const from = { x: event.clientX, y: event.clientY };
    const name = event.currentTarget;
    const box = name.getBoundingClientRect();
    over.current?.abort();
    const held = new AbortController();
    over.current = held;
    let ghost: HTMLElement | null = null;
    let found: Zone | null = null;
    let key = "";
    const at = { x: from.x, y: from.y };
    const done = () => {
      held.abort();
      ghost?.remove();
      setZone(null);
      setCarried(null);
    };
    const options = { signal: held.signal };
    addEventListener("pointermove", (moved) => {
      at.x = moved.clientX;
      at.y = moved.clientY;
      if (!ghost) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < 6) return;
        ghost = name.cloneNode(true) as HTMLElement;
        ghost.className = "contango-ghost floating-surface";
        ghost.removeAttribute("id");
        ghost.setAttribute("aria-hidden", "true");
        area.current!.append(ghost);
        setCarried(panel);
        sound("tap", { volume: 0.4 });
        // It goes with the hand, once a frame.
        everyFrame(() => {
          const frame = area.current?.getBoundingClientRect();
          if (held.signal.aborted || !frame) return false;
          ghost!.style.transform = `translate(${at.x - frame.left - (from.x - box.left)}px, ${at.y - frame.top - (from.y - box.top)}px)`;
          return true;
        });
      }
      found = find(at.x, at.y);
      const next = found ? JSON.stringify(found.to) : "";
      if (next === key) return;
      key = next;
      setZone(found);
    }, options);
    addEventListener("pointerup", () => {
      if (ghost && found) {
        const before = deskNow(get());
        const { to } = found;
        change((desk) => move(desk, panel, to));
        if (deskNow(get()) !== before) sound("drop", { volume: 0.5 });
      }
      done();
    }, options);
    addEventListener("pointercancel", done, options);
    addEventListener("keydown", (pressed) => {
      if (pressed.key !== "Escape") return;
      pressed.preventDefault();
      done();
    }, { ...options, capture: true });
  };
  return { zone, carried, carry };
}

type BarProps = { column: number; stack: number; shown: PanelId; panels: PanelId[]; folded: boolean; /** Only for now, as there's no room for it. */ squeezed: boolean; carry: (event: React.PointerEvent<HTMLElement>, panel: PanelId) => void };
export function Bar({ column, stack, shown, panels, folded, squeezed, carry }: BarProps) {
  const turn = () => (squeezed ? reveal(shown) : change((desk) => fold(desk, shown)));
  return (
    <header
      className={cn("flex h-8 items-center gap-1 bg-surface-2 ps-1 pe-0.5", !folded && "border-b border-line")}
      onDoubleClick={(event) => event.target === event.currentTarget && turn()}
      // One stop for the keys, and the arrows go along it: the names, then what's done with the one in front.
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        const all = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
        const from = all.indexOf(event.target as HTMLElement);
        if (!by || from < 0) return;
        event.preventDefault();
        const next = all[(from + by + all.length) % all.length];
        next.focus();
        if (next.dataset.tab) reveal(next.dataset.tab as PanelId);
      }}
    >
      <div role="tablist" aria-label="What’s here" className="relative isolate flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
        {panels.length > 1 && <Glide watch={`${shown}|${panels.join()}`} className="-z-1 rounded-item bg-surface-3" />}
        {panels.map((panel) => (
          <button
            key={panel}
            type="button"
            role="tab"
            aria-selected={panel === shown}
            tabIndex={panel === shown ? 0 : -1}
            aria-controls={panel === shown && !folded ? `contango-${panel}` : undefined}
            data-tab={panel}
            onPointerDown={(event) => carry(event, panel)}
            onClick={() => reveal(panel)}
            className={cn("focus-ring-inset h-6 shrink-0 cursor-grab rounded-item px-2 text-small whitespace-nowrap select-none active:cursor-grabbing touch:h-10", panel === shown ? "font-medium text-ink" : "text-ink-3 hover:text-ink")}
          >{titles[panel]}</button>
        ))}
      </div>
      <IconButton tabIndex={-1} label={folded ? `Unfold ${titles[shown].toLowerCase()}` : `Fold ${titles[shown].toLowerCase()}`} size="sm" className="size-6.5" onClick={turn}>{folded ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}</IconButton>
      <More column={column} stack={stack} shown={shown} />
    </header>
  );
}

function More({ column, stack, shown }: { column: number; stack: number; shown: PanelId }) {
  const desk = useStore(deskNow);
  const missing = all.filter((panel) => !openOn(desk).includes(panel));
  const others = desk.flatMap(({ stacks }, at) => stacks.flatMap((each, place) => (at === column && place === stack ? [] : [{ column: at, stack: place, name: each.panels.map((panel) => titles[panel]).join(", ") }])));
  const to = (spot: Spot) => change((now) => move(now, shown, spot));
  const put = () => {
    const before = deskNow(get());
    change((now) => close(now, shown));
    toast(`${titles[shown]} is off the desk`, { action: { label: "Put it back", onSelect: () => change(() => before) } });
  };
  return (
    <Menu label={`${titles[shown]}: where it goes`} trigger={<IconButton tabIndex={-1} label={`Move or close ${titles[shown].toLowerCase()}`} size="sm" className="size-6.5"><MoreHorizontal aria-hidden /></IconButton>}>
      <Submenu label="Move it behind">{others.map((other) => <MenuItem key={`${other.column}|${other.stack}`} onSelect={() => to({ column: other.column, stack: other.stack, how: "into" })}>{other.name}</MenuItem>)}</Submenu>
      <MenuItem onSelect={() => to({ column, how: "before" })}>A column to the left</MenuItem>
      <MenuItem onSelect={() => to({ column, how: "after" })}>A column to the right</MenuItem>
      <MenuItem onSelect={() => to({ column, stack, how: "below" })}>Half of this one, underneath</MenuItem>
      {missing.length > 0 && <><MenuSeparator /><Submenu label="Put here">{missing.map((panel) => <MenuItem key={panel} onSelect={() => change((now) => { const next = show(now, panel); return move(next, panel, { column, stack, how: "into" }); })}>{titles[panel]}</MenuItem>)}</Submenu></>}
      <MenuSeparator />
      <MenuItem icon={<X aria-hidden />} disabled={openOn(desk).length < 2} onSelect={put}>Take it off the desk</MenuItem>
    </Menu>
  );
}

/** Back to how a desk was drawn, with a way back from there. */
export function resetDesk() {
  const { desk, desks, slims } = get();
  if (!(desk in presets)) return;
  const { [desk]: _, ...others } = slims;
  set({ desks: { ...desks, [desk]: presets[desk as Preset] }, slims: others });
  toast(`${desk} is as it was drawn`, { action: { label: "Undo", onSelect: () => set((now) => ({ desks: { ...now.desks, [desk]: desks[desk] }, slims: { ...now.slims, ...(slims[desk] && { [desk]: slims[desk] }) } })) } });
}
