/* What's done to the car from a pocket besides opening it: warming it, finding it, filling it. */
import { Button, Dial, Slider, Ticker, Vessel, sound } from "@bisel/react";
import { Megaphone, Plug, Power, SunMedium } from "lucide-react";
import { useEffect, useState } from "react";

import { wink } from "./doing.js";
import { setCar, useCar } from "./garage.js";
import { minutesTo, spell } from "./model/charge.js";
import { useNight, useTime } from "./clock.js";
import { RouteMap } from "./panels/map.js";
import { OUTSIDE, useReadings, world } from "./world.js";

/** It gets there in its own time: a second here is most of a minute there. */
export function Climate() {
  const { air, locked } = useCar();
  const outside = useNight() ? OUTSIDE.night : OUTSIDE.day;
  const [now, setNow] = useState(outside);
  const wanted = air.degrees[0];
  const goal = air.on ? wanted : outside;
  const there = Math.abs(now - goal) < 0.3;
  useEffect(() => {
    if (there) return;
    const timer = setTimeout(() => setNow((now) => now + (goal - now) * 0.16 + Math.sign(goal - now) * 0.12), 1000);
    return () => clearTimeout(timer);
  }, [now, goal, there]);
  const minutes = Math.max(1, Math.round(Math.abs(goal - now) * 0.6));
  return (
    <div className="flex items-center gap-5">
      <Dial look="ring" aria-label="How warm" size={188} min={16} max={28} step={0.5} value={wanted} mark={Math.min(28, Math.max(16, now))} ticks={1} format={(value) => `${value.toFixed(1)} °C`} onValueChange={(degrees) => setCar(({ air }) => ({ air: { ...air, on: true, degrees: [degrees, degrees] } }))}>
        <span className="grid justify-items-center"><span className="text-display font-semibold tabular-nums"><Ticker>{wanted.toFixed(1)}</Ticker>°</span><span className="text-small text-ink-3 tabular-nums">now {now.toFixed(0)}°</span></span>
      </Dial>
      <div className="grid min-w-0 flex-1 gap-3">
        <p role="status" className="text-body text-pretty text-ink-2">{!air.on ? `It’s ${Math.round(now)}° in there. Nobody minds but you.` : there ? "Ready when you are." : `${goal > now ? "Warming up" : "Cooling down"}. About ${minutes} min.`}</p>
        <Button size="lg" variant={air.on ? "secondary" : "primary"} icon={<Power aria-hidden />} aria-pressed={air.on} onClick={() => { setCar(({ air }) => ({ air: { ...air, on: !air.on } })); sound(air.on ? "off" : "on"); }} className="volta-tall">{air.on ? "Leave it" : goal > now || !air.on && wanted > now ? "Warm it up" : "Cool it down"}</Button>
        {locked && <p className="text-small text-ink-3">It stays locked.</p>}
      </div>
    </div>
  );
}

export function Where() {
  const { route, stops } = useCar();
  const { road, parked } = useReadings();
  const { charger, route: to } = world.road;
  const place = parked === "charger" ? charger.name : parked === "end" ? to.name : road;
  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-body text-ink-2">{parked ? <>On <b className="font-semibold text-ink">{place}</b>, four minutes’ walk from you.</> : <>Going along <b className="font-semibold text-ink">{place}</b>. You’re in it.</>}</p>
      <RouteMap route={route} stops={stops} className="volta-where flex-1" />
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" icon={<SunMedium aria-hidden />} onClick={() => { wink(3); sound("tick"); }} className="volta-tall">Wink</Button>
        <Button size="lg" icon={<Megaphone aria-hidden />} onClick={() => { wink(1); sound("alarm", { volume: 0.5 }); }} className="volta-tall">Honk</Button>
      </div>
    </div>
  );
}

export function Charge() {
  const { plugged, limit, bill } = useCar();
  const { full, range, charging, session, socket } = useReadings();
  const can = plugged || socket !== null;
  const minutes = Math.ceil(minutesTo(world.drive.energy, (socket ?? world.road.charger).power, limit));
  const until = useTime(minutes);
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <Vessel label="Battery" value={full} shape="bar" className="volta-vessel"><span className="text-heading font-semibold tabular-nums">{full} %</span></Vessel>
      </div>
      <p role="status" className="text-body text-ink-2">
        {charging ? <>{range} km so far, from {socket?.name.replace("Your", "your") ?? "the wall"}. {spell(minutes)} to {Math.round(limit * 100)} %, at {until}. That’s <b className="font-semibold text-ink tabular-nums">€{(session?.cost ?? 0).toFixed(2)}</b>.</> : plugged && bill ? <>Full enough: {range} km. It came to €{bill.cost.toFixed(2)}.</> : <>{range} km left in it. {socket ? `${socket.name}: ${socket.power} kW, €${socket.price.toFixed(2)} a kWh.` : "Park it at a charger or a front door to plug it in."}</>}
      </p>
      <div className="grid">
        <p aria-hidden className="flex justify-between text-small"><span className="font-medium">How full</span><span className="text-ink-2 tabular-nums">{Math.round(limit * 100)} %</span></p>
        <Slider aria-label="How full it should get" min={50} max={100} step={5} value={Math.round(limit * 100)} format={(value) => `${value} %`} onValueChange={(value) => setCar({ limit: value / 100 })} className="volta-thick" />
      </div>
      <Button size="lg" variant={plugged ? "secondary" : "primary"} icon={<Plug aria-hidden />} disabled={!can} onClick={() => world.plug(!plugged)} className="volta-tall">{plugged ? "Unplug" : "Plug in"}</Button>
    </div>
  );
}
