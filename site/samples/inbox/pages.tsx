import { createSpring, project, rubberband, velocityTracker, type LiveSpring } from "@bisel/react";
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { still, swallowClick } from "./hand.js";

/**
 * The panes as pages, one over the other. Going in, the next slides over from
 * the end and the one under it gives way a little; going back is the same
 * thing the other way round, and a finger can do it, or change its mind.
 */
export function Pages({ depth, onBack, children }: { depth: number; onBack: () => void; children: ReactNode[] }) {
  const root = useRef<HTMLDivElement>(null);
  const place = useRef<LiveSpring>(null!);
  const held = useRef(false);
  // After the first one, where they are is the spring's to say.
  const [first] = useState(depth);

  useLayoutEffect(() => {
    const draw = (at: number) => {
      [...root.current!.children].forEach((child, index) => {
        const page = child as HTMLElement;
        const away = index - at;
        page.style.translate = `${away > 0 ? away * 100 : Math.max(-1, away) * 28}% 0`;
        page.style.visibility = Math.abs(away) < 0.999 ? "visible" : "hidden";
        page.style.setProperty("--under", String(Math.min(1, Math.max(0, -away))));
      });
    };
    place.current = createSpring(depth, draw, 0.0008);
    draw(depth);
    return () => place.current.stop();
  }, []);
  useLayoutEffect(() => {
    if (held.current || place.current.target === depth) return;
    if (still()) place.current.jump(depth);
    else place.current.to(depth, { response: 0.36 });
  }, [depth]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || depth === 0 || held.current) return;
    // A row slides by itself, so there it's the edge of the page that takes it back.
    const own = (event.target as Element).closest(".bisel-swipe, input, textarea, dialog, [popover], [role=radiogroup]");
    if (own && event.clientX > 24) return;
    const width = root.current!.offsetWidth;
    let start = { x: event.clientX, y: event.clientY };
    let from = depth;
    const speed = velocityTracker();
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      const [x, y] = [move.clientX - start.x, move.clientY - start.y];
      if (!held.current) {
        if (Math.abs(y) > 8 && Math.abs(y) > Math.abs(x)) return finish();
        if (x < 8) return;
        held.current = true;
        start = { x: move.clientX, y: move.clientY };
        // Caught on its way, it's taken from where it is.
        from = place.current.value;
      }
      speed.add(move.timeStamp, move.clientX);
      const to = from - (move.clientX - start.x) / width;
      place.current.jump(to > depth ? depth + rubberband((to - depth) * width, width, 0.2) / width : Math.max(depth - 1, to));
    };
    const finish = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      finish();
      if (!held.current) return;
      held.current = false;
      swallowClick();
      const velocity = up.type === "pointerup" ? speed.velocity() : 0;
      const landing = place.current.value - project(velocity, 0.99) / width;
      const back = landing < depth - 0.5;
      place.current.to(back ? depth - 1 : depth, { response: 0.32, velocity: -velocity / width });
      if (back) onBack();
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  };

  return (
    <div ref={root} onPointerDown={onPointerDown} className="relative h-full touch-pan-y overflow-clip">
      {children.map((page, index) => (
        <div key={index} inert={index !== depth} style={{ translate: `${index > first ? 100 : index < first ? -28 : 0}% 0`, visibility: index === first ? "visible" : "hidden" }} className="absolute inset-0 bg-surface shadow-[-1px_0_0_var(--bisel-line)] after:pointer-events-none after:absolute after:inset-0 after:z-10 after:bg-scrim after:opacity-[calc(var(--under,0)*0.6)]">
          {page}
        </div>
      ))}
    </div>
  );
}
