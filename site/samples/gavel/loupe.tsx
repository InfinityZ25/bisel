/* A plate in the catalogue, and a loupe to go over it. Held still over the right place, it finds something. */
import { createSpring, sound, touch } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import type { Thing } from "./light.js";
import { lotOf } from "./lots.js";
import { Closer, Still, Wall, useDrawnId, useThing } from "./still.js";

/** How much larger things are in it, how near the middle something has to be, in the drawing's own measure, and for how long. */
const TIMES = 2.5;
const NEAR = 30;
const HOLD = 340;
const STEP = 13;

export function Plate({ lot, seen, onFind, live }: { lot: string; seen: number[]; onFind: (mark: number) => void; live: boolean }) {
  const { marks: places } = useThing(lot);
  const drawn = useDrawnId();
  const plate = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLButtonElement>(null);
  const inside = useRef<SVGSVGElement>(null);
  const latest = useRef({ seen, onFind });
  useEffect(() => void (latest.current = { seen, onFind }));
  const [arm] = useState(() => createLoupe({ places, plate, lens, inside, latest }));
  useEffect(() => (live ? arm.start() : undefined), [arm, live]);
  const { marks, title } = lotOf(lot);
  return (
    <div ref={plate} className="gavel-plate" onClick={live ? arm.press : undefined}>
      <svg viewBox="0 0 400 400" aria-hidden className="gavel-square"><Wall /></svg>
      <Still lot={lot} drawn={drawn} label={title} className="gavel-square" data-goes={live ? lot : undefined} />
      <svg viewBox="0 0 400 400" aria-hidden className="gavel-found">
        {seen.map((mark) => <g key={mark} transform={`translate(${places[mark].join(" ")})`}><circle r="13" /><circle r="13" /></g>)}
      </svg>
      {live && (
        <button ref={lens} type="button" data-loupe data-sound="none" aria-label={`Loupe. ${seen.length} of 3 found${seen.length < 3 ? ". Arrow keys move it, Enter goes to the next place" : `: ${marks.map((mark) => mark.name).join(", ")}`}`} className="gavel-loupe" onPointerDown={arm.down} onPointerMove={arm.move} onPointerUp={arm.up} onPointerCancel={arm.up} onKeyDown={arm.key} onClick={arm.click}>
          <span className="gavel-loupe-grip" />
          <span className="gavel-lens"><svg ref={inside} viewBox="0 0 400 400"><Closer drawn={drawn} /></svg></span>
          <span className="gavel-loupe-rim" />
        </button>
      )}
    </div>
  );
}

type Parts = {
  /** Where there's something to find. */
  places: Thing["marks"];
  plate: React.RefObject<HTMLDivElement | null>;
  lens: React.RefObject<HTMLButtonElement | null>;
  inside: React.RefObject<SVGSVGElement | null>;
  latest: React.RefObject<{ seen: number[]; onFind: (mark: number) => void }>;
};
function createLoupe({ places, plate, lens, inside, latest }: Parts) {
  /** The drawing on the page: how large one of its steps is, and where it begins. */
  let page = { scale: 1, x: 0, y: 0, width: 0, height: 0 };
  let half = 60;
  let [x, y] = [318, 86];
  let held: { id: number; x: number; y: number } | null = null;
  let over: ReturnType<typeof setTimeout> | undefined;
  let near = -1;
  /** Found just now, before the page knows. */
  const found = new Set<number>();
  const draw = () => {
    const [left, top] = [page.x + x * page.scale, page.y + y * page.scale];
    if (lens.current) lens.current.style.transform = `translate(${(left - half).toFixed(1)}px, ${(top - half).toFixed(1)}px)`;
    if (inside.current) inside.current.style.transform = `translate(${(half - left * TIMES).toFixed(1)}px, ${(half - top * TIMES).toFixed(1)}px)`;
  };
  const look = () => {
    const at = places.findIndex(([px, py], index) => !found.has(index) && !latest.current.seen.includes(index) && Math.hypot(px - x, py - y) < NEAR);
    if (at === near) return;
    near = at;
    clearTimeout(over);
    lens.current?.toggleAttribute("data-near", at >= 0);
    if (at < 0) return;
    sound("tick", { pitch: 4, from: lens.current });
    over = setTimeout(() => {
      near = -1;
      found.add(at);
      lens.current?.removeAttribute("data-near");
      sound("notice", { volume: 0.7, from: lens.current });
      touch("good");
      latest.current.onFind(at);
    }, HOLD);
  };
  const [across, down] = [createSpring(x, (value) => ((x = value), draw()), 0.2), createSpring(y, (value) => ((y = value), draw(), look()), 0.2)];
  const put = (to: { x: number; y: number }, gently: boolean) => {
    const [nx, ny] = [Math.min(396, Math.max(4, to.x)), Math.min(388, Math.max(4, to.y))];
    if (gently) return void (across.to(nx, { response: 0.42 }), down.to(ny, { response: 0.42 }));
    across.jump(nx);
    down.jump(ny);
  };
  const unit = (clientX: number, clientY: number) => {
    const box = plate.current!.getBoundingClientRect();
    return { x: (clientX - box.x - page.x) / page.scale, y: (clientY - box.y - page.y) / page.scale };
  };
  let moved = false;
  return {
    start() {
      const fit = () => {
        if (!plate.current || !lens.current || !inside.current) return;
        const { clientWidth: width, clientHeight: height } = plate.current;
        const scale = Math.min(width, height) / 400;
        page = { scale, x: (width - 400 * scale) / 2, y: (height - 400 * scale) / 2, width, height };
        half = lens.current.offsetWidth / 2;
        Object.assign(inside.current.style, { width: `${width * TIMES}px`, height: `${height * TIMES}px` });
        draw();
      };
      const sized = new ResizeObserver(fit);
      sized.observe(plate.current!);
      fit();
      return () => (sized.disconnect(), clearTimeout(over), across.stop(), down.stop());
    },
    down(event: React.PointerEvent<HTMLButtonElement>) {
      if (event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      moved = false;
      const at = unit(event.clientX, event.clientY);
      // A finger would cover what it's looking for: it holds it from below.
      const above = event.pointerType === "touch" ? half / page.scale : 0;
      held = { id: event.pointerId, x: x - at.x, y: Math.min(y - at.y, above ? -above * 0.9 : Infinity) };
      event.currentTarget.dataset.held = "";
      sound("press", { volume: 0.5, pitch: 3, from: event.currentTarget });
      if (above) put({ x: at.x + held.x, y: at.y + held.y }, true);
    },
    move(event: React.PointerEvent) {
      if (held?.id !== event.pointerId) return;
      moved = true;
      const at = unit(event.clientX, event.clientY);
      put({ x: at.x + held.x, y: at.y + held.y }, false);
    },
    up(event: React.PointerEvent<HTMLButtonElement>) {
      if (held?.id !== event.pointerId) return;
      held = null;
      delete event.currentTarget.dataset.held;
    },
    /** Pressed somewhere on the plate, it comes there. */
    press(event: React.MouseEvent) {
      if ((event.target as Element).closest("[data-loupe]")) return;
      put(unit(event.clientX, event.clientY), true);
    },
    click(event: React.MouseEvent) {
      if (event.detail !== 0 || moved) return;
      const next = places.findIndex((_, index) => !latest.current.seen.includes(index));
      if (next >= 0) put({ x: places[next][0], y: places[next][1] }, true);
    },
    key(event: React.KeyboardEvent) {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!way) return;
      event.preventDefault();
      event.stopPropagation();
      put({ x: x + way[0] * STEP, y: y + way[1] * STEP }, false);
    },
  };
}
