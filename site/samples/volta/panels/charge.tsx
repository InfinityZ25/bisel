/* On the cable. The glass beside this one is doing the talking; here's what it comes to, and the way out. */
import { Button, Slider, Ticker, sound } from "@bisel/react";
import { PlugZap } from "lucide-react";

import { setCar, useCar } from "../garage.js";
import { minutesTo, spell, takes } from "../model/charge.js";
import { BATTERY, rangeOf } from "../model/drive.js";
import { useTime } from "../clock.js";
import { useReadings, world } from "../world.js";
import { PanelHead } from "./head.js";

const [WIDE, HIGH] = [320, 96];
const at = (share: number) => `${(share * WIDE).toFixed(1)} ${(HIGH - (takes(share) / 230) * (HIGH - 8)).toFixed(1)}`;
const line = Array.from({ length: 51 }, (_, index) => at(index / 50)).join("L");
/** What it takes at every per cent: quick while it's empty, and slower and slower. So nobody waits for the last tenth without knowing. */
function Curve({ full, limit, offered }: { full: number; limit: number; offered: number }) {
  const [now, stop] = [full * WIDE, limit * WIDE];
  return (
    <figure className="volta-curve">
      <svg viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" role="img" aria-label={`It takes ${Math.round(Math.min(offered, takes(full)))} kW now, and ${Math.round(Math.min(offered, takes(limit)))} kW by the time it’s ${Math.round(limit * 100)} % full`}>
        <clipPath id="volta-in"><path d={`M0 0H${now}V${HIGH}H0z`} /></clipPath>
        <clipPath id="volta-coming"><path d={`M${now} 0H${stop}V${HIGH}H${now}z`} /></clipPath>
        <path d={`M${line}L${WIDE} ${HIGH}L0 ${HIGH}z`} className="volta-curve-rest" />
        <path d={`M${line}L${WIDE} ${HIGH}L0 ${HIGH}z`} clipPath="url(#volta-coming)" className="volta-curve-coming" />
        <path d={`M${line}L${WIDE} ${HIGH}L0 ${HIGH}z`} clipPath="url(#volta-in)" className="volta-curve-in" />
        <path d={`M${line}`} className="volta-curve-line" />
      </svg>
      <figcaption aria-hidden className="flex justify-between text-caption text-ink-3"><span>Empty: quick</span><span>Full: slow</span></figcaption>
    </figure>
  );
}
const money = (amount: number) => `€${amount.toFixed(2)}`;
export default function ChargePanel() {
  const { limit, bill } = useCar();
  const { session, charging, full, left, socket } = useReadings();
  const charger = socket ?? world.road.charger;
  const minutes = Math.ceil(minutesTo(world.drive.energy, charger.power, limit));
  const until = useTime(minutes);
  const reach = Math.round(rangeOf({ energy: limit * BATTERY, usage: world.drive.usage }));
  const { added, cost, seconds } = charging || !bill ? { added: session?.added ?? 0, cost: session?.cost ?? 0, seconds: (session?.minutes ?? 0) * 60 } : bill;
  const facts: [string, string][] = [["In so far", `${added.toFixed(1)} kWh`], ["Comes to", money(cost)], ["Been here", spell(Math.floor(seconds / 60))], charging ? ["Taking", `${session?.power ?? 0} kW`] : ["On average", `${Math.round(seconds ? (added * 3600) / seconds : 0)} kW`]];
  return (
    <div className="volta-stack">
      <PanelHead title={charging ? "Charging" : "All done"}>{charger.name} · {charger.power} kW · {money(charger.price)} a kWh</PanelHead>
      <p className="grid">
        <span className="text-display font-semibold tabular-nums">{charging ? <Ticker>{spell(minutes)}</Ticker> : <><Ticker>{full}</Ticker> %</>}</span>
        <span className="text-body text-ink-2">{charging ? <>to {Math.round(limit * 100)} %, at {until || "–"}</> : "Ready when you are"}</span>
      </p>
      <dl className="volta-bill well">
        {facts.map(([label, value]) => <div key={label}><dt className="text-small text-ink-3">{label}</dt><dd className="text-heading font-semibold tabular-nums"><Ticker>{value}</Ticker></dd></div>)}
      </dl>
      <div className="volta-right grid gap-2">
        <Curve full={full / 100} limit={limit} offered={charger.power} />
        <p aria-hidden className="flex justify-between text-small"><span className="font-medium">How full</span><span className="text-ink-2 tabular-nums">{Math.round(limit * 100)} %</span></p>
        <Slider aria-label="How full it should get" min={50} max={100} step={5} value={Math.round(limit * 100)} format={(value) => `${value} %`} onValueChange={(value) => { setCar({ limit: value / 100 }); sound("tick", { volume: 0.4, pitch: (value - 80) / 5 }); }} className="volta-thick" />
        <p className="text-small text-ink-3">{limit > 0.8 ? "The last part is slow, and the battery would rather you didn’t." : left >= 1 ? `That’s ${reach} km of road, and you have ${Math.round(left)} to go.` : `That’s ${reach} km of road, wherever you’re off to next.`}</p>
      </div>
      <Button size="lg" variant={charging ? "secondary" : "primary"} icon={<PlugZap aria-hidden />} onClick={() => world.plug(false)} className="mt-auto">Unplug</Button>
    </div>
  );
}
