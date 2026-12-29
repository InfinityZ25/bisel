import { holdCursor, IconButton, sound, Ticker } from "@bisel/react";
import { X } from "lucide-react";
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

import { between } from "../model/maths.js";
import { degrees, skyName, type Units } from "../model/say.js";
import { useShown } from "../show/clock.js";
import type { Pane } from "./pane.js";
import { Snow } from "./snow.js";

/** The bar between two towns, to be pushed to and fro, and what it's like in the second one. */
export function Beside({ pane, units, onLeave }: { pane: RefObject<Pane | null>; units: Units; onLeave: () => void }) {
  const [bar, card] = [useRef<HTMLDivElement>(null), useRef<HTMLElement>(null)];
  const split = useRef(0.7);
  const place = (share: number) => {
    split.current = between(share, 0.06, 0.94);
    if (pane.current) {
      pane.current.split = split.current;
      pane.current.changed();
    }
    const element = bar.current!;
    const wide = element.parentElement!.clientWidth;
    element.style.transform = `translate3d(${split.current * wide}px, 0, 0)`;
    // It's stuck on its own town's side, in what there is of it, and off it goes when there's nothing left.
    const room = (1 - split.current) * wide - 28;
    card.current!.style.maxWidth = `${Math.max(room, 84).toFixed(0)}px`;
    card.current!.style.opacity = room < 84 ? "0" : "1";
    card.current!.dataset.narrow = String(room < 170);
    element.setAttribute("aria-valuenow", String(Math.round(split.current * 100)));
  };
  // Before it's first seen, or it would start from the edge.
  useLayoutEffect(() => {
    // On a narrow window the second town gets a little more of it, or there'd be no room to say how it is there.
    place(Math.min(split.current, 1 - 130 / Math.max(1, bar.current!.parentElement!.clientWidth)));
    const watch = new ResizeObserver(() => place(split.current));
    watch.observe(bar.current!.parentElement!);
    return () => watch.disconnect();
  }, []);
  const letGo = useRef<(() => void) | null>(null);
  const take = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    letGo.current = holdCursor("ew-resize");
    sound("press", { volume: 0.4 });
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!letGo.current) return;
    event.stopPropagation();
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    place((event.clientX - box.left) / box.width);
  };
  const leave = () => {
    letGo.current?.();
    letGo.current = null;
  };
  const press = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -0.04, ArrowRight: 0.04, Home: -1, End: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    place(split.current + by);
  };
  const name = useShown(({ there }) => there?.town.name ?? "");
  const temp = useShown(({ there }) => (there ? degrees(there.air.temp, units) : ""));
  const sky = useShown(({ there }) => (there ? skyName(there.air, there.light.sun.high < -0.5) : ""));
  return (
    <>
      <div ref={bar} role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Between the two towns" aria-valuemin={6} aria-valuemax={94} aria-valuenow={70} className="cumulus-bar" onPointerDown={take} onPointerMove={move} onPointerUp={leave} onPointerCancel={leave} onKeyDown={press}><i /><b /></div>
      <section ref={card} data-glass aria-label={`The weather in ${name}`} className="cumulus-beside">
        <Snow salt={2} />
        <p className="truncate pe-7 text-small text-ink-2">{name}</p>
        <p className="cumulus-figure"><Ticker>{temp}</Ticker></p>
        <p className="sky text-small font-medium text-ink">{sky}</p>
        <IconButton label={`Put ${name} away`} size="sm" className="absolute end-1 top-1" onClick={onLeave}><X aria-hidden /></IconButton>
      </section>
    </>
  );
}
