import { cn } from "@bisel/react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

import { dice } from "../model/maths.js";
import { onShow } from "../show/clock.js";
import { useSight } from "../show/sight.js";
import { lightRoom, throwShade } from "./lighting.js";

/** A branch, leaf by leaf. It's outside, between the sun and the desk, and only its shadow's ever seen. */
const branch = (() => {
  const leaves: string[] = [];
  const twigs: string[] = [];
  for (let twig = 0; twig < 5; twig++) {
    const [fromX, fromY] = [40 + twig * 62, 26 + dice(twig, 1) * 26];
    const [toX, toY] = [fromX + 70 + dice(twig, 2) * 50, fromY + 60 + dice(twig, 3) * 70];
    twigs.push(`M${fromX} ${fromY}Q${fromX + 30} ${toY - 40} ${toX} ${toY}`);
    for (let leaf = 0; leaf < 6; leaf++) {
      const along = 0.2 + leaf * 0.16;
      const [x, y] = [fromX + (toX - fromX) * along, fromY + (toY - fromY) * along ** 1.4];
      const turn = (leaf % 2 ? -1 : 1) * (28 + dice(twig * 7 + leaf, 4) * 40) + 40;
      const long = 24 + dice(twig * 7 + leaf, 5) * 16;
      leaves.push(`<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})" d="M0 0Q${(long * 0.45).toFixed(1)} ${(-long * 0.36).toFixed(1)} ${long.toFixed(1)} 0Q${(long * 0.45).toFixed(1)} ${(long * 0.36).toFixed(1)} 0 0Z"/>`);
    }
  }
  return { __html: `<g fill="none" stroke="currentColor" stroke-width="4"><path d="M0 14Q170 14 380 66"/>${twigs.map((twig) => `<path d="${twig}" stroke-width="2.5"/>`).join("")}</g><g fill="currentColor">${leaves.join("")}</g>` };
})();

/** What lies over the whole desk. `below` is where the window ends and its light begins, in pixels. The lamp's own light is a pool round where it hangs. */
export function RoomLight({ below }: { below: number }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => lightRoom(root.current!), []);
  return (
    <div ref={root} aria-hidden className="cumulus-light">
      <i data-light="noon" />
      <i data-light="early" />
      <i data-light="night" />
      <i data-light="lamp" />
      <div className="cumulus-beams" style={{ top: below }}>
        <i data-light="white"><b /><b /><b /></i>
        <i data-light="gold"><b /><b /><b /></i>
        <svg data-light="leaves" viewBox="0 0 440 240" dangerouslySetInnerHTML={branch} />
      </div>
      <i data-light="flash" />
    </div>
  );
}
/** The same for a bar that doesn't scroll with the desk: the hour is on it too, but no sun, and it's too far from the lamp. */
export function BarLight() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => lightRoom(root.current!), []);
  return <div ref={root} aria-hidden className="cumulus-light"><i data-light="noon" /><i data-light="early" /><i data-light="night" /><i data-light="flash" /></div>;
}

/** Something that stands on the desk and throws a shadow. */
export function Shaded({ high = 1, className, children, ...props }: ComponentProps<"div"> & { high?: number }) {
  const [root, far, near] = [useRef<HTMLDivElement>(null), useRef<HTMLElement>(null), useRef<HTMLElement>(null)];
  const sight = useSight(root);
  useEffect(() => {
    const { draw, forget } = throwShade(root.current!, far.current!, near.current!, high);
    const stop = onShow(draw, sight);
    return () => {
      stop();
      forget();
    };
  }, [high, sight]);
  return (
    <div ref={root} className={cn("cumulus-shaded", className)} {...props}>
      <i ref={far} aria-hidden data-shade="far" />
      <i ref={near} aria-hidden data-shade="near" />
      {children}
    </div>
  );
}

export type PieceProps = { title: string; /** Beside the title: a figure's unit, a small button. */ aside?: ReactNode; className?: string; inside?: string; children: ReactNode };
/** An instrument, or a list: one card on the desk with its name on it. */
export function Piece({ title, aside, className, inside, children }: PieceProps) {
  return (
    <Shaded className={className}>
      <section aria-label={title} className="cumulus-piece edge bg-surface">
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 px-4 pt-1">
          <h2 className="min-w-0 truncate text-small font-medium text-ink-2">{title}</h2>
          {aside}
        </header>
        <div className={cn("min-w-0 flex-1 px-4 pb-4", inside)}>{children}</div>
      </section>
    </Shaded>
  );
}
