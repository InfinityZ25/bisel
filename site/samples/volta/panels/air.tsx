/* The air. You take hold of it and put it where you want it; how warm, how much and what the seats do are under it. */
import { Button, IconButton, Slider, Ticker, cn, prefersReducedMotion, sound } from "@bisel/react";
import { Armchair, Minus, Plus, Power } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";

import { getCar, setCar, useCar } from "../garage.js";
import { comfort, type Aim, type Pair } from "../model/car.js";
import { useNight } from "../clock.js";
import { tell } from "../tell.js";
import { OUTSIDE, useReadings, world } from "../world.js";
import { PanelHead } from "./head.js";
import { drawAir, type Colours } from "./stream.js";

const sides = ["Your side", "The other side"] as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const swap = <T,>(pair: Pair<T>, side: number, value: T): Pair<T> => (side ? [pair[0], value] : [value, pair[1]]);
const place = ({ x, y }: Aim, side: number) => {
  const across = x - (side ? 0.73 : 0.27);
  return `${y < 0.34 ? "on the windscreen" : y < 0.56 ? "in your face" : y < 0.78 ? "on your chest" : "at your feet"}${Math.abs(across) < 0.09 ? "" : across < 0 ? ", to the left" : ", to the right"}`;
};
const read = (near: Element): Colours => {
  const of = (colour: string) => {
    const probe = Object.assign(document.createElement("i"), { style: `forced-color-adjust:none;color:${colour}` });
    near.append(probe);
    const found = getComputedStyle(probe).color;
    probe.remove();
    return found;
  };
  return { mild: of("var(--bisel-lamp-accent)"), warm: of("var(--bisel-lamp-warn)"), cool: of("light-dark(oklch(0.62 0.03 240), oklch(0.88 0.02 240))"), slot: of("var(--bisel-ink-3)"), dash: of("var(--bisel-line-strong)") };
};

/** Two handfuls of air. Each goes where it's dragged, or where the arrows send it. */
function Field() {
  const { air, seats } = useCar();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stir = useRef<() => void>(() => {});
  useEffect(() => {
    const element = canvas.current!;
    const pen = element.getContext("2d")!;
    let colours = read(element.parentElement!);
    let [width, height, dense] = [1, 1, 1];
    let time = 3;
    let until = 0;
    let shown = 0;
    /** What the air does follows what's asked of it, as air does. */
    let aims = getCar().air.aims.map((aim) => ({ ...aim })) as Pair<Aim>;
    const draw = (seconds: number) => {
      const { air: wanted } = getCar();
      const much = wanted.on ? wanted.much : 0;
      const calm = prefersReducedMotion();
      const share = calm || seconds === 0 ? 1 : 1 - Math.exp(-seconds * 7);
      shown += (much - shown) * share;
      aims = aims.map((aim, side) => ({ x: aim.x + (wanted.aims[side].x - aim.x) * share, y: aim.y + (wanted.aims[side].y - aim.y) * share })) as Pair<Aim>;
      if (!calm) time += seconds;
      element.style.opacity = String(Math.min(1, shown * 8));
      if (shown > 0.005) drawAir(pen, width, height, dense, { aims, much: shown, warm: [wanted.degrees[0] - 21, wanted.degrees[1] - 21], time }, colours);
      return !calm && performance.now() < until;
    };
    stir.current = () => {
      until = performance.now() + 2600;
      world.wake();
    };
    const watch = new ResizeObserver(() => {
      [width, height] = [element.clientWidth, element.clientHeight];
      dense = Math.min(2, devicePixelRatio);
      Object.assign(element, { width: width * dense, height: height * dense });
      draw(0);
    });
    watch.observe(element);
    const off = world.onFrame(draw);
    const unpaint = world.onPaint(() => void (colours = read(element.parentElement!)));
    return () => {
      watch.disconnect();
      off();
      unpaint();
    };
  }, []);
  useEffect(() => stir.current(), [air, seats]);

  const move = (side: 0 | 1, to: Aim) => setCar(({ air }) => ({ air: { ...air, on: true, aims: swap(air.aims, side, { x: clamp(to.x, side ? 0.5 : 0.06, side ? 0.94 : 0.5), y: clamp(to.y, 0.2, 0.9) }) } }));
  const grab = useRef<{ side: 0 | 1; dx: number; dy: number } | null>(null);
  const onMove = (event: PointerEvent<HTMLElement>) => {
    const { current: held } = grab;
    if (!held) return;
    const box = canvas.current!.getBoundingClientRect();
    move(held.side, { x: (event.clientX - held.dx - box.left) / box.width, y: (event.clientY - held.dy - box.top) / box.height });
  };
  const onKey = (event: KeyboardEvent, side: 0 | 1) => {
    const way = { ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[event.key];
    if (!way) return;
    event.preventDefault();
    const { x, y } = getCar().air.aims[side];
    move(side, { x: x + way[0], y: y + way[1] });
  };
  return (
    <div className="volta-right volta-air well" data-off={!air.on || undefined}>
      <span aria-hidden className="volta-vents"><i /><i /><i /><i /></span>
      <canvas ref={canvas} aria-hidden />
      {([0, 1] as const).map((side) => {
        const warm = seats[side];
        return (
          <button
            key={side}
            type="button"
            aria-label={`${side ? "The other" : "Your"} seat, ${warm ? `warm, ${warm} of 3` : "not heated"}`}
            onClick={() => {
              setCar({ seats: swap(seats, side, (warm + 1) % 4) });
              sound("detent", { pitch: warm < 3 ? warm * 3 : -5, from: side ? 0.8 : 0.3 });
            }}
            style={{ "--warm": warm / 3 } as React.CSSProperties}
            className="volta-seat focus-ring"
          >
            <span className="volta-seat-back" /><span className="volta-seat-head" />
            <span className="volta-seat-warm"><i data-on={warm > 0 || undefined} /><i data-on={warm > 1 || undefined} /><i data-on={warm > 2 || undefined} /></span>
          </button>
        );
      })}
      {([0, 1] as const).map((side) => (
        <div
          key={side}
          role="slider"
          tabIndex={0}
          aria-label={`${sides[side]}: where the air goes`}
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((1 - air.aims[side].y) * 100)}
          aria-valuetext={place(air.aims[side], side)}
          className="volta-aim focus-ring"
          style={{ left: `${air.aims[side].x * 100}%`, top: `${air.aims[side].y * 100}%` }}
          onKeyDown={(event) => onKey(event, side)}
          onPointerDown={(event) => {
            if (event.button) return;
            const box = event.currentTarget.getBoundingClientRect();
            event.currentTarget.setPointerCapture(event.pointerId);
            grab.current = { side, dx: event.clientX - box.left - box.width / 2, dy: event.clientY - box.top - box.height / 2 };
            sound("tap", { volume: 0.4 });
          }}
          onPointerMove={onMove}
          onPointerUp={() => (grab.current = null)}
          onPointerCancel={() => (grab.current = null)}
        ><i /></div>
      ))}
    </div>
  );
}

function Degrees({ side }: { side: 0 | 1 }) {
  const { air } = useCar();
  const degrees = air.degrees[side];
  const turn = (by: number) => {
    setCar(({ air }) => ({ air: { ...air, on: true, degrees: swap(air.degrees, side, clamp(air.degrees[side] + by, 16, 28)) } }));
    sound("tick", { pitch: degrees - 21, volume: 0.6 });
  };
  const whose = side ? "the other side" : "your side";
  return (
    <div role="group" aria-label={sides[side]} className="flex items-center justify-between">
      <IconButton size="lg" variant="secondary" label={`Cooler on ${whose}`} tip={false} disabled={degrees <= 16} onClick={() => turn(-0.5)}><Minus aria-hidden /></IconButton>
      <span role="status" className="text-heading font-semibold tabular-nums"><Ticker>{degrees.toFixed(1)}</Ticker>°</span>
      <IconButton size="lg" variant="secondary" label={`Warmer on ${whose}`} tip={false} disabled={degrees >= 28} onClick={() => turn(0.5)}><Plus aria-hidden /></IconButton>
    </div>
  );
}

export default function AirPanel() {
  const { air, seats } = useCar();
  const night = useNight();
  const { usage } = useReadings();
  const off = !air.on && !seats[0] && !seats[1];
  const takes = comfort({ air, seats }, night ? OUTSIDE.night : OUTSIDE.day);
  const allOff = () => {
    const before = { air: getCar().air, seats: getCar().seats };
    setCar({ air: { ...before.air, on: false }, seats: [0, 0] });
    sound("off");
    tell("The air and the seats are off", { action: { label: "Undo", onSelect: () => setCar(before) } });
  };
  return (
    <div className="volta-stack">
      <PanelHead title="Air" end={<Button size="lg" icon={<Power aria-hidden />} onClick={() => (off ? setCar({ air: { ...air, on: true } }) : allOff())}>{off ? "Turn on" : "All off"}</Button>}>
        {air.on ? `Takes ${takes.toFixed(1)} kW, or ${Math.max(1, Math.round((takes * 1000) / usage))} km of road an hour` : "Off. The windows still work."}
      </PanelHead>
      <Field />
      <div className="grid grid-cols-2 gap-6"><Degrees side={0} /><Degrees side={1} /></div>
      <Slider aria-label="How hard it blows" min={5} max={100} step={5} value={Math.round(air.much * 100)} format={(value) => `${value} %`} onValueChange={(value) => setCar(({ air }) => ({ air: { ...air, on: true, much: value / 100 } }))} className={cn("volta-thick", !air.on && "opacity-60")} />
      <p className="flex items-center gap-2 text-small text-ink-3"><Armchair aria-hidden className="size-4 shrink-0" />Press a seat to warm it. It takes less than warming the air.</p>
    </div>
  );
}
