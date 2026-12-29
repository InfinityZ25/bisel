import { Glide, ToggleButton, cn } from "@bisel/react";
import { memo, useEffect, useRef, useState, type CSSProperties, type Dispatch, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";

import { PAINTED, STEPS, tracks, type Channel, type Pattern, type Step } from "./data.js";
import { heardOn } from "./engine.js";
import { holdCursor } from "./hand.js";
import type { Change } from "./machine.js";
import { say } from "./note.js";

const columns = Array.from({ length: STEPS }, (_, step) => step);
const beats = [0, 1, 2, 3].map((beat) => columns.slice(beat * 4, beat * 4 + 4));
const LEAST = 0.1;
const percent = (value: number) => `${Math.round(value * 100)} %`;
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

type StepsProps = {
  pattern: Pattern;
  channels: Channel[];
  selected: number;
  /** Which eight steps a phone shows. */
  page: number;
  onPage: (page: number) => void;
  dispatch: Dispatch<Change>;
  /** Plays a sound now, when nothing else is. */
  onTry: (track: number, hard: number) => void;
  onHit: (track: number) => void;
  className?: string;
};

/** Eight tracks of sixteen keys. Press one and slide to paint; on one that's lit, slide up and down to say how hard. */
export function Steps({ pattern, channels, selected, page, onPage, dispatch, onTry, onHit, className }: StepsProps) {
  const root = useRef<HTMLDivElement>(null);
  /** The one key of all of them that Tab stops at. */
  const [cursor, setCursor] = useState({ track: 0, step: 0 });
  const onPointerDown = usePainting(root, { pattern, dispatch, onTry, onTake: setCursor });

  const goTo = (track: number, step: number) => {
    setCursor({ track, step });
    dispatch({ type: "select", track });
    onPage(step < STEPS / 2 ? 0 : 1);
    root.current?.querySelector<HTMLElement>(`[data-key="${track}-${step}"]`)?.focus({ preventScroll: true });
  };
  /** Tab may arrive at a key that's on the other page. */
  const onFocus = (event: FocusEvent) => {
    const step = Number((event.target as HTMLElement).dataset.col ?? NaN);
    if (!Number.isNaN(step) && Math.floor(step / 8) !== page) onPage(Math.floor(step / 8));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const key = (event.target as Element).closest<HTMLElement>("[data-key]");
    if (!key || event.metaKey || event.ctrlKey || event.altKey) return;
    const [track, step] = key.dataset.key!.split("-").map(Number);
    const value = pattern.tracks[track][step];
    if (event.shiftKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      if (!value) return;
      const next = between(Math.round(value * 10 + (event.key === "ArrowUp" ? 1 : -1)) / 10, LEAST, 1);
      dispatch({ type: "step", track, step, value: next, fresh: !event.repeat });
      say(`${tracks[track].name} ${step + 1}`, percent(next));
      return onTry(track, next);
    }
    const last = STEPS - 1;
    const to = { ArrowRight: [track, (step + 1) % STEPS], ArrowLeft: [track, (step + last) % STEPS], ArrowDown: [(track + 1) % tracks.length, step], ArrowUp: [(track + tracks.length - 1) % tracks.length, step], Home: [track, 0], End: [track, last] }[event.key];
    if (!to) return;
    event.preventDefault();
    goTo(to[0], to[1]);
  };

  return (
    <section ref={root} aria-label="Steps" style={{ "--page": page } as CSSProperties} onPointerDown={onPointerDown} onKeyDown={onKeyDown} onFocus={onFocus} className={cn("sixteen-steps relative isolate", className)}>
      <Glide watch={selected} className="-z-1 rounded-control raised" />
      <div aria-hidden className="sixteen-row sixteen-count text-micro text-ink-3 tabular-nums">
        <span />
        <div className="sixteen-window"><div className="sixteen-lane">{beats.map((steps, beat) => <div key={beat} className="sixteen-beat">{steps.map((step) => <span key={step} data-col={step} className={cn("sixteen-led", step % 4 === 0 && "font-semibold text-ink-2")}>{step + 1}</span>)}</div>)}</div></div>
        <span />
      </div>
      {tracks.map((track, index) => (
        <Row key={track.id} index={index} steps={pattern.tracks[index]} channel={channels[index]} heard={heardOn(channels, index)} selected={selected === index} stop={cursor.track === index ? cursor.step : null} dispatch={dispatch} onHit={onHit} />
      ))}
    </section>
  );
}

type RowProps = { index: number; steps: Step[]; channel: Channel; heard: boolean; selected: boolean; /** Where Tab stops, if it's in this row. */ stop: number | null; dispatch: Dispatch<Change>; onHit: (track: number) => void };

const Row = memo(function Row({ index, steps, channel, heard, selected, stop, dispatch, onHit }: RowProps) {
  const { name, short } = tracks[index];
  return (
    <div role="group" aria-label={name} data-silent={!heard || undefined} className="sixteen-row">
      <button type="button" data-selected={selected || undefined} aria-current={selected || undefined} onPointerDown={(event) => event.button === 0 && onHit(index)} onClick={(event) => event.detail === 0 && onHit(index)} className={cn("sixteen-name press focus-ring-inset relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-control ps-2.5 pe-3 text-start text-small font-medium select-none max-md:text-caption", heard ? (selected ? "text-ink" : "text-ink-2 hover:text-ink") : "text-ink-3")}>
        <span aria-hidden data-lamp={index} className="sixteen-lamp" />
        <span className="sr-only">Play</span>
        <span className="min-w-0 flex-1 truncate max-md:hidden">{name}</span>
        <span className="min-w-0 flex-1 truncate md:hidden">{short}</span>
        <span aria-hidden className="text-micro font-medium text-ink-3 tabular-nums max-md:hidden">{index + 1}</span>
      </button>
      <div className="sixteen-window"><div className="sixteen-lane">
        {beats.map((columns, beat) => (
          <div key={beat} className="sixteen-beat">
            {columns.map((step) => <Key key={step} track={index} step={step} value={steps[step]} stop={stop === step} dispatch={dispatch} />)}
          </div>
        ))}
      </div></div>
      <MuteSolo index={index} channel={channel} dispatch={dispatch} className="sixteen-silencers grid-cols-2 max-md:hidden" />
    </div>
  );
});

/** Two small keys that light up: a track that's silenced, and one that's heard alone. */
export function MuteSolo({ index, channel, dispatch, className }: { index: number; channel: Channel; dispatch: Dispatch<Change>; className?: string }) {
  const name = tracks[index].name.toLowerCase();
  const face = "h-full min-h-0 w-full px-0 text-caption";
  return (
    <div className={cn("grid gap-1.5", className)}>
      <ToggleButton size="sm" aria-label={`Mute ${name}`} pressed={channel.mute} onPressedChange={(mute) => dispatch({ type: "channel", track: index, to: { mute } })} className={face}>M</ToggleButton>
      <ToggleButton size="sm" aria-label={`Solo ${name}`} pressed={channel.solo} onPressedChange={(solo) => dispatch({ type: "channel", track: index, to: { solo } })} className={face}>S</ToggleButton>
    </div>
  );
}

type KeyProps = { track: number; step: number; value: Step; stop: boolean; dispatch: Dispatch<Change> };

const Key = memo(function Key({ track, step, value, stop, dispatch }: KeyProps) {
  // Going out, a key keeps the level it had.
  const level = useRef(value || PAINTED);
  if (value) level.current = value;
  return (
    <button
      type="button"
      data-key={`${track}-${step}`}
      data-col={step}
      data-on={value ? "" : undefined}
      tabIndex={stop ? 0 : -1}
      aria-pressed={value > 0}
      aria-label={`${tracks[track].name}, step ${step + 1}${value ? `, ${percent(value)}` : ""}`}
      // A hand's press has been dealt with as it came down. This one is Enter's, or a screen reader's.
      onClick={(event) => event.detail === 0 && dispatch({ type: "step", track, step, value: value ? 0 : PAINTED, fresh: true })}
      style={{ "--col": step, "--hit": level.current } as CSSProperties}
      className="sixteen-key raised focus-ring rounded-control"
    >
      <span className="sixteen-light" />
      <span className="sixteen-flash" />
    </button>
  );
});

type Cell = { track: number; step: number };
type Painting = { pattern: Pattern; dispatch: Dispatch<Change>; onTry: (track: number, hard: number) => void; onTake: (cell: Cell) => void };

/**
 * One press does three things, and the hand says which. On a dark key it
 * lights it, and every other it slides over. On a lit one: let go, and it goes
 * out; slide along, and that wipes; slide up or down, and the light in the key
 * follows the finger.
 */
function usePainting(root: React.RefObject<HTMLElement | null>, props: Painting) {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);

  return (event: PointerEvent) => {
    const element = root.current;
    if (!element || event.button !== 0 || release.current || !(event.target as Element).closest(".sixteen-window")) return;
    // Where every key is, measured once: the hand is faster than the page.
    const rows = tracks.map((_, track) => element.querySelector(`[data-key="${track}-0"]`)!.getBoundingClientRect());
    const pane = element.querySelector("[data-key]")!.closest(".sixteen-window")!.getBoundingClientRect();
    const places = columns.map((step) => ({ step, box: element.querySelector(`[data-key="0-${step}"]`)!.getBoundingClientRect() })).filter(({ box }) => box.left > pane.left - 4 && box.right < pane.right + 4);
    /** The key under a point, or the nearest one to a point in a gap. */
    const under = (x: number, y: number): Cell | null => {
      const near = (from: number, to: number, at: number) => Math.max(from - at, at - to, 0);
      const across = places.reduce((best, each) => (near(each.box.left, each.box.right, x) < near(best.box.left, best.box.right, x) ? each : best));
      const track = rows.reduce((best, box, index) => (near(box.top, box.bottom, y) < near(rows[best].top, rows[best].bottom, y) ? index : best), 0);
      return near(across.box.left, across.box.right, x) > 14 || near(rows[track].top, rows[track].bottom, y) > 14 ? null : { track, step: across.step };
    };
    const taken = under(event.clientX, event.clientY);
    if (!taken) return;
    const keyOf = (cell: Cell) => element.querySelector<HTMLElement>(`[data-key="${cell.track}-${cell.step}"]`)!;
    const valueOf = (cell: Cell) => values.get(`${cell.track}-${cell.step}`) ?? latest.current.pattern.tracks[cell.track][cell.step];
    // What this stroke has set, which the page may not have caught up with.
    const values = new Map<string, number>();
    let fresh = true;
    const set = (cell: Cell, value: number) => {
      if (valueOf(cell) === value) return false;
      values.set(`${cell.track}-${cell.step}`, value);
      latest.current.dispatch({ type: "step", ...cell, value, fresh });
      fresh = false;
      return true;
    };

    const begun = valueOf(taken);
    let doing: "paint" | "wipe" | "level" | null = begun ? null : "paint";
    let from = { x: event.clientX, y: event.clientY };
    let down: HTMLElement | null = null;
    /** Where the hand has the light's edge, which may be past the key's. */
    let level = begun;
    let letGoCursor: (() => void) | null = null;
    const sink = (cell: Cell | null) => {
      const key = cell && keyOf(cell);
      if (key === down) return;
      down?.removeAttribute("data-down");
      key?.setAttribute("data-down", "");
      down = key;
    };
    const visit = (cell: Cell | null) => {
      sink(cell);
      if (!cell) return;
      if (doing === "wipe") set(cell, 0);
      else if (!valueOf(cell) && set(cell, PAINTED)) latest.current.onTry(cell.track, PAINTED);
    };

    latest.current.onTake(taken);
    sink(taken);
    if (doing === "paint") visit(taken);

    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      for (const point of moved.getCoalescedEvents?.().length ? moved.getCoalescedEvents() : [moved]) {
        const [dx, dy] = [point.clientX - from.x, point.clientY - from.y];
        if (!doing) {
          if (Math.hypot(dx, dy) < 4) continue;
          doing = Math.abs(dy) > Math.abs(dx) ? "level" : "wipe";
          if (doing === "level") letGoCursor = holdCursor("ns-resize");
          else visit(taken);
        }
        if (doing === "level") {
          // The light's edge moves exactly as the hand does.
          level -= dy / rows[taken.track].height;
          from = { x: point.clientX, y: point.clientY };
          const value = Math.round(between(level, LEAST, 1) * 100) / 100;
          set(taken, value);
          say(`${tracks[taken.track].name} ${taken.step + 1}`, percent(value));
          continue;
        }
        // A quick hand skips over keys: go along the line it took.
        const parts = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
        for (let part = 1; part <= parts; part += 1) visit(under(from.x + (dx * part) / parts, from.y + (dy * part) / parts));
        from = { x: point.clientX, y: point.clientY };
      }
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      sink(null);
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      if (cancelled) return;
      if (!doing) set(taken, 0);
      if (doing === "level") latest.current.onTry(taken.track, valueOf(taken));
    };
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && end(false);
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end(true);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
  };
}
