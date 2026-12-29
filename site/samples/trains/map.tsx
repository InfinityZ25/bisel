/* The map: the country, its lines, and the journey drawn along them. Press a town to go there, or draw the trip from one town to another. */
import { cn, createSpring, holdCursor, type LiveSpring, still, Swap, Ticker } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { heading, town, towns, type Journey, type LineId, type TownId } from "./data.js";
import { along, distance, nearest, pointAt, spotOf, tall, townNear, way, whereAt, wide, type Country, type Spot } from "./geo.js";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const lines = ["coast", "fell", "ferry"] as const;

/** One end of the route. It gets to a new place along the line, from wherever it is and at the speed it has. */
function traveller(map: Country, start: Spot, onMove: () => void) {
  let here = start;
  let goal = start;
  let pieces = way(map, start, start);
  const spring: LiveSpring = createSpring(0, (far) => {
    here = along(pieces, far);
    onMove();
  }, 0.3);
  const go = (to: Spot, response: number) => {
    if (goal.line === to.line && goal.s === to.s) return;
    // The way it's moving now, which may be back from where it's asked to go.
    const last = pieces.at(-1)!;
    const first = way(map, here, to)[0];
    const now = pieces.find((piece) => piece.line === here.line) ?? last;
    const same = Math.sign(now.to - now.from) === Math.sign(first.to - first.from);
    const speed = spring.velocity * (same ? 1 : -1);
    const from = here;
    goal = to;
    pieces = way(map, from, to);
    spring.stop();
    spring.jump(0);
    spring.to(distance(map, from, to), { response, velocity: speed });
  };
  return {
    get here() { return here; },
    go,
    jump(to: Spot) {
      goal = here = to;
      pieces = way(map, to, to);
      spring.jump(0);
    },
    stop: () => spring.stop(),
  };
}

export type MapProps = {
  from: TownId;
  to: TownId;
  onRoute: (from: TownId, to: TownId) => void;
  /** A journey under way: its train is on the line, where it is at this minute. */
  riding?: { journey: Journey; minute: number } | null;
};

/** The drawing twice: wide, and tall for a narrow window. Only one of them shows. */
export function LineMap(props: MapProps) {
  return (
    <>
      <Drawing map={wide} className="max-lg:hidden" {...props} />
      <Drawing map={tall} className="max-w-[26rem] lg:hidden" {...props} />
    </>
  );
}

const place = (map: Country, x: number, y: number) => ({ left: `${((x / map.width) * 100).toFixed(3)}%`, top: `${((y / map.height) * 100).toFixed(3)}%` }) as CSSProperties;
const nameSide = {
  above: "bottom-[calc(50%+0.7rem)] start-1/2 -translate-x-1/2",
  below: "top-[calc(50%+0.7rem)] start-1/2 -translate-x-1/2",
  end: "start-[calc(50%+0.85rem)] top-1/2 -translate-y-1/2",
  start: "end-[calc(50%+0.85rem)] top-1/2 -translate-y-1/2",
};

function Drawing({ map, from, to, onRoute, riding, className }: MapProps & { map: Country; className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const range = useRef<Partial<Record<LineId, SVGPathElement | null>>>({});
  const done = useRef<Partial<Record<LineId, SVGPathElement | null>>>({});
  const pins = useRef<{ from?: HTMLElement | null; to?: HTMLElement | null; train?: SVGGElement | null }>({});
  const ends = useRef<{ from: ReturnType<typeof traveller>; to: ReturnType<typeof traveller> } | null>(null);
  const [held, setHeld] = useState(false);
  const latest = useRef({ from, to, onRoute, riding });
  useBeforePaint(() => {
    latest.current = { from, to, onRoute, riding };
  });

  /** Uncovers each line between two places, and hides the rest of it. */
  const show = (paths: typeof range.current, a: Spot, b: Spot) => {
    const pieces = way(map, a, b);
    for (const line of lines) {
      const path = paths[line];
      if (!path) continue;
      const piece = pieces.find((each) => each.line === line);
      const [low, high] = piece ? [Math.min(piece.from, piece.to), Math.max(piece.from, piece.to)] : [0, 0];
      path.style.strokeDasharray = `${(high - low).toFixed(1)} 9999`;
      path.style.strokeDashoffset = (-low).toFixed(1);
      path.style.visibility = high - low > 0.5 ? "visible" : "hidden";
    }
  };
  const paint = () => {
    const both = ends.current;
    if (!both) return;
    const [a, b] = [both.from.here, both.to.here];
    show(range.current, a, b);
    for (const [key, spot] of [["from", a], ["to", b]] as const) {
      const pin = pins.current[key];
      const { x, y } = pointAt(map, spot);
      if (pin) Object.assign(pin.style, place(map, x, y));
    }
    const ride = latest.current.riding;
    const train = pins.current.train;
    if (!ride) return show(done.current, a, b);
    const { spot, line } = whereAt(map, ride.journey, ride.minute);
    show(done.current, spotOf(map, ride.journey.from), spot);
    if (!train) return;
    const { x, y, angle } = pointAt(map, spot);
    const leg = ride.journey.legs.find((each) => each.service.line === line)!;
    const back = line === "coast" ? heading(leg) === -1 : way(map, spotOf(map, leg.calls[0].town), spotOf(map, leg.calls.at(-1)!.town)).at(-1)!.to === 0;
    train.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(angle + (back ? 180 : 0)).toFixed(1)})`);
    train.dataset.line = line;
  };
  useBeforePaint(() => {
    const made = { from: traveller(map, spotOf(map, from), paint), to: traveller(map, spotOf(map, to), paint) };
    ends.current = made;
    paint();
    return () => {
      made.from.stop();
      made.to.stop();
    };
  }, []);
  const holding = useRef(false);
  useBeforePaint(() => {
    const both = ends.current;
    if (!both) return;
    // Nobody sees the other drawing move.
    const quiet = still() || !stage.current?.offsetWidth;
    for (const [end, id] of [[both.from, from], [both.to, to]] as const) {
      if (end === both.to && holding.current) continue;
      if (quiet) end.jump(spotOf(map, id));
      else end.go(spotOf(map, id), 0.62);
    }
    paint();
  }, [from, to]);
  useBeforePaint(paint, [riding?.journey, riding?.minute]);

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  /** Taken at a town, the far end of the route is in the hand until it's let go. */
  const onPointerDown = (event: PointerEvent<HTMLElement>, id: TownId) => {
    const element = stage.current;
    const both = ends.current;
    if (!element || !both || event.button !== 0 || release.current || riding) return;
    const start = { x: event.clientX, y: event.clientY };
    const before = latest.current;
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!caught) {
        if (Math.hypot(moved.clientX - start.x, moved.clientY - start.y) < 6) return;
        caught = holding.current = true;
        setHeld(true);
        letGoCursor = holdCursor("grabbing");
        // From the town it's going to, the end is picked up. From any other, a new journey starts there.
        if (id !== before.to) {
          both.from.jump(spotOf(map, id));
          both.to.jump(spotOf(map, id));
        }
      }
      const box = element.getBoundingClientRect();
      const spot = nearest(map, ((moved.clientX - box.left) / box.width) * map.width, ((moved.clientY - box.top) / box.height) * map.height);
      if (distance(map, both.to.here, spot) < 14) {
        both.to.jump(spot);
        paint();
      } else both.to.go(spot, 0.14);
      const over = townNear(map, spot);
      const begin = id === before.to ? before.from : id;
      if (over !== begin && (over !== latest.current.to || begin !== latest.current.from)) latest.current.onRoute(begin, over);
    };
    const end = () => {
      release.current = null;
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      if (!caught) return;
      letGoCursor?.();
      setHeld(false);
      holding.current = false;
      both.from.go(spotOf(map, latest.current.from), 0.4);
      both.to.go(spotOf(map, latest.current.to), 0.32);
      paint();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      if (caught) addEventListener("click", (click) => (click.preventDefault(), click.stopPropagation()), { capture: true, once: true, signal: AbortSignal.timeout(60) });
      end();
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };

  const steps = [map.tracks.coast, map.tracks.fell, map.tracks.ferry];
  const mask = `trains-${map.width}`;
  const first = { from: pointAt(map, spotOf(map, from)), to: pointAt(map, spotOf(map, to)) };
  return (
    <div ref={stage} className={cn("relative mx-auto w-full select-none", className)} style={{ aspectRatio: `${map.width} / ${map.height}` }}>
      <svg aria-hidden viewBox={`0 0 ${map.width} ${map.height}`} className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* The water gets deeper in bands that follow the shore. */}
        {[150, 96, 48].map((width) => <g key={width} stroke="var(--shallow)" strokeWidth={width} strokeOpacity="0.5"><path d={map.coast} /><path d={map.island} /></g>)}
        <g fill="var(--land)" stroke="var(--shore)" strokeWidth="1.25"><path d={map.land} /><path d={map.island} /></g>
        {map.contours.map((d, index) => <path key={index} d={d} fill="var(--rise)" fillOpacity="0.055" stroke="var(--contour)" strokeWidth={index % 3 === 2 ? 1.1 : 0.7} />)}
        <Lighthouse map={map} />
        {/* The three lines as they always are: track with its sleepers, and a crossing. */}
        <g stroke="var(--track)" strokeWidth="2.5">
          {steps.slice(0, 2).map((track, index) => <g key={index}><path d={track.d} strokeWidth="2" /><path d={track.d} strokeWidth="6" strokeDasharray="1.2 7" strokeLinecap="butt" /></g>)}
          <path d={steps[2].d} strokeWidth="3" strokeDasharray="0.1 11" />
        </g>
        <mask id={`${mask}-all`} maskUnits="userSpaceOnUse" x="0" y="0" width={map.width} height={map.height}><path ref={(path) => void (range.current.ferry = path)} d={steps[2].d} stroke="white" strokeWidth="14" strokeLinecap="butt" /></mask>
        <mask id={`${mask}-done`} maskUnits="userSpaceOnUse" x="0" y="0" width={map.width} height={map.height}><path ref={(path) => void (done.current.ferry = path)} d={steps[2].d} stroke="white" strokeWidth="14" strokeLinecap="butt" /></mask>
        {(["all", "done"] as const).map((part) => (
          <g key={part} stroke={part === "all" ? "var(--bisel-accent-muted)" : "var(--route)"} strokeWidth="7">
            {(["coast", "fell"] as const).map((line) => <path key={line} ref={(path) => void ((part === "all" ? range : done).current[line] = path)} d={map.tracks[line].d} />)}
            <path d={steps[2].d} mask={`url(#${mask}-${part})`} strokeDasharray="0.1 11" />
          </g>
        ))}
      </svg>
      <ul aria-label="Towns" className="contents">
        {towns.map(({ id, name }) => {
          const { x, y } = pointAt(map, spotOf(map, id));
          const ending = id === from || id === to;
          return (
            <li key={id} className="absolute size-0" style={place(map, x, y)}>
              <button
                type="button"
                aria-label={id === to ? `${name}, where you’re going` : id === from ? `${name}, where you start. Press to turn the trip round` : `Go to ${name}`}
                disabled={Boolean(riding)}
                onPointerDown={(event) => onPointerDown(event, id)}
                onClick={() => (id === from ? onRoute(to, from) : id !== to && onRoute(from, id))}
                className={cn("group/town focus-ring absolute -start-[1.375rem] -top-[1.375rem] grid size-11 touch-none place-items-center rounded-full", id === to && !riding ? "enabled:cursor-grab" : "enabled:cursor-pointer")}
              >
                <span className={cn("size-2.5 rounded-full border-2 border-(--track) bg-(--land) transition-[scale] duration-(--bisel-duration-press) ease-settle", (id === to || (id === from && !riding)) ? "scale-0" : "group-enabled/town:group-hover/town:scale-150")} />
                <span className={cn("pointer-events-none absolute whitespace-nowrap text-small [paint-order:stroke] [-webkit-text-stroke:3px_var(--land)]", nameSide[map.names[id]], id === to && (map.names[id] === "end" ? "ms-1.5" : map.names[id] === "start" && "me-1.5"), (id === "vell" || id === "corrow") && "[-webkit-text-stroke-width:0]", ending ? "font-semibold text-ink" : "font-medium text-ink-2 group-enabled/town:group-hover/town:text-ink")}>{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <svg aria-hidden viewBox={`0 0 ${map.width} ${map.height}`} className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <g ref={(group) => void (pins.current.train = group)} className={cn("group/train transition-opacity duration-(--bisel-duration-base)", (!riding || riding.minute >= riding.journey.arrives) && "opacity-0")}>
          <g className="group-data-[line=ferry]/train:hidden">
            <rect x="-24" y="-8.5" width="48" height="17" rx="8.5" fill="var(--land)" />
            <path d="M-19-5.5h28c6 0 11 2.5 11 5.5s-5 5.5-11 5.5h-28a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" fill="var(--route)" />
            <path d="M12-3c2.500.500 4 1.600 4 3s-1.500 2.500-4 3zM-15-1.500h6v3h-6zM-6-1.500h6v3h-6z" fill="var(--bisel-on-accent)" fillOpacity="0.9" />
          </g>
          <g className="hidden group-data-[line=ferry]/train:block">
            <path d="M-17-8h18c9 0 18 4 22 8-4 4-13 8-22 8h-18c-2 0-3-1-3-3v-10c0-2 1-3 3-3z" fill="var(--land)" />
            <path d="M-14-5.500h15c7 0 13 2.500 17 5.500-4 3-10 5.500-17 5.500h-15z" fill="var(--route)" />
            <rect x="-9" y="-2.500" width="11" height="5" rx="1" fill="var(--bisel-on-accent)" fillOpacity="0.9" />
          </g>
        </g>
      </svg>
      <Pin ref={(pin) => void (pins.current.from = pin)} style={place(map, first.from.x, first.from.y)}><span className={cn("block size-4 rounded-full border-[4.5px] border-(--route) bg-surface transition-[scale,opacity] duration-(--bisel-duration-base) ease-settle", riding && "scale-50 opacity-0")} /></Pin>
      <Pin ref={(pin) => void (pins.current.to = pin)} style={place(map, first.to.x, first.to.y)}><span className={cn("grid size-5.5 place-items-center rounded-full bg-(--route) shadow-[0_0_0_2.5px_var(--bisel-surface),0_3px_8px_rgb(0_0_0/0.28)] transition-[scale] duration-(--bisel-duration-press) ease-settle", held && "scale-125")}><span className="size-1.5 rounded-full bg-on-accent" /></span></Pin>
    </div>
  );
}

const Pin = ({ ref, style, children }: { ref: (element: HTMLElement | null) => void; style: CSSProperties; children: ReactNode }) => (
  <span ref={ref} aria-hidden className="pointer-events-none absolute -translate-1/2" style={style}>{children}</span>
);

function Lighthouse({ map }: { map: Country }) {
  const { x, y } = pointAt(map, spotOf(map, "lanthorn"));
  const [dx, dy] = map === wide ? [14, 52] : [-42, 6];
  return (
    <g transform={`translate(${x + dx} ${y + dy})`} fill="var(--track)">
      <path d="M-3.500 9l1.200-15h4.600l1.200 15z" /><path d="M-3.200-11h6.400v3.500h-6.400z" />
      <path d="M-7-9.500l-9-3.500v7zM7-9.500l9-3.500v7z" fillOpacity="0.35" />
    </g>
  );
}

/** The trip in words, over the map: from, to, how long and how much. */
export function Headline({ from, to, time, price, paid }: { from: TownId; to: TownId; time: string; price: string | null; paid: boolean }) {
  return (
    <div className="grid justify-items-start gap-1.5">
      <h1 tabIndex={-1} className="grid outline-none text-display font-semibold text-ink max-[360px]:text-heading">
        <Swap as="span" id={from}>{town(from).name}</Swap>
        <span className="flex gap-[0.3em]">to <Swap as="span" id={to}>{town(to).name}</Swap></span>
      </h1>
      <p className="text-title text-ink-2 max-[360px]:text-body"><Ticker>{time}</Ticker>{price ? <>, {paid ? "paid" : "from"} <Ticker className="font-semibold text-ink">{price}</Ticker></> : ", none left today"}</p>
    </div>
  );
}
