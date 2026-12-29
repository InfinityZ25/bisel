import { Button, cn, CopyButton, createSpring, holdCursor, type LiveSpring, prefersReducedMotion, project, Slider, still, Swap, Ticker, velocityTracker } from "@bisel/react";
import { RotateCcw, Snowflake } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { TODAY, YOU, type Payment } from "./data.js";
import { BIRD, Bird } from "./icons.js";
import { useMoney } from "./money.js";

const NUMBER = "TRN 4K7Q 91XW 06";

type Fern = { d: string; count: number; wait: number; width: number };
/** Ferns of ice, growing in from the edges. Worked out once, the same each time. What grows at the same time is one path. */
function ferns(): Fern[] {
  const paths = new Map<string, Fern>();
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const line = (key: string, x: number, y: number, angle: number, length: number, wait: number, width: number, depth: number) => {
    const bend = (next() - 0.5) * 0.5;
    const [ex, ey] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    const [mx, my] = [x + Math.cos(angle + bend) * length * 0.5, y + Math.sin(angle + bend) * length * 0.5];
    const own = paths.get(key) ?? { d: "", count: 0, wait, width };
    own.d += `M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    own.count += 1;
    paths.set(key, own);
    if (!depth) return;
    const count = depth === 2 ? 7 : 4;
    for (let index = 1; index <= count; index += 1) {
      const along = index / (count + 1);
      const [px, py] = [(1 - along) ** 2 * x + 2 * (1 - along) * along * mx + along ** 2 * ex, (1 - along) ** 2 * y + 2 * (1 - along) * along * my + along ** 2 * ey];
      // The twigs of a pair of branches come together.
      for (const side of [-1, 1]) line(depth === 2 ? `${key} ${index}` : `${key} twigs`, px, py, angle + side * (0.95 + next() * 0.2), length * (0.42 - along * 0.26) * (0.8 + next() * 0.5), wait + along * 0.32 + (depth === 1 ? 0.1 : 0), width * 0.68, depth - 1);
    }
  };
  const stems: [number, number, number, number][] = [[-4, 60, 0.35, 108], [-4, 190, -0.5, 130], [58, 206, -1.15, 96], [128, 206, -1.75, 84], [216, 206, -1.3, 104], [324, 188, -2.5, 126], [324, 104, 3.35, 92], [324, 12, 2.55, 118], [226, -4, 1.9, 84], [146, -4, 1.35, 78], [64, -4, 0.95, 92], [-4, 4, 0.75, 74]];
  stems.forEach(([x, y, angle, length], index) => line(`${index}`, x, y, angle, length, (index % 4) * 0.05, 1.5, 2));
  return [...paths.values()];
}
let grown: Fern[] | undefined;

/** The ice. Its ferns are only drawn for a card that has been frozen. */
const Frost = ({ ever }: { ever: boolean }) => (
  <>
    <span aria-hidden className="tern-rime" />
    {ever && (
      <svg aria-hidden viewBox="0 0 320 202" preserveAspectRatio="none" className="tern-ferns">
        {(grown ??= ferns()).map(({ d, count, wait, width }, index) => <path key={index} d={d} pathLength={count} strokeWidth={width} style={{ "--wait": wait.toFixed(3) } as React.CSSProperties} />)}
      </svg>
    )}
  </>
);

type Turning = Record<"tilt" | "lean" | "turn" | "frost", LiveSpring>;

/**
 * The card itself. It leans towards the pointer, can be taken by hand and
 * turned over, and lies face up or face down whatever way it was thrown.
 */
function Plastic({ turned, onTurned, frozen }: { turned: boolean; onTurned: (turned: boolean) => void; frozen: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const springs = useRef<Turning>(null);
  const holding = useRef(false);
  const [ever, setEver] = useState(frozen);
  if (frozen && !ever) setEver(true);
  const latest = useRef(onTurned);
  useEffect(() => {
    latest.current = onTurned;
  });
  useEffect(() => {
    const put = (name: string, digits = 2) => (value: number) => root.current?.style.setProperty(name, value.toFixed(digits));
    const turning = put("--turn");
    const turn = (value: number) => {
      turning(value);
      // Not every browser hides the back of a face when it's told to, so the one that's away is taken out.
      root.current?.toggleAttribute("data-down", Math.cos((value * Math.PI) / 180) < 0);
    };
    const live: Turning = { tilt: createSpring(0, put("--tilt"), 0.02), lean: createSpring(0, put("--lean"), 0.02), turn: createSpring(turned ? 180 : 0, turn, 0.05), frost: createSpring(frozen ? 1 : 0, put("--frost", 4), 0.001) };
    springs.current = live;
    return () => Object.values(live).forEach((spring) => spring.stop());
  }, []);
  useEffect(() => {
    const turn = springs.current?.turn;
    if (!turn || (Math.round(turn.target / 180) % 2 !== 0) === turned) return;
    const to = turned ? Math.floor(turn.target / 180) * 180 + 180 : Math.ceil(turn.target / 180) * 180 - 180;
    if (still()) turn.jump(to);
    else turn.to(to, { response: 0.55, damping: 0.86 });
  }, [turned]);
  useEffect(() => {
    const frost = springs.current?.frost;
    if (!frost || frost.target === Number(frozen)) return;
    if (still()) frost.jump(Number(frozen));
    // Ice takes its time to come, and less to go.
    else frost.to(Number(frozen), { response: frozen ? 1.5 : 0.7 });
  }, [frozen]);

  const lean = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion() || holding.current) return;
    const box = root.current!.getBoundingClientRect();
    const [x, y] = [(event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5];
    springs.current?.tilt.to(-y * 11, { response: 0.3 });
    springs.current?.lean.to(x * 13, { response: 0.3 });
  };
  const rest = () => {
    springs.current?.tilt.to(0, { response: 0.5 });
    springs.current?.lean.to(0, { response: 0.5 });
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || holding.current || (event.target as Element).closest("button")) return;
    const turn = springs.current!.turn;
    const width = root.current!.offsetWidth;
    const start = event.clientX;
    const speed = velocityTracker();
    let base = turn.value;
    let letGo: (() => void) | null = null;
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!letGo) {
        if (Math.abs(moved.clientX - start) < 5) return;
        base = turn.value - ((moved.clientX - start) / width) * 180;
        holding.current = true;
        letGo = holdCursor("grabbing");
        rest();
      }
      speed.add(moved.timeStamp, moved.clientX);
      turn.jump(base + ((moved.clientX - start) / width) * 180);
    };
    const end = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      if (!letGo) return;
      letGo();
      holding.current = false;
      speed.add(up.timeStamp, up.clientX);
      const velocity = (speed.velocity() / width) * 180;
      // One turn at most, however hard it's thrown.
      const from = Math.round(base / 180) * 180;
      const to = Math.max(from - 180, Math.min(from + 180, Math.round((turn.value + project(velocity, 0.99)) / 180) * 180));
      turn.to(to, { velocity, response: 0.5, damping: Math.abs(velocity) > 200 ? 0.8 : 1 });
      latest.current(Math.round(to / 180) % 2 !== 0);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  };

  return (
    <div ref={root} onPointerMove={lean} onPointerLeave={rest} onPointerDown={onPointerDown} className="tern-card" style={{ "--turn": turned ? 180 : 0, "--frost": frozen ? 1 : 0 } as React.CSSProperties}>
      <div className="tern-card-body">
        <div data-appearance="dark" aria-hidden={turned} className="tern-card-face">
          <svg aria-hidden viewBox="0 0 320 202" preserveAspectRatio="xMidYMid slice" className="tern-card-art">
            <g fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1">{[0, 1, 2, 3, 4, 5].map((index) => <path key={index} d={`M-10 ${188 - index * 7}C70 ${206 - index * 12} 130 ${150 - index * 15} 196 ${92 - index * 6}S300 ${26 - index * 4} 340 ${34 - index * 9}`} />)}</g>
            <path d={BIRD} fill="currentColor" transform="translate(158 6) rotate(16) scale(7.2)" opacity="0.92" className="tern-card-bird" />
          </svg>
          <Frost ever={ever} />
          <div className="tern-card-words relative flex h-full flex-col justify-between p-5">
            <div className="flex items-start justify-between">
              <span className="flex items-center gap-2 text-title font-semibold"><Bird className="size-5.5" />Tern</span>
              <span data-on={frozen || undefined} className="tern-frozen inline-flex h-6.5 items-center gap-1.5 rounded-full bg-surface px-2.5 text-small font-semibold text-ink"><Snowflake aria-hidden className="size-3.5" />Frozen</span>
            </div>
            <div className="flex items-end justify-between text-body font-medium"><span>{YOU}</span><span className="text-small">Everyday</span></div>
          </div>
          <span aria-hidden className="tern-card-sheen" />
        </div>
        <div data-appearance="dark" aria-hidden={!turned} inert={!turned} className="tern-card-face tern-card-back">
          <span aria-hidden className="absolute inset-x-0 top-5 h-9 bg-black/45" />
          <Frost ever={ever} />
          <div className="tern-card-words relative flex h-full flex-col justify-end gap-3 p-5">
            <div>
              <p className="text-caption">Number</p>
              <div className="flex items-center justify-between gap-2"><p className="font-mono text-title font-medium tracking-tight select-text">{NUMBER}</p><CopyButton value={NUMBER} label="Copy the number" size="sm" className="-my-1 -me-1.5 text-current" /></div>
            </div>
            <dl className="flex gap-8 text-body [&_dt]:text-caption"><div><dt>Good until</dt><dd className="tabular-nums">March 2031</dd></div><div><dt>Check word</dt><dd>plover</dd></div></dl>
          </div>
          <span aria-hidden className="tern-card-sheen" />
        </div>
      </div>
    </div>
  );
}

/** The card, what can be done with it, and how far it goes in a day. */
export function CardSection({ payments, frozen, onFrozen, limit, onLimit }: { payments: Payment[]; frozen: boolean; onFrozen: (frozen: boolean) => void; limit: number; onLimit: (limit: number) => void }) {
  const money = useMoney();
  const [turned, setTurned] = useState(false);
  const today = payments.filter((each) => each.card && each.account === "everyday" && each.date === TODAY).reduce((sum, each) => sum - each.amount, 0);
  const spent = today > limit;
  return (
    <div className="grid gap-5">
      <Plastic turned={turned} onTurned={setTurned} frozen={frozen} />
      <div className="grid grid-cols-2 gap-2 max-[22rem]:[&_svg]:hidden">
        <Button icon={<RotateCcw aria-hidden />} onClick={() => setTurned(!turned)}>{turned ? "Turn it back" : "Show number"}</Button>
        <Button icon={<Snowflake aria-hidden />} aria-pressed={frozen} onClick={() => onFrozen(!frozen)} className={cn(frozen && "text-accent-ink")}>{frozen ? "Unfreeze" : "Freeze"}</Button>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3 text-body"><label htmlFor="tern-limit" className="text-ink-2">Most in a day</label><span className="font-medium text-ink tabular-nums"><Ticker>{money.short(limit)}</Ticker></span></div>
        <Slider id="tern-limit" min={0} max={1000} step={10} value={limit / 100} onValueChange={(value) => onLimit(value * 100)} format={(value) => money.short(value * 100)} disabled={frozen} />
        <Swap id={frozen ? "frozen" : spent ? "past" : "fine"} className={cn("text-small", spent && !frozen ? "text-warn" : "text-ink-3")}>
          {frozen ? "Nothing goes through until you unfreeze it." : spent ? `You’ve spent ${money(today)} today, so it stops here until midnight.` : `${money(today)} so far today.`}
        </Swap>
      </div>
      <span role="status" className="sr-only">{frozen ? "The card is frozen" : ""}</span>
    </div>
  );
}
