/*
 * The map. What's ahead can be looked at from here, by pointing at it, with the
 * arrows or with a finger: it says what it is, and the snow shows the way there
 * and where that would lead.
 */
import { cn, sound } from "@bisel/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import type { Point } from "./art/cut.js";
import { getInks, onInks } from "./art/inks.js";
import { makeLand, steps, type Track } from "./art/land.js";
import css from "./css/way.css?inline";
import { StopSign } from "./glyphs.js";
import { lightOf } from "./room.js";
import { hash } from "./rules/dice.js";
import { nextStops, nightOf, type Run } from "./rules/run.js";
import { LANES, NIGHTS, roadsTo, type Stop, type StopKind } from "./rules/way.js";
import { doing } from "./store.js";

export const stopNames: Record<StopKind, { name: string; words: string }> = {
  fight: { name: "Eyes", words: "Something’s waiting. Buttons and a card if you get past it" },
  hard: { name: "Large eyes", words: "Worse than the others. It wears a charm" },
  fire: { name: "A fire", words: "Warm the coal, or season a card" },
  trader: { name: "A trader", words: "Buttons for cards, charms and coal" },
  find: { name: "A find", words: "It could be anything" },
  last: { name: "The Long Night", words: "Nobody goes round it" },
};

/** Where each place is, in shares of the map, from the door at one end to the last night at the other. */
const placeOf = (seed: string, { night, lane }: Pick<Stop, "night" | "lane">, tall: boolean): Point => {
  const wild = (what: string) => (hash(`${seed} ${night} ${lane} ${what}`) % 1000) / 1000 - 0.5;
  const last = night === NIGHTS - 1;
  const on = (night + 1) / (NIGHTS + 0.35) + (last ? 0 : wild("on") * 0.022);
  const over = last ? 0.5 : (lane + 0.5) / LANES + wild("over") * 0.09;
  return tall ? [0.07 + over * 0.86, 0.97 - on * 0.95] : [0.02 + on * 0.96, 0.09 + over * 0.82];
};

type MapProps = { run: Run; /** Only to be looked at. */ still?: boolean; /** What's asked, over the top of it. */ children?: ReactNode; className?: string };
export function WayMap({ run, still = false, children, className }: MapProps) {
  const root = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const land = useRef<ReturnType<typeof makeLand> | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [going, setGoing] = useState<number | null>(null);
  const [looked, setLooked] = useState<Stop | null>(null);
  const tall = size.height > size.width;
  const low = !tall && size.height < 431;
  const { seed, way, path, coal, most } = run;
  const night = nightOf(run);
  // The bar and the question lie over the top of it. On a phone the answer does as well.
  const head = tall ? (still ? 72 : size.height < 700 ? 130 : 134) : still ? 24 : low ? 50 : 104;
  const next = nextStops(run);
  const open = still || run.place.at !== "way" ? [] : next;

  const at = useMemo(() => (stop: Pick<Stop, "night" | "lane">): Point => {
    const [x, y] = placeOf(seed, stop, tall);
    return [x * size.width, head + y * (size.height - head)];
  }, [seed, tall, size, head]);
  const door: Point = tall ? [size.width / 2, size.height * 0.975] : [size.width * 0.025, head + (size.height - head) / 2];
  const here = night ? at({ night: night - 1, lane: path[night - 1] }) : door;

  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([{ contentRect: { width, height } }]) => setSize({ width: Math.round(width), height: Math.round(height) }));
    watcher.observe(root.current!);
    land.current = makeLand(board.current!, getInks);
    const quiet = onInks(() => land.current?.repaint());
    return () => {
      watcher.disconnect();
      quiet();
      land.current?.stop();
    };
  }, []);
  useLayoutEffect(() => {
    if (!size.width) return;
    const tracks: Track[] = [
      ...way[0].map((stop): Track => ({ from: door, to: at(stop), kind: path[0] === stop.lane ? "gone" : night || still ? "far" : "open" })),
      ...way.flatMap((stops) => stops.flatMap((stop) => stop.to.map((lane): Track => {
        const to = { night: stop.night + 1, lane };
        const mine = path[stop.night] === stop.lane;
        return { from: at(stop), to: at(to), kind: mine && path[to.night] === lane ? "gone" : mine && to.night === night && open.length ? "open" : "far" };
      }))),
    ];
    land.current!.lay({ ...size, seed: hash(seed) % 100000, spots: [door, ...way.flat().map(at)], tracks: tracks.sort((a, b) => Number(a.kind !== "far") - Number(b.kind !== "far")) });
    land.current!.stand(here, lightOf(coal, most));
    // Where it stands and how it burns are part of the winter.
  }, [size, run]);
  // It has moved on, and what was being looked at may be behind it.
  useEffect(() => setLooked(null), [run]);

  const roads = useMemo(() => looked && roadsTo(way, next, looked), [looked, way, next]);
  const lit = useMemo(() => {
    if (!looked || !roads) return null;
    const [there, after] = [[] as string[], [] as string[]];
    for (const stop of roads.there) if (stop.night === night) there.push(steps({ from: here, to: at(stop) }));
    for (const from of [...roads.there, ...roads.after])
      for (const lane of from.to) {
        const to = way[from.night + 1].find((stop) => stop.lane === lane)!;
        if (roads.there.has(to)) there.push(steps({ from: at(from), to: at(to) }));
        else if (from === looked || roads.after.has(from)) after.push(steps({ from: at(from), to: at(to) }));
      }
    return { there: there.join(""), after: after.join("") };
  }, [looked, roads]);

  const go = (stop: Stop) => {
    if (going !== null) return;
    setGoing(stop.lane);
    setLooked(null);
    sound("whoosh", { volume: 0.3, pitch: -8 });
    land.current!.walk({ from: here, to: at(stop) }, () => doing({ do: "go", lane: stop.lane }));
  };
  const look = (stop: Stop) => ({
    onPointerEnter: (event: { pointerType: string }) => event.pointerType === "mouse" && setLooked(stop),
    onPointerLeave: (event: { pointerType: string }) => event.pointerType === "mouse" && setLooked(null),
    onFocus: () => setLooked(stop),
    onBlur: () => setLooked(null),
  });
  /** To whatever is nearest that way. What's across from it counts for less than what's ahead. */
  const arrows = (event: KeyboardEvent) => {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    const from = (event.target as HTMLElement).closest<HTMLElement>("button.embers-stop");
    if (!way || !from) return;
    event.preventDefault();
    const [x, y] = [from.offsetLeft, from.offsetTop];
    let best: [far: number, to: HTMLElement] | null = null;
    for (const to of event.currentTarget.querySelectorAll<HTMLElement>("button.embers-stop")) {
      const [dx, dy] = [to.offsetLeft - x, to.offsetTop - y];
      const ahead = dx * way[0] + dy * way[1];
      const far = ahead + Math.abs(dx * way[1] + dy * way[0]) * 1.6;
      if (ahead > 12 && (!best || far < best[0])) best = [far, to];
    }
    best?.[1].focus({ preventScroll: true });
  };
  const reached = looked && roads?.there.has(looked);
  // On a tall map there's nowhere to write by a place, so it's said at the top. Nor is there by the last one, which is right under that.
  const saying = looked && <><b>{stopNames[looked.kind].name}, night {looked.night + 1}.</b> {reached ? `${stopNames[looked.kind].words}.` : "There’s no way there from here."}</>;
  return (
    <div ref={root} data-tall={tall || undefined} data-low={low || undefined} data-looked={looked ? "" : undefined} className={cn("embers-land", className)} onPointerDown={(event) => !(event.target as Element).closest(".embers-stop") && setLooked(null)}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <canvas ref={board} aria-hidden />
      {lit && <svg aria-hidden width={size.width} height={size.height}><path d={lit.after} /><path d={lit.there} data-there="" /></svg>}
      {size.width > 0 && (
        <ol aria-label="The way, night by night" onKeyDown={arrows}>
          {way.map((stops, index) => (
            <li key={index}>
              {stops.map((stop) => {
                const [x, y] = at(stop);
                const { name, words } = stopNames[stop.kind];
                const where = { left: x, top: y, "--in": `clamp(${-x + 6}px, -50%, calc(${size.width - x - 6}px - 100%))` } as CSSProperties;
                const gone = path[index] === stop.lane;
                if (index < night)
                  return (
                    <span key={stop.lane} role="img" aria-label={`Night ${index + 1}: ${name}${gone ? ", behind you" : ""}`} title={name} data-gone={gone || undefined} data-here={(gone && index === night - 1) || undefined} data-missed={!gone || undefined} style={where} className="embers-stop">
                      <span className="embers-stop-coin"><StopSign of={stop.kind} /></span>
                    </span>
                  );
                const mine = open.includes(stop);
                // Its name goes where there's nobody: on a short phone that's behind it, unless the coal is right there.
                const under = tall ? size.height < 700 && (!night || Math.abs(here[0] - x) > 40) : y < (low ? size.height * 0.55 : head + 48);
                const seen = looked === stop;
                return (
                  <button
                    key={stop.lane}
                    type="button"
                    aria-label={mine ? `${name}. ${words}` : `Night ${index + 1}: ${name}. ${words}`}
                    data-stop={stop.kind}
                    data-going={(mine && going === stop.lane) || undefined}
                    data-looked={seen || undefined}
                    data-off={(roads && !roads.there.has(stop) && !roads.after.has(stop) && !seen) || undefined}
                    data-under={under || undefined}
                    style={where}
                    onClick={() => (mine ? go(stop) : setLooked(stop))}
                    {...look(stop)}
                    className={cn("embers-stop focus-ring", mine && "embers-stop-open")}
                  >
                    <span className={cn("embers-stop-coin", mine && "raised press-wide")}><StopSign of={stop.kind} /></span>
                    {((mine && !(tall && stop.kind === "last")) || (seen && !tall)) && <span className="embers-stop-name embers-above floating-surface"><b>{name}</b>{seen && !tall && <span>{reached ? words : "There’s no way there from here"}</span>}</span>}
                  </button>
                );
              })}
            </li>
          ))}
        </ol>
      )}
      {(children || tall) && (
        <div className="embers-way-title embers-above floating-surface">
          {children}
          {tall && <p>{saying ?? (night === NIGHTS - 1 ? `${stopNames.last.name}. ${stopNames.last.words}.` : still ? "Press a place to see what’s there." : "Press one further on to see what’s there.")}</p>}
        </div>
      )}
    </div>
  );
}
