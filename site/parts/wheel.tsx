import { cn, holdCursor, type Theme } from "@bisel/react";
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

const names: [upTo: number, name: string][] = [[12, "pink"], [40, "red"], [68, "orange"], [92, "amber"], [115, "yellow"], [135, "lime"], [165, "green"], [195, "teal"], [228, "cyan"], [262, "blue"], [285, "indigo"], [312, "violet"], [340, "magenta"], [360, "pink"]];
export const around = (degrees: number) => ((degrees % 360) + 360) % 360;
/** A turn as people say it: 150 one way or the other, never 210. */
export const turnOf = (degrees: number) => (around(degrees) > 180 ? around(degrees) - 360 : around(degrees));
export const hueName = (hue: number) => names.find(([upTo]) => around(hue) < upTo)![1];

type Dot = "main" | "highlight" | "third";
const dots: { id: Dot; label: string; className: string }[] = [
  { id: "main", label: "Main colour", className: "wheel-main z-3 size-8" },
  { id: "highlight", label: "Highlight", className: "wheel-highlight z-2 size-6" },
  { id: "third", label: "Third colour", className: "wheel-third z-1 size-5" },
];
const STRONGEST = 0.14;

/**
 * Hue round the edge, strength from the middle out. Take the main colour and the
 * other two come with it, at the angles they're at. Take one of the others and
 * its angle changes. Where everything is comes from the theme's own variables,
 * so when a theme turns into another the wheel turns with it.
 */
export function Wheel({ theme, onChange, className }: { theme: Theme; onChange: (change: Partial<Theme>, step: string) => void; className?: string }) {
  const wheel = useRef<HTMLDivElement>(null);
  const held = useRef<{ dot: Dot; dx: number; dy: number; let: () => void } | null>(null);
  const place = useRef<{ box: DOMRect; scroll: number } | null>(null);

  /** Where a point is on the wheel: degrees from the top, and how far out from 0 to 1. */
  const read = (x: number, y: number) => {
    // Asked again only if the page has scrolled: every move changes every colour, and asking has the browser work them all out on the spot.
    if (place.current?.scroll !== scrollY) place.current = { box: wheel.current!.getBoundingClientRect(), scroll: scrollY };
    const { box } = place.current!;
    const [dx, dy] = [x - box.left - box.width / 2, y - box.top - box.height / 2];
    return { degrees: around((Math.atan2(dx, -dy) * 180) / Math.PI), out: Math.hypot(dx, dy) / (box.width / 2 - 20) };
  };
  const move = (dot: Dot, x: number, y: number) => {
    const { degrees, out } = read(x, y);
    if (dot === "main") {
      const chroma = Math.min(STRONGEST, Math.round(out * STRONGEST * 200) / 200);
      // In the very middle there's no direction to speak of.
      onChange(out < 0.06 ? { chroma } : { hue: Math.round(degrees) % 360, chroma }, "wheel-main");
    } else {
      const turn = around(degrees - theme.hue);
      // The rules are at every 30 degrees, and pull a little.
      const rule = Math.round(turn / 30) * 30;
      onChange({ [dot]: around(Math.abs(turn - rule) < 5 ? rule : Math.round(turn / 5) * 5) }, `wheel-${dot}`);
    }
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    const { clientX: x, clientY: y } = event;
    place.current = null;
    const near = [...wheel.current!.querySelectorAll<HTMLElement>("[data-dot]")]
      .map((element) => {
        const box = element.getBoundingClientRect();
        const [dx, dy] = [box.left + box.width / 2 - x, box.top + box.height / 2 - y];
        return { element, dx, dy, far: Math.hypot(dx, dy) - (element.dataset.dot === "main" ? 6 : 0) };
      })
      .sort((a, b) => a.far - b.far)[0];
    const reach = event.pointerType === "mouse" ? 18 : 28;
    const on = near.far < reach ? near : null;
    if (!on && read(x, y).out > 1.12) return;
    event.preventDefault();
    const dot = (on?.element.dataset.dot ?? "main") as Dot;
    wheel.current!.querySelector<HTMLElement>(`[data-dot="${dot}"]`)!.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { dot, dx: on?.dx ?? 0, dy: on?.dy ?? 0, let: holdCursor("grabbing") };
    wheel.current!.dataset.held = dot;
    if (!on) move(dot, x, y);
  };
  const release = () => {
    held.current?.let();
    held.current = null;
    delete wheel.current?.dataset.held;
  };
  const key = (dot: Dot) => (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (!step || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    if (dot !== "main") onChange({ [dot]: around(theme[dot] + step * 5) }, `wheel-${dot}`);
    else if (event.key === "ArrowUp" || event.key === "ArrowDown") onChange({ chroma: Math.min(STRONGEST, Math.max(0, Math.round((theme.chroma + step * 0.005) * 1000) / 1000)) }, "wheel-main");
    else onChange({ hue: around(theme.hue + step * (event.shiftKey ? 10 : 1)) }, "wheel-main");
  };
  return (
    <div
      ref={wheel}
      role="group"
      aria-label="Colour wheel"
      className={cn("wheel", className)}
      onPointerDown={down}
      onPointerMove={(event) => held.current && move(held.current.dot, event.clientX + held.current.dx, event.clientY + held.current.dy)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span aria-hidden className="wheel-arc" />
      {dots.map(({ id }) => <span key={id} aria-hidden className={cn("wheel-spoke", `wheel-${id}`)} />)}
      {dots.map(({ id, label, className: look }) => {
        const hue = id === "main" ? theme.hue : around(theme.hue + theme[id]);
        const turn = id === "main" ? 0 : turnOf(theme[id]);
        return (
          <span
            key={id}
            role="slider"
            tabIndex={0}
            data-dot={id}
            aria-label={label}
            aria-valuemin={id === "main" ? 0 : -180}
            aria-valuemax={id === "main" ? 359 : 180}
            aria-valuenow={id === "main" ? theme.hue : turn}
            aria-valuetext={id === "main" ? `${hueName(hue)}, ${hue} degrees, strength ${theme.chroma}` : `${hueName(hue)}, turned ${turn} degrees`}
            onKeyDown={key(id)}
            className={cn("wheel-dot focus-ring", look)}
          />
        );
      })}
    </div>
  );
}

/** A rule of the wheel as a small picture, in the theme's own colours. */
export function WheelMark({ turns, hue, className }: { turns: readonly [number, number]; hue: number; className?: string }) {
  const at = (turn: number): CSSProperties => ({ "--degrees": hue + turn }) as CSSProperties;
  return (
    <span aria-hidden className={cn("wheel-mark", className)}>
      {[turns[1], turns[0], 0].map((turn, index) => <span key={index} style={at(turn)} />)}
    </span>
  );
}
