import { Button, cn, IconButton, Ticker } from "@bisel/react";
import { AppWindow, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { sunAt } from "../model/heavens.js";
import { ground, towns, type Town } from "../model/island.js";
import { max, min } from "../model/maths.js";
import { clock, degrees, millimetres, skyName, speed, weekdayOf, windUnits, type Units } from "../model/say.js";
import { airAt, pointOf, windFrom } from "../model/weather.js";
import { onShow, play, useShown } from "../show/clock.js";
import { linesAt, pathOf, type Grid } from "./contours.js";
import { drawPassing, sightOf, type Sight } from "./draw.js";
import { sidesOf, type Spot } from "./labels.js";

/** Metres each sheet begins at. The island's five of them, one on the other. */
const sheets = [0, 150, 400, 760, 1180];
let cut: string[] | undefined;
/** Cuts the sheets out, once. */
function sheetsOf(): string[] {
  if (cut) return cut;
  const grid: Grid = { across: 116, down: 90, step: 4, left: 90, top: 0, values: new Float32Array(116 * 90) };
  for (let index = 0; index < grid.values.length; index++) grid.values[index] = ground(grid.left + (index % grid.across) * grid.step, grid.top + Math.floor(index / grid.across) * grid.step);
  return (cut = sheets.map((from) => pathOf(linesAt(grid, from), 26)));
}

/** The island as cut paper, with the light of the hour on it. */
function Paper({ sight }: { sight: Sight }) {
  const shades = useRef<(SVGSVGElement | null)[]>([]);
  const paths = useMemo(sheetsOf, []);
  const box = `${sight.left} ${sight.top} ${sight.width / sight.scale} ${sight.height / sight.scale}`;
  useEffect(() => onShow(({ inside }) => {
    // On a map north is up, so the sun's at the bottom of it.
    const long = min(9, 1.6 + inside.throws * 1.9);
    for (const shade of shades.current) {
      if (!shade) continue;
      shade.style.transform = `translate3d(${(-inside.from * long * 1.1).toFixed(1)}px, ${(-long * 0.55).toFixed(1)}px, 0)`;
      shade.style.opacity = (0.35 + 0.65 * inside.sun).toFixed(2);
    }
  }), []);
  return paths.map((path, index) => (
    <span key={index} className="contents">
      <svg ref={(shade) => void (shades.current[index] = shade)} viewBox={box} aria-hidden className="cumulus-sheet shade"><path d={path} /></svg>
      <svg viewBox={box} aria-hidden className="cumulus-sheet"><path d={path} data-sheet={index} /></svg>
    </span>
  ));
}

function Pin({ town, sight, spot, units, here, onChoose }: { town: Town; sight: Sight; spot: Spot; units: Units; here: boolean; onChoose: (town: Town) => void }) {
  const temp = useShown(({ at }) => degrees(airAt(town, at).temp, units));
  const sky = useShown(({ at }) => skyName(airAt(town, at), sunAt(at).high < -0.5).toLowerCase());
  return (
    <button
      type="button" onClick={() => onChoose(town)} aria-label={`${town.name}: ${temp}, ${sky}`} aria-current={here || undefined} className={cn("cumulus-pin", here && "chosen")} data-side={spot.side}
      style={{ left: (town.x - sight.left) * sight.scale, top: (town.y - sight.top) * sight.scale }}
    >
      <i aria-hidden /><span style={spot.side === "left" || spot.side === "right" ? { translate: `0 ${spot.along}px` } : { marginLeft: spot.along }}><b>{town.name}</b><Ticker>{temp}</Ticker></span>
    </button>
  );
}

/** The whole island with the weather going over it. */
export default function Island({ units, onChoose, onLook }: { units: Units; onChoose: (town: Town) => void; onLook: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [clouds, rain, wind, night] = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null)];
  const [sight, setSight] = useState<Sight | null>(null);
  useEffect(() => {
    const sized = new ResizeObserver(([entry]) => setSight(sightOf(entry.contentRect.width, entry.contentRect.height)));
    sized.observe(root.current!);
    return () => sized.disconnect();
  }, []);
  useEffect(() => (sight ? drawPassing({ clouds: clouds.current!, rain: rain.current!, wind: wind.current! }, sight) : undefined), [sight]);
  useEffect(() => onShow(({ here }) => void (night.current!.style.opacity = (0.5 * (1 - max(0, min(1, here.light.day * 1.8)))).toFixed(3))), []);
  useEffect(() => () => play(false), []);
  const id = useShown(({ here }) => here.town.id);
  // The stylesheet leaves the names out at the same widths.
  const sides = useMemo(() => sight && sidesOf(towns, id, sight, sight.width < 748 || sight.height < 300), [id, sight]);
  const playing = useShown((now) => now.playing);
  const when = useShown((now) => `${weekdayOf(now.at)} ${clock(now.at, 10)}`);
  return (
    <div ref={root} className="cumulus-window cumulus-map">
      {sight && <Paper sight={sight} />}
      <canvas ref={clouds} aria-hidden className="cumulus-clouds" />
      <div ref={night} aria-hidden className="cumulus-night" />
      <canvas ref={rain} aria-hidden className="cumulus-over" />
      <canvas ref={wind} aria-hidden className="cumulus-over" />
      {sight && sides && <div role="group" aria-label="Towns">{towns.map((town) => <Pin key={town.id} town={town} sight={sight} spot={sides[town.id]} units={units} here={town.id === id} onChoose={onChoose} />)}</div>}
      <Reading units={units} onLook={onLook} />
      <div className="cumulus-play">
        <IconButton label={playing ? "Stop here" : "Play the two days"} variant="primary" size="lg" onClick={() => play(!playing)}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
        <span className="tabular-nums">{when}</span>
      </div>
    </div>
  );
}

/** What it's like in the town that's chosen, and the way to its window. */
function Reading({ units, onLook }: { units: Units; onLook: () => void }) {
  const name = useShown(({ here }) => here.town.name);
  const temp = useShown(({ here }) => degrees(here.air.temp, units));
  const sky = useShown(({ here }) => skyName(here.air, here.light.sun.high < -0.5));
  const wind = useShown(({ here }) => `${speed(here.air.wind, units)} ${windUnits[units.wind][0]} from the ${pointOf(windFrom(here.air))}`);
  const rain = useShown(({ here }) => (here.air.rain <= 0.1 ? "Dry" : `${millimetres(here.air.rain)} mm an hour`));
  return (
    <section aria-label={`The weather in ${name}`} className="cumulus-card cumulus-reading">
      <p className="text-small text-ink-2">{name}</p>
      <p className="cumulus-figure"><Ticker>{temp}</Ticker></p>
      <p className="text-body font-semibold text-ink">{sky}</p>
      <p className="cumulus-next text-small text-ink-2">{rain}, {wind}</p>
      <Button size="sm" icon={<AppWindow aria-hidden />} onClick={onLook}>Its window</Button>
    </section>
  );
}
