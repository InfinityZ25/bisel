import { Backdrop, Gauge, GuardedSwitch, Island, IslandActivity, IslandPiece, Lever, Readout, SoundToggle, Surface, Vessel, burst, ember, hum, shakeScreen, sound, themeStyle, type GaugeHandle, type VesselHandle } from "@bisel/react";
import { Flame, Gauge as Dial, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useTheme } from "../theme.js";

const orders = [{ value: 0, label: "Stop" }, { value: 1, label: "Slow" }, { value: 2, label: "Half" }, { value: 3, label: "Full" }];
/** Bars. Above the line she's asking for trouble. */
const LINE = 12;
const MOST = 16;
/** Where the steam ends up at each order, if nobody lets any off. */
const heads = [3.4, 6.2, 9.4, 15.2];
const START = { bar: 8.6, water: 74, miles: 128.4 };

/** The loud side in one place: everything here answers to the lever, and the whole page to the switch. In the visitor's own colours, with the lights down. */
export function EngineRoom() {
  const theme = useTheme();
  const [order, setOrder] = useState(2);
  const [{ bar, water, miles }, setNow] = useState(START);
  const [venting, setVenting] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [room, gauge, boiler, engine] = [useRef<HTMLDivElement>(null), useRef<GaugeHandle>(null), useRef<VesselHandle>(null), useRef<ReturnType<typeof hum>>(null)];
  const vent = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const hot = bar > LINE;

  useEffect(() => {
    const near = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    near.observe(room.current!);
    return () => near.disconnect();
  }, []);

  // She runs only while somebody's looking.
  useEffect(() => {
    if (!seen) return;
    const beat = setInterval(() => setNow((was) => {
      const to = venting ? 2.6 : heads[order];
      const bar = was.bar + (to - was.bar) * (venting ? 0.2 : 0.035) + (Math.random() - 0.5) * 0.1;
      return { bar, water: Math.max(18, was.water - order * 0.02 - (venting ? 0.5 : 0) + (was.water < 74 && !venting ? 0.12 : 0)), miles: was.miles + order * 0.004 };
    }), 200);
    return () => clearInterval(beat);
  }, [seen, order, venting]);
  useEffect(() => {
    if (venting && bar < 3.4) setVenting(false);
  }, [venting, bar]);

  // The engine is heard only where the sound is on. This asks for nothing else.
  useEffect(() => {
    if (!seen || !order) return;
    const running = (engine.current = hum("engine"));
    return () => running?.stop();
  }, [seen, order === 0]);
  useEffect(() => engine.current?.set(order / 3), [order]);

  const letGo = (on: boolean) => {
    setVenting(on);
    if (!on) return;
    const much = Math.min(1, bar / MOST);
    sound("boom", { volume: 0.4 + much * 0.6 });
    sound("whoosh", { volume: much, delay: 60 });
    shakeScreen({ strength: 0.25 + much * 0.6 });
    boiler.current?.knock(1, 0.4 + much * 0.6);
    burst(vent.current, { kind: "dust", count: 60, power: 0.5 + much * 0.5, angle: -90, spread: 70 });
    burst(vent.current, { kind: "embers", count: 40, power: 0.4 + much * 0.6, angle: -90, spread: 90 });
  };

  return (
    <div ref={room} data-appearance="dark" data-demo="engine-room" className="bisel-theme relative isolate mt-6 overflow-clip rounded-dialog bg-canvas text-ink" style={{ ...themeStyle({ ...theme, material: "glass", cast: "deep", glow: Math.max(0.7, theme.glow), sun: -0.35 }) }}>
      <Backdrop kind={ember} strength={0.45 + Math.min(1, bar / MOST) * 0.55} calm={0.75 - order * 0.25} />
      <Island contained label="The engine room" open={open} onOpenChange={setOpen}>
        <IslandActivity
          id="steam"
          label={hot ? "Too much steam" : "Under way"}
          urgent={hot}
          tone={hot ? "bad" : "accent"}
          icon={<IslandPiece name="sign">{hot ? <TriangleAlert aria-hidden /> : <Flame aria-hidden />}</IslandPiece>}
          compact={<IslandPiece name="bar" className="font-semibold tabular-nums">{hot ? "Too much steam" : `${bar.toFixed(1)} bar`}</IslandPiece>}
          expanded={
            <div className="flex items-center gap-4">
              <Dial aria-hidden className="size-8 flex-none" />
              <p><IslandPiece name="bar" className="w-max text-heading font-semibold tabular-nums">{hot ? "Too much steam" : `${bar.toFixed(1)} bar`}</IslandPiece><span className="block text-small text-ink-3">{hot ? "Lift the glass and let some off." : `${orders[order].label === "Stop" ? "Standing by" : `${orders[order].label} ahead`}. She takes twelve.`}</span></p>
            </div>
          }
        />
      </Island>
      <div className="grid items-end gap-x-6 gap-y-4 px-4 pt-22 pb-6 sm:grid-cols-2 sm:px-8 sm:pb-8 lg:grid-cols-[1fr_auto_1fr]">
        <div className="grid justify-items-center gap-3 lg:justify-self-start">
          <Lever look="arc" aria-label="Order to the engine" min={0} max={3} detents={orders} value={order} onValueChange={setOrder} onDetent={() => sound("detent", { kit: "metal" })} size={300} format={(value) => orders[value].label} />
        </div>
        <div className="grid justify-items-center gap-4 max-lg:order-first max-lg:sm:col-span-2">
          <Gauge ref={gauge} wake figure label="Steam" size={320} max={MOST} value={bar} tremble={hot ? 0.8 : 0.15} zones={[{ from: 10, to: LINE, tone: "warn" }, { from: LINE, tone: "bad" }]} format={(value, aloud) => (aloud ? `${value.toFixed(1)} bar` : value.toFixed(1))}>bar</Gauge>
        </div>
        <div className="flex items-end justify-center gap-7 lg:justify-self-end">
          <Vessel ref={boiler} label="Water in the boiler" value={water} tone={hot ? "bad" : "accent"} className="mb-3 w-36"><span className="text-title font-semibold tabular-nums">{Math.round(water)}%</span></Vessel>
          <div ref={vent}><GuardedSwitch room size={118} label="Let off steam" checked={venting} onCheckedChange={letGo} onLift={() => sound("release", { kit: "metal" })} onShut={() => sound("press", { kit: "metal" })} /></div>
        </div>
      </div>
      <Surface height={0} className="rounded-none! flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line px-4 py-3 sm:px-8">
        <p className="flex items-center gap-3 text-small text-ink-2">Miles <Readout look="flip" size={30} places={5}>{miles.toFixed(1)}</Readout></p>
        <SoundToggle size="sm" />
      </Surface>
    </div>
  );
}
