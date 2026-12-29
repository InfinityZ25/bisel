/*
 * A book, open. A leaf is turned by its edge, by hand, and falls over by itself
 * once it's past the top. In a narrow window it's a pad: one page at a time.
 */
import { createSpring, project, sound, still, velocityTracker, type LiveSpring } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type Side = "plate" | "text" | "whole";
export type BookProps = {
  /** Which spread it's open at, and of how many. */
  at: number;
  count: number;
  label: string;
  onTurn: (to: number) => void;
  /** What's on a page. `live` is off for the ones that are being turned. */
  page: (index: number, side: Side, live: boolean) => ReactNode;
};
type Turn = { low: number; high: number };
const NARROW = 720;
const SLOP = 9;

export function Book({ at, count, label, onTurn, page }: BookProps) {
  const root = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [shown, setShown] = useState(at);
  const [turn, setTurn] = useState<Turn | null>(null);
  /** Where it's going, while it goes. */
  const run = useRef<(Turn & { goal: 0 | 1; held: boolean }) | null>(null);
  const spring = useRef<LiveSpring>(null);

  useLayoutEffect(() => {
    const sized = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < NARROW));
    sized.observe(root.current!);
    spring.current = createSpring(0, (value, speed) => {
      const now = run.current;
      root.current?.style.setProperty("--turned", value.toFixed(4));
      if (leaf.current) leaf.current.style.transform = `rotateY(${(-180 * value).toFixed(2)}deg)`;
      if (!now || now.held || speed || value !== now.goal) return;
      run.current = null;
      setShown(now.goal ? now.high : now.low);
      setTurn(null);
    }, 0.001);
    return () => (sized.disconnect(), spring.current?.stop());
  }, []);

  const begin = (from: number, to: number, held: boolean) => {
    const [low, high] = [Math.min(from, to), Math.max(from, to)];
    run.current = { low, high, goal: to === high ? 1 : 0, held: true };
    setTurn({ low, high });
    spring.current!.jump(from === low ? 0 : 1);
    run.current.held = held;
  };
  // Sent somewhere: by a link, a key, or the hand that has just let go.
  useEffect(() => {
    const now = run.current;
    if (now) {
      if (at === now.low || at === now.high) {
        now.goal = at === now.high ? 1 : 0;
        now.held = false;
        spring.current!.to(now.goal, { response: 0.62, damping: 0.95 });
        return;
      }
      run.current = null;
    } else if (at === shown) return;
    if (still()) {
      setTurn(null);
      setShown(at);
      return;
    }
    begin(shown, at, false);
    sound("slide", { pitch: -2, volume: 0.8 });
    spring.current!.to(run.current!.goal, { response: 0.72, damping: 0.95 });
  // Only when it's told to go somewhere else.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const hand = useRef<{ id: number; x: number; y: number; from: number; way: 0 | 1 | -1 } | null>(null);
  const speed = useRef(velocityTracker());
  const width = () => root.current!.clientWidth * (narrow ? 0.9 : 0.62);
  const latest = useRef({ at, count, onTurn });
  useEffect(() => void (latest.current = { at, count, onTurn }));
  const release = (cancelled: boolean) => {
    const held = hand.current;
    hand.current = null;
    const now = run.current;
    if (!held?.way || !now) return;
    const going = -speed.current.velocity() / width();
    const lands = spring.current!.value + project(going * 1000, 0.99) / 1000;
    now.held = false;
    now.goal = cancelled ? (held.way > 0 ? 0 : 1) : lands > 0.5 ? 1 : 0;
    const to = now.goal ? now.high : now.low;
    sound("slide", { pitch: -4, volume: 0.6 });
    if (to !== latest.current.at) latest.current.onTurn(to);
    spring.current!.to(now.goal, { response: 0.5, damping: 0.95, velocity: going });
  };

  const now = turn ?? { low: shown, high: shown };
  const resting = !turn;
  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className="gavel-book"
      data-narrow={narrow || undefined}
      data-turning={!resting || undefined}
      style={{ "--read": shown / Math.max(1, count - 1) } as React.CSSProperties}
      onPointerDown={(event) => {
        if (event.button || hand.current || (event.target as Element).closest("a, button, input, [data-loupe]")) return;
        hand.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: 0, way: 0 };
        speed.current.reset();
      }}
      onPointerMove={(event) => {
        const held = hand.current;
        if (!held || held.id !== event.pointerId) return;
        const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
        if (!held.way) {
          if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) return void (hand.current = null);
          if (Math.abs(dx) < SLOP) return;
          const way = dx < 0 ? 1 : -1;
          const next = shown + way;
          if (run.current || next < 0 || next >= count) return void (hand.current = null);
          held.way = way;
          held.x = event.clientX;
          held.from = way > 0 ? 0 : 1;
          event.currentTarget.setPointerCapture(event.pointerId);
          begin(shown, next, true);
          sound("tick", { pitch: -3 });
          return;
        }
        speed.current.add(performance.now(), event.clientX);
        spring.current!.jump(Math.min(1, Math.max(0, held.from - dx / width())));
      }}
      onPointerUp={() => release(false)}
      onPointerCancel={() => release(true)}
    >
      {narrow ? (
        <>
          <div className="gavel-page" data-side="whole" key={`w${now.high}`}>{page(now.high, "whole", resting)}</div>
          {turn && <div ref={leaf} className="gavel-leaf"><div className="gavel-page" data-side="whole">{page(turn.low, "whole", false)}</div><div className="gavel-page gavel-page-back" /></div>}
        </>
      ) : (
        <>
          <div className="gavel-page" data-side="plate" key={`p${now.low}`}>{page(now.low, "plate", resting)}</div>
          <div className="gavel-page" data-side="text" key={`t${now.high}`}>{page(now.high, "text", resting)}</div>
          {turn && (
            <div ref={leaf} className="gavel-leaf">
              <div className="gavel-page" data-side="text">{page(turn.low, "text", false)}</div>
              <div className="gavel-page gavel-page-back" data-side="plate">{page(turn.high, "plate", false)}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
