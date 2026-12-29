import { Button, Gauge, Slider, type GaugeHandle } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

/** The needle has mass. It swings past, comes back, and runs against a pin when there's more than the scale can show. */
export function Basic() {
  const [speed, setSpeed] = useState(2400);
  return (
    <div className="grid w-full justify-items-center gap-6">
      <Gauge wake peak figure label="Spindle speed" size={288} max={6000} value={speed} zones={[{ from: 4200, to: 5000, tone: "warn" }, { from: 5000, tone: "bad" }]} scale={(value) => String(value / 1000)} format={(value, aloud) => (aloud ? `${value} rpm` : (value / 1000).toFixed(1))}>× 1000 rpm</Gauge>
      <div className="flex flex-wrap justify-center gap-2">
        {[0, 900, 2400, 4600, 7000].map((value) => <Button key={value} size="sm" onClick={() => setSpeed(value)}>{value === 7000 ? "Too much" : value}</Button>)}
      </div>
    </div>
  );
}

/** From a ref, for what changes sixty times a second. The page isn't drawn again: only the needle moves. */
export function Live() {
  const [left, right] = [useRef<GaugeHandle>(null), useRef<GaugeHandle>(null)];
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const play = (now: number) => {
      const beat = Math.exp(-((now % 520) / 520) * 3.2);
      left.current?.set(-22 + 21 * beat + 3 * Math.random());
      right.current?.set(-22 + 19 * Math.exp(-(((now + 130) % 520) / 520) * 3) + 4 * Math.random());
      frame = requestAnimationFrame(play);
    };
    frame = requestAnimationFrame(play);
    return () => {
      cancelAnimationFrame(frame);
      left.current?.set(-22);
      right.current?.set(-22);
    };
  }, [playing]);
  const shared = { shape: "window", min: -22, max: 3, value: -22, size: 260, mass: 0.35, ticks: [-20, -10, -7, -5, -3, 0, 3], minor: 1, place: (level: number) => (10 ** (level / 20) - 0.079) / 1.334, zones: [{ from: 0, tone: "bad" }] } as const;
  return (
    <div className="grid w-full justify-items-center gap-5">
      <div className="flex flex-wrap justify-center gap-4">
        <Gauge ref={left} label="Left" {...shared}>VU left</Gauge>
        <Gauge ref={right} label="Right" {...shared}>VU right</Gauge>
      </div>
      <Button onClick={() => setPlaying(!playing)}>{playing ? "Stop" : "Play something"}</Button>
    </div>
  );
}

/** A band of light, whole or in pieces. The colours of its zones are lit as it gets to them. */
export function Light() {
  const [charge, setCharge] = useState(64);
  const zones = [{ from: 0, tone: "bad" }, { from: 15, tone: "warn" }, { from: 35, tone: "good" }] as const;
  return (
    <div className="grid w-full max-w-xl justify-items-center gap-8">
      <div className="flex flex-wrap items-center justify-center gap-10">
        <Gauge look="segments" figure peak={1200} label="Battery" value={charge} zones={zones} format={(value) => `${Math.round(value)} %`}>Workshop battery</Gauge>
        <Gauge look="arc" figure label="Water pressure" size={208} max={10} value={charge / 10}>bar</Gauge>
      </div>
      <Slider aria-label="Charge" className="max-w-64" value={charge} onValueChange={setCharge} />
    </div>
  );
}

/** Lying flat, and small. The scale thins out by itself until every line has room, and a needle under load can tremble. */
export function Sizes() {
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-4 gap-y-6">
      <Gauge shape="half" label="Dust extraction" size={220} value={88} max={120} tremble={0.7} tone="bad" figure>m³ a minute</Gauge>
      <Gauge label="Boiler" size={132} max={4} value={1.2} zones={[{ from: 3, tone: "bad" }]} />
      <Gauge label="Glue" size={84} value={71} />
      <Gauge shape="half" look="segments" label="Oil" size={124} value={58} figure />
      <Gauge look="arc" label="Shift" size={64} value={35} figure />
    </div>
  );
}
