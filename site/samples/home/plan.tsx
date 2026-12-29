import { createSpring, holdCursor, prefersReducedMotion, still, Ticker, Tooltip } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from "react";

import type { Home } from "./data.js";
import { Floors, Walls } from "./drawing.js";
import { HEIGHT, WIDTH, lamps, roomOf, rooms, type Lamp, type Room, type RoomId } from "./flat.js";
import { brightnessAt, lightPainter, type Light, type Now } from "./light.js";
import { lampColour, rgb } from "./sky.js";

export const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const percent = (value: number, of: number) => `${(value / of) * 100}%`;
const placeOf = ([x, y]: readonly [number, number]) => ({ left: percent(x, WIDTH), top: percent(y, HEIGHT) });
/** How much of the window the sheet takes on a phone when it opens. */
export const SHEET = 0.56;

/**
 * Goes into a room and out again: the whole plan moves and grows on springs, so
 * a change of mind half-way turns it round.
 */
function useZoom(stage: RefObject<HTMLElement | null>, region: RefObject<HTMLElement | null>, flat: RefObject<HTMLElement | null>, selected: RoomId | null, phone: boolean) {
  const [springs] = useState(() => {
    const draw = () => {
      const element = flat.current;
      if (!element) return;
      const [x, y, z] = all.map((spring) => spring.value);
      const moving = all.some((spring) => spring.velocity !== 0);
      element.style.transform = x || y || z !== 1 ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${z.toFixed(4)})` : "";
      element.style.setProperty("--z", z.toFixed(4));
      element.style.willChange = moving ? "transform" : "";
    };
    const all = [createSpring(0, draw, 0.2), createSpring(0, draw, 0.2), createSpring(1, draw, 0.0005)];
    return all;
  });
  const latest = useRef({ selected, phone });
  const go = (instant: boolean) => {
    const [outer, inner, element] = [stage.current, region.current, flat.current];
    if (!outer || !inner || !element) return;
    let goal = [0, 0, 1];
    if (latest.current.selected) {
      const [x, y, width, height] = roomOf(latest.current.selected).box;
      const unit = element.offsetWidth / WIDTH;
      const free = latest.current.phone
        ? { x: 10, y: 10, width: outer.offsetWidth - 20, height: innerHeight - (innerHeight - 20) * SHEET - 64 }
        : { x: inner.offsetLeft, y: inner.offsetTop, width: inner.offsetWidth, height: inner.offsetHeight };
      const z = Math.min(free.width / (width * unit), free.height / (height * unit), 2.6);
      goal = [free.x + free.width / 2 - inner.offsetLeft - element.offsetLeft - (x + width / 2) * unit * z, free.y + free.height / 2 - inner.offsetTop - element.offsetTop - (y + height / 2) * unit * z, z];
    }
    springs.forEach((spring, index) => (instant ? spring.jump(goal[index]) : spring.to(goal[index], { response: 0.46 })));
  };
  const first = useRef(true);
  useBeforePaint(() => {
    latest.current = { selected, phone };
    go(first.current || still());
    // Where nothing may move, the other view comes up in its place.
    if (!first.current && prefersReducedMotion()) flat.current!.animate({ opacity: [0, 1] }, 220);
    first.current = false;
  }, [selected, phone]);
  useEffect(() => {
    let before = "";
    const observer = new ResizeObserver(() => {
      const size = `${stage.current?.offsetWidth} ${stage.current?.offsetHeight}`;
      if (before && before !== size) go(true);
      before = size;
    });
    observer.observe(stage.current!);
    return () => {
      observer.disconnect();
      springs.forEach((spring) => spring.stop());
    };
  }, []);
}

/** What moved a lamp. A press switches it, and -1 is back to how bright it was. */
export type By = "hand" | "press" | "keys";
type LampProps = { lamp: Lamp; level: number; warmth: number; near: boolean; /** In another room than the one that's open, out of sight. */ away: boolean; onLevel: (level: number, by: By) => void };

/** Press it to switch it, drag up and down on it to dim. */
function LampMark({ lamp, level, warmth, near, away, onLevel }: LampProps) {
  const [held, setHeld] = useState(false);
  // The light writes --level while it changes. React only says where it starts.
  const [first] = useState(level / 100);
  const [keys, setKeys] = useState(false);
  const dragged = useRef(false);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || release.current) return;
    const start = event.clientY;
    let from = level;
    let origin = start;
    dragged.current = false;
    let letGo: (() => void) | null = null;
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!letGo) {
        if (Math.abs(moved.clientY - start) < 4) return;
        letGo = holdCursor("ns-resize");
        dragged.current = true;
        setHeld(true);
      }
      const raw = from + (origin - moved.clientY) / 1.6;
      // Past an end it waits there, and turns as soon as the hand does.
      if (raw > 100 || raw < 0) [from, origin] = [raw > 100 ? 100 : 0, moved.clientY];
      onLevel(Math.round(Math.max(0, Math.min(100, raw))), "hand");
    };
    const end = (up?: globalThis.PointerEvent) => {
      if (up && up.pointerId !== event.pointerId) return;
      letGo?.();
      setHeld(false);
      release.current = null;
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    release.current = end;
  };
  return (
    <Tooltip content={lamp.name}>
      <button
        type="button"
        data-lamp={lamp.id}
        tabIndex={away ? -1 : undefined}
        data-held={held || undefined}
        data-keys={keys || undefined}
        data-flip={lamp.at[0] > WIDTH - 260 || undefined}
        aria-pressed={level > 0}
        aria-label={`${lamp.name}, ${roomOf(lamp.room).name}`}
        onPointerDown={onPointerDown}
        onClick={(event) => {
          if (event.detail && dragged.current) return;
          onLevel(level ? 0 : -1, "press");
        }}
        onKeyDown={(event) => {
          const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[event.key];
          if (!by) return;
          event.preventDefault();
          setKeys(true);
          onLevel(Math.max(0, Math.min(100, level + by)), "keys");
        }}
        onBlur={() => setKeys(false)}
        className="nido-lamp"
        style={{ ...placeOf(lamp.at), "--level": first, "--near": near ? 1 : 0, "--lamp": rgb(lampColour(warmth)) } as CSSProperties}
      >
        <span className="nido-cap raised" />
        <span aria-hidden className="nido-says rounded-item bg-inverse px-2 py-0.5 text-caption font-medium whitespace-nowrap text-inverse-ink tabular-nums">{level ? `${level} %` : "Off"}</span>
      </button>
    </Tooltip>
  );
}

/** An outline in shares of a box, for the room that goes round a corner. */
const shapeOf = ({ floor, box: [x, y, width, height] }: Room) => {
  if (floor.length === 1) return "none";
  const [[ax, ay, aw, ah], [bx, , bw, bh]] = floor;
  const points = [[ax, ay], [ax + aw, ay], [ax + aw, ay + ah], [bx + bw, ay + ah], [bx + bw, ay + ah + bh], [bx, ay + ah + bh]];
  return `polygon(${points.map(([px, py]) => `${percent(px - x, width)} ${percent(py - y, height)}`).join(", ")})`;
};

export type PlanProps = {
  light: Light;
  home: Home;
  temperatures: Record<RoomId, number>;
  selected: RoomId | null;
  phone: boolean;
  doorOpen: boolean;
  onRoom: (room: RoomId | null) => void;
  onLamp: (lamp: Lamp, level: number, by: By) => void;
  /** Over the plan: the day, the name of the house. */
  children?: ReactNode;
  door: ReactNode;
};

export function Plan({ light, home, temperatures, selected, phone, doorOpen, onRoom, onLamp, children, door }: PlanProps) {
  const stage = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [first] = useState(home.lamps);
  // Beside the room is out of it, for a press that began there. Not for a lamp or the sun let go of there.
  const beside = (target: EventTarget) => !(target as Element).closest("button, input, a, [data-over-plan]");
  const outside = useRef(false);
  useZoom(stage, region, flat, selected, phone);

  useEffect(() => {
    const [board, root] = [canvas.current!, flat.current!];
    const paint = lightPainter(board, phone ? 0.55 : 0.75);
    const marks = lamps.flatMap(({ id }) => [...root.querySelectorAll<HTMLElement>(`[data-lamp="${id}"], [data-glow="${id}"]`)].map((mark) => [id, mark] as const));
    const names = rooms.map((room) => [room, root.querySelector<HTMLElement>(`[data-room="${room.id}"] .nido-name`)!] as const);
    const cloths = [...root.querySelectorAll<SVGElement>("[data-blind]")].map((cloth) => [cloth.dataset.blind as RoomId, cloth] as const);
    const draw = (now: Now) => {
      paint(now);
      for (const [id, mark] of marks) mark.style.setProperty("--level", (now.level(id) / 100).toFixed(4));
      root.style.setProperty("--glass", rgb(now.sky.low));
      root.style.setProperty("--dark", (1 - now.sky.day).toFixed(3));
      for (const [room, cloth] of cloths) cloth.setAttribute("opacity", (now.blind(room) / 100).toFixed(3));
      for (const [room, name] of names) {
        const bright = brightnessAt(room.label[0] + 45, room.label[1] + 20, room.id, now);
        // It doesn't change its mind on the threshold.
        name.toggleAttribute("data-dim", bright < (name.hasAttribute("data-dim") ? 0.6 : 0.54));
      }
    };
    // By the first frame it's known whether it opens in the morning or in the evening.
    let stop = () => {};
    const frame = requestAnimationFrame(() => {
      stop = light.watch(draw);
      board.setAttribute("data-painted", "");
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, [light, phone]);

  return (
    <div ref={stage} onClick={(event) => outside.current && selected && beside(event.target) && onRoom(null)} onPointerDown={(event) => {
        outside.current = beside(event.target);
        // Pressed on a room, it's about to move: Safari takes a moment to lift it off the page.
        if ((event.target as Element).closest("[data-room]:not([aria-current])")) flat.current!.style.willChange = "transform";
      }} className="absolute inset-0 overflow-clip">
      <div ref={region} className="nido-region absolute grid place-items-center">
        <div ref={flat} data-inside={selected ?? undefined} className="nido-flat relative origin-top-left">
          <div aria-hidden className="nido-ground" />
          <Floors />
          <canvas ref={canvas} aria-hidden className="nido-light pointer-events-none absolute inset-0 size-full" />
          {lamps.map(({ id, at, room }) => (
            <span key={id} aria-hidden data-glow={id} className="nido-glow" style={{ ...placeOf(at), "--level": first[id].level / 100, "--near": selected === room ? 1 : 0, "--lamp": rgb(lampColour(home.lamps[id].warmth)) } as CSSProperties}><span className="nido-halo" /></span>
          ))}
          <Walls doorOpen={doorOpen} />
          {rooms.map((room) => {
            const [x, y, width, height] = room.box;
            const on = lamps.filter((lamp) => lamp.room === room.id && home.lamps[lamp.id].level > 0).length;
            return (
              <button
                key={room.id}
                type="button"
                data-room={room.id}
                tabIndex={selected && selected !== room.id ? -1 : undefined}
                aria-current={selected === room.id || undefined}
                onClick={() => onRoom(room.id)}
                className="nido-room"
                style={{ left: percent(x, WIDTH), top: percent(y, HEIGHT), width: percent(width, WIDTH), height: percent(height, HEIGHT), "--shape": shapeOf(room) } as CSSProperties}
              >
                <span className="nido-name" style={{ left: percent(room.label[0] - x, width), top: percent(room.label[1] - y, height) }}>
                  <span className="block text-small leading-4 font-semibold">{room.name}</span>
                  <Ticker className="nido-degrees flex text-caption leading-4 font-medium">{`${temperatures[room.id].toFixed(room.id === "balcony" ? 0 : 1)}°`}</Ticker>
                  <span className="sr-only">{on ? `${on} ${on === 1 ? "lamp" : "lamps"} on` : "dark"}</span>
                </span>
              </button>
            );
          })}
          {lamps.map((lamp) => <LampMark key={lamp.id} lamp={lamp} level={home.lamps[lamp.id].level} warmth={home.lamps[lamp.id].warmth} near={selected === lamp.room} away={selected !== null && selected !== lamp.room} onLevel={(level, by) => onLamp(lamp, level, by)} />)}
          {door}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">{children}</div>
    </div>
  );
}
