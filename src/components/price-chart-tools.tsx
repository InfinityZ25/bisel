"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { chartActions, chartTools, color as colorWord, dashed, deleteDrawings, delete_, draw as drawWord, drawingAt, drawingName, drawnLook, duplicate, hideDrawings, indicatorName, indicators as indicatorsWord, lock, lookName, overPrices, pause, placeWith, play, redo, replay as replayWord, replayBack, replayLeave, replayPick, replaySpeed, replayStep, snapToBars, thickness, underPrices, undo, unlock, writeHere } from "../lib/say.js";
import { ChartSpline, Copy, EyeOff, Lock, LockOpen, Magnet, Pause, Pencil as PencilIcon, Play, Redo2, Rewind, Ruler, StepBack, StepForward, Trash2, Undo2 } from "../lib/icons.js";
import { KINDS, kindToken } from "../lib/plot/ink.js";
import type { Bars } from "../lib/plot/market/bars.js";
import { colorsOf, kinds, type Indicator, type IndicatorKind } from "../lib/plot/market/kinds.js";
import type { Look, Market } from "../lib/plot/market/market.js";
import { createPencil, type Pencil, type PencilOf, type Tool } from "../lib/plot/market/pencil.js";
import type { Clock } from "../lib/plot/time.js";

import { IconButton } from "./button.js";
import { ColorSwatches } from "./color-picker.js";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu.js";
import { Popover } from "./popover.js";
import { useColors } from "./price-chart-settings.js";
import { useWords } from "./provider.js";
import { TipBubble } from "./tooltip.js";

export { createPencil, type Pencil, type PencilOf };

/*
 * Everything round a price chart that's for working on it: what it's drawn as,
 * its indicators, what to draw with, and playing it again. A chart that's only
 * looked at never fetches any of this.
 */

/** What Lucide has no icon for, in its own hand. `solid` is what's filled in. */
const Glyph = ({ d, solid }: { d: string; solid?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide">
    <path d={d} />
    {solid && <path d={solid} fill="currentColor" />}
  </svg>
);
const dot = (x: number, y: number) => `M${x - 2} ${y}a2 2 0 1 0 4 0a2 2 0 1 0-4 0`;
const toolIcons: Record<Tool, ReactNode> = {
  point: <Glyph d="M12 3v18M3 12h18" />,
  line: <Glyph d={`${dot(5, 19)}${dot(19, 5)}M6.5 17.5 17.5 6.5`} />,
  ray: <Glyph d={`${dot(5, 19)}M6.5 17.5 20 4M13 4h7v7`} />,
  level: <Glyph d={`M3 12h7M14 12h7${dot(12, 12)}`} />,
  moment: <Glyph d={`M12 3v7M12 14v7${dot(12, 12)}`} />,
  channel: <Glyph d="M3 15 14 4M10 20 21 9" />,
  box: <Glyph d="M4 6h16v12H4z" />,
  fib: <Glyph d="M3 4h18M3 9.5h13M3 14.5h13M3 20h18" />,
  text: <Glyph d="M5 7V4h14v3M12 4v16M9 20h6" />,
  ruler: <Ruler />,
};
const toolSets: Tool[][] = [["point"], ["line", "ray", "channel", "level", "moment"], ["box", "fib", "text"], ["ruler"]];
const shortcuts: Partial<Record<Tool, string>> = { line: "T", ray: "R", level: "H", moment: "V", channel: "C", box: "B", fib: "F", text: "N", ruler: "M" };

const lookIcons: Record<Look, ReactNode> = {
  candles: <Glyph d="M7 3v4M7 15v5M5 7h4v8H5zM17 4v4M17 17v4" solid="M15 8h4v9h-4z" />,
  hollow: <Glyph d="M7 3v4M7 15v5M5 7h4v8H5zM17 4v4M17 17v4M15 8h4v9h-4z" />,
  averaged: <Glyph d="M5 12v8M12 6v12M19 3v10M3 14h4v4H3zM10 9h4v6h-4zM17 5h4v5h-4z" />,
  bars: <Glyph d="M7 4v16M3 16h4M7 8h4M17 4v16M13 7h4M17 15h4" />,
  line: <Glyph d="M3 17 9 10 13 14 21 5" />,
  area: <Glyph d="M3 14 9 8 13 12 21 4V20H3z" />,
  baseline: <Glyph d="M3 12h2M9 12h2M15 12h2M21 12h0M3 17c3 0 3-10 6-10s4 11 7 11 3-6 5-8" />,
};

const usePencil = (pencil: Pencil) => useSyncExternalStore(pencil.subscribe, () => pencil.now, () => pencil.now);
const lit = "aria-pressed:bg-accent-soft aria-pressed:text-accent-ink aria-expanded:bg-surface-3 aria-expanded:text-ink";

/** One row of buttons, or one column: the arrows go along it, and Tab leaves it. */
function Row({ label, upright = false, className, children }: { label: string; upright?: boolean; className?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const all = () => [...row.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")].filter((button) => !button.closest("[popover]"));
  useEffect(() => {
    // Only one of them is a stop for Tab: the one that's in use, or the first.
    const buttons = all();
    const stop = buttons.find((button) => button === document.activeElement) ?? buttons.find((button) => button.ariaChecked === "true") ?? buttons[0];
    for (const button of buttons) button.tabIndex = button === stop ? 0 : -1;
  });
  const onKeyDown = (event: KeyboardEvent) => {
    const by = { [upright ? "ArrowDown" : "ArrowRight"]: 1, [upright ? "ArrowUp" : "ArrowLeft"]: -1 }[event.key];
    const buttons = all();
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    if (!by || at < 0) return;
    event.preventDefault();
    const next = buttons[(at + by + buttons.length) % buttons.length];
    for (const button of buttons) button.tabIndex = button === next ? 0 : -1;
    next.focus();
  };
  return <div ref={row} role="toolbar" aria-label={label} aria-orientation={upright ? "vertical" : undefined} onKeyDown={onKeyDown} className={className}>{children}</div>;
}

function ToolButton({ label, tip = "right", className, children, ...props }: { label: string; tip?: "right" | "top"; className?: string; children: ReactNode } & React.ComponentProps<"button">) {
  const button = useRef<HTMLButtonElement>(null);
  return (
    <button ref={button} type="button" aria-label={label} className={cn("focus-ring press grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-ink-3 hover:bg-surface-3 hover:text-ink touch:size-11 aria-checked:bg-accent-soft aria-checked:text-accent-ink aria-pressed:bg-accent-soft aria-pressed:text-accent-ink [&>svg]:size-4", className)} {...props}>
      {children}
      <TipBubble lazy side={tip} anchor={() => button.current}>{label}{props["aria-keyshortcuts"] && <span className="ms-1.5 opacity-60">{/Mac/.test(navigator.platform) ? props["aria-keyshortcuts"].replace("Alt+", "⌥") : props["aria-keyshortcuts"]}</span>}</TipBubble>
    </button>
  );
}

type Magnetic = { magnet: boolean; setMagnet: (magnet: boolean) => void };

/** Everything to draw with. Pressed twice, a tool stays in the hand. */
function Tools({ pencil, magnet, setMagnet, upright }: Magnetic & { pencil: Pencil; upright: boolean }) {
  const t = useWords({ deleteDrawings, drawingName, hideDrawings, snapToBars });
  const now = usePencil(pencil);
  const line = <span aria-hidden className={cn("shrink-0 bg-line", upright ? "my-1 h-px w-4" : "mx-1 h-5 w-px")} />;
  return (
    <>
      {toolSets.map((set, index) => (
        <div key={index} role="presentation" className="contents">
          {index > 0 && index < 3 && line}
          {set.map((tool) => (
            <ToolButton key={tool} role="radio" aria-checked={now.tool === tool} aria-keyshortcuts={shortcuts[tool] && `Alt+${shortcuts[tool]}`} label={t.drawingName(tool)} tip={upright ? "right" : "top"} onClick={(event) => pencil.take(tool, event.detail === 2)} className={cn("relative", now.stays && now.tool === tool && "ring-1 ring-accent ring-inset")}>{toolIcons[tool]}</ToolButton>
          ))}
        </div>
      ))}
      {line}
      <ToolButton aria-pressed={magnet} label={t.snapToBars} tip={upright ? "right" : "top"} onClick={() => setMagnet(!magnet)}><Magnet /></ToolButton>
      <ToolButton aria-pressed={now.hidden} disabled={!now.any} label={t.hideDrawings} tip={upright ? "right" : "top"} onClick={pencil.hide} className="disabled:pointer-events-none disabled:opacity-40"><EyeOff /></ToolButton>
      <ToolButton disabled={!now.any} label={t.deleteDrawings} tip={upright ? "right" : "top"} onClick={pencil.clear} className="disabled:pointer-events-none disabled:opacity-40"><Trash2 /></ToolButton>
    </>
  );
}

/** The tools down the side of a chart with room for them. */
export function Rail(props: Magnetic & { pencil: Pencil }) {
  const t = useWords({ chartTools });
  return <Row label={t.chartTools} upright className="bisel-market-rail flex max-h-full flex-col items-center overflow-y-auto overscroll-contain"><Tools {...props} upright /></Row>;
}

/** What can be done to what's chosen: its colour, how thick, dashed, kept in place, another one, gone. */
function Chosen({ pencil }: { pencil: Pencil }) {
  const t = useWords({ color: colorWord, dashed, delete_, drawingName, duplicate, lock, thickness, unlock });
  const { chosen } = usePencil(pencil);
  const colors = useColors();
  if (!chosen) return null;
  const { id, kind, color = 0, width = 1, dash = false, locked = false } = chosen;
  const line = kind !== "text";
  return (
    <Row label={t.drawingName(kind)} className="flex items-center">
      <Popover label={t.color} align="center" className="over:w-auto over:p-3" trigger={
        <button type="button" aria-label={t.color} className={cn("focus-ring press grid size-control-sm cursor-pointer place-items-center rounded-control hover:bg-surface-3", lit)}>
          <span className="size-4 rounded-full" style={{ background: `var(--bisel-${kindToken(color)})` }} />
        </button>
      }>
        <ColorSwatches label={t.color} size="sm" options={colors} value={String(color)} onValueChange={(value) => pencil.change(id, { color: Number(value) })} className="over:grid over:grid-cols-4" />
      </Popover>
      {line && <IconButton size="sm" label={`${t.thickness}: ${width}`} onClick={() => pencil.change(id, { width: (width % 3) + 1 })}><span className="w-4 rounded-full bg-current" style={{ height: [1.5, 2.5, 4][width - 1] }} /></IconButton>}
      {line && <IconButton size="sm" label={t.dashed} aria-pressed={dash} onClick={() => pencil.change(id, { dash: !dash })} className={lit}><Glyph d="M3 12h3M10.5 12h3M18 12h3" /></IconButton>}
      <IconButton size="sm" label={locked ? t.unlock : t.lock} aria-pressed={locked} onClick={() => pencil.change(id, { locked: !locked })} className={lit}>{locked ? <Lock /> : <LockOpen />}</IconButton>
      <IconButton size="sm" label={t.duplicate} onClick={() => pencil.copy(id)}><Copy /></IconButton>
      <IconButton size="sm" label={t.delete_} onClick={() => pencil.remove(id)}><Trash2 /></IconButton>
    </Row>
  );
}

export type ActionsProps = Magnetic & {
  market: Market;
  pencil: Pencil;
  look: Look;
  setLook: (look: Look) => void;
  reindicate: (change: (all: Indicator[]) => Indicator[]) => void;
  replay: number | null;
  setReplay: (until: number | null) => void;
  bars: Bars | null;
  clock: Clock;
  /** Whether the tray is out, on a phone. */
  tray: boolean;
  setTray: (out: boolean) => void;
};

/** What was done last, taken back and done again. */
function Back({ pencil }: { pencil: Pencil }) {
  const t = useWords({ redo, undo });
  const now = usePencil(pencil);
  return (
    <>
      <IconButton size="sm" label={t.undo} disabled={!now.undo} onClick={pencil.undo}><Undo2 /></IconButton>
      <IconButton size="sm" label={t.redo} disabled={!now.redo} onClick={pencil.redo}><Redo2 /></IconButton>
    </>
  );
}

const looks: Look[] = ["candles", "hollow", "averaged", "bars", "line", "area", "baseline"];

/** Over the chart: how it's drawn, what's worked out from it, playing it again, and what's chosen. */
export function Actions({ pencil, look, setLook, reindicate, replay, setReplay, bars, clock, tray, setTray }: ActionsProps) {
  const t = useWords({ chartActions, draw: drawWord, drawingAt, drawingName, drawnLook, indicatorName, indicators: indicatorsWord, lookName, overPrices, placeWith, replay: replayWord, replayLeave, replayPick, underPrices });
  const now = usePencil(pencil);
  const add = (kind: IndicatorKind) => reindicate((all) => {
    const taken = new Set(all.map((each) => each.id));
    let which = 1;
    while (taken.has(`${kind}~${which}`)) which += 1;
    const next = { kind, id: `${kind}~${which}` } as Indicator;
    return [...all, { ...next, color: colorsOf([...all, next])[all.length] ?? KINDS - 1 }];
  });
  const items = (over: boolean) => (Object.keys(kinds) as IndicatorKind[]).filter((kind) => kinds[kind].over === over && (bars?.traded || !["vwap", "profile", "volume", "obv"].includes(kind))).map((kind) => <MenuItem key={kind} onSelect={() => add(kind)}>{t.indicatorName(kind)}</MenuItem>);
  const face = "focus-ring press inline-flex h-control-sm cursor-pointer items-center justify-center gap-1.5 touch:min-w-11 rounded-control px-2 text-ink-2 hover:bg-surface-3 hover:text-ink [&>svg]:size-4 [&>svg]:shrink-0";
  const picking = now.picking || replay !== null;
  return (
    <>
      <Row label={t.chartActions} className="flex items-center">
        <Menu label={t.drawnLook} align="start" trigger={<button type="button" aria-label={`${t.drawnLook}: ${t.lookName(look)}`} className={cn(face, lit)}>{lookIcons[look]}<span className="@max-3xl:hidden">{t.lookName(look)}</span></button>}>
          {looks.map((each) => <MenuItem key={each} icon={lookIcons[each]} checked={each === look} onSelect={() => setLook(each)}>{t.lookName(each)}</MenuItem>)}
        </Menu>
        <Menu label={t.indicators} align="start" trigger={<button type="button" aria-label={t.indicators} className={cn(face, lit)}><ChartSpline />{<span className="@max-xl:hidden">{t.indicators}</span>}</button>}>
          <MenuLabel>{t.overPrices}</MenuLabel>
          {items(true)}
          <MenuSeparator />
          <MenuLabel>{t.underPrices}</MenuLabel>
          {items(false)}
        </Menu>
        <button type="button" aria-label={replay === null ? t.replay : t.replayLeave} aria-pressed={picking} onClick={() => {
          if (replay !== null) setReplay(null);
          else pencil.pick(now.picking ? null : (at) => setReplay(at));
        }} className={cn(face, lit)}><Rewind /><span className="@max-xl:hidden">{t.replay}</span></button>
        <button type="button" aria-label={t.draw} aria-expanded={tray} onClick={() => setTray(!tray)} className={cn(face, lit, "@min-[32.5rem]:hidden")}><PencilIcon /></button>
      </Row>
      {now.picking && <p className="px-2 text-ink-3">{t.replayPick}</p>}
      {replay !== null && bars && <Playing replay={replay} setReplay={setReplay} bars={bars} clock={clock} />}
      {now.tool !== "point" && <p className="px-2 text-ink-3 @max-3xl:hidden pointer-coarse:hidden">{t.placeWith}</p>}
      <div className="ms-auto flex items-center @max-[32.5rem]:hidden">
        {now.chosen && !now.writing && <Chosen pencil={pencil} />}
        <Back pencil={pencil} />
      </div>
      <p role="status" className="sr-only">{now.chosen && !now.held ? t.drawingAt(t.drawingName(now.chosen.kind), now.place, now.total) : now.tool !== "point" ? `${t.drawingName(now.tool)}. ${t.placeWith}` : ""}</p>
    </>
  );
}

const SPEEDS = [1, 3, 10, 30];
/** Going through it again, a bar at a time or by itself. */
function Playing({ replay, setReplay, bars, clock }: { replay: number; setReplay: (until: number | null) => void; bars: Bars; clock: Clock }) {
  const t = useWords({ pause, play, replay: replayWord, replayBack, replaySpeed, replayStep });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const index = bars.before(replay);
  const last = bars.length - 1;
  const step = (by: number) => {
    const next = Math.max(0, Math.min(last, index + by));
    if (next !== index) setReplay(bars.time[next]);
    if (next === last) setPlaying(false);
  };
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => latest.current(1), 1000 / SPEEDS[speed]);
    return () => clearInterval(timer);
  }, [playing, speed]);
  return (
    <Row label={t.replay} className="flex items-center">
      <IconButton size="sm" label={t.replayBack} disabled={index <= 0} onClick={() => step(-1)}><StepBack /></IconButton>
      <IconButton size="sm" label={playing ? t.pause : t.play} disabled={index >= last} onClick={() => setPlaying(!playing)} className="over:text-ink">{playing ? <Pause /> : <Play />}</IconButton>
      <IconButton size="sm" label={t.replayStep} disabled={index >= last} onClick={() => step(1)}><StepForward /></IconButton>
      <IconButton size="sm" label={`${t.replaySpeed}: ${SPEEDS[speed]}`} onClick={() => setSpeed((speed + 1) % SPEEDS.length)} className="font-medium tabular-nums over:w-10">{SPEEDS[speed]}×</IconButton>
      <bdi className="ps-1.5 whitespace-nowrap text-ink-2 tabular-nums @max-3xl:hidden">{clock.moment(replay, bars.step)}</bdi>
    </Row>
  );
}

/** On a phone the tools are in a tray under the chart, and it's the same tray that has what's chosen. */
export function Tray({ pencil, open, magnet, setMagnet }: Magnetic & { pencil: Pencil; open: boolean }) {
  const t = useWords({ chartTools });
  const { chosen, writing } = usePencil(pencil);
  const about = chosen && !writing;
  if (!about && !open) return null;
  return (
    <div className="mt-1.5 rounded-item bg-surface-2 @min-[32.5rem]:hidden">
      {about ? <Chosen pencil={pencil} /> : (
        <Row label={t.chartTools} className="bisel-market-tray fade-x flex items-center overflow-x-auto overscroll-contain">
          <Tools pencil={pencil} magnet={magnet} setMagnet={setMagnet} upright={false} />
          <Back pencil={pencil} />
        </Row>
      )}
    </div>
  );
}

/** A text while it's being written, where it will stand. */
export function Writing({ pencil }: { pencil: Pencil }) {
  const { writing } = usePencil(pencil);
  return writing && <Field key={writing.id} pencil={pencil} first={writing.text ?? ""} color={kindToken(writing.color ?? 0)} />;
}
function Field({ pencil, first, color }: { pencil: Pencil; first: string; color: string }) {
  const t = useWords({ writeHere });
  const [text, setText] = useState(first);
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    pencil.hold(input.current);
    input.current?.focus({ preventScroll: true });
    input.current?.select();
    return () => pencil.hold(null);
  }, [pencil]);
  const end = (said: string | null) => {
    if (done.current) return;
    done.current = true;
    pencil.write(said);
  };
  return (
    <input
      ref={input}
      value={text}
      aria-label={t.writeHere}
      placeholder={t.writeHere}
      size={Math.max(12, text.length + 2)}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => end(text)}
      onKeyDown={(event) => {
        if (event.key === "Enter") end(text);
        else if (event.key === "Escape") {
          event.stopPropagation();
          end(first ? first : null);
        }
      }}
      className="bisel-market-writing absolute start-0 top-0 h-6 rounded-mark bg-surface text-small font-medium text-ink outline-none"
      style={{ "--tone": `var(--bisel-${color})` } as React.CSSProperties}
    />
  );
}
