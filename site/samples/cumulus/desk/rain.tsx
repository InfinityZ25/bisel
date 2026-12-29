import { Button, sound, Ticker, toast, touch } from "@bisel/react";
import { useEffect, useRef } from "react";

import { DAY, midnight } from "../model/heavens.js";
import { min } from "../model/maths.js";
import { millimetres, whenSaid } from "../model/say.js";
import { fallenBetween, snowAt } from "../model/weather.js";
import { onShow, show, useShown } from "../show/clock.js";
import { recall, remember, useMemory } from "../show/memory.js";
import { createNeedle } from "../show/needle.js";
import { useInSight } from "../show/sight.js";
import { Piece } from "./room.js";

/** Until somebody empties it, it's as if they had at eight yesterday. */
const emptiedAt = (id: string) => recall().emptied[id] ?? midnight(show.now) - DAY + 8;
const inIt = () => {
  const { town } = show.here;
  return fallenBetween(town, min(show.at, emptiedAt(town.id)), show.at);
};
const sizes = [10, 25, 50, 100, 200, 400];
const [TOP, BOTTOM] = [44, 186];

/** A glass one stands out in the garden. It fills with what has really come down since it was emptied, and as time's pulled on, with what will. */
export function RainGauge({ className }: { className?: string }) {
  const water = useRef<HTMLElement>(null);
  const sight = useInSight();
  const { emptied } = useMemory();
  const id = useShown(({ here }) => here.town.id);
  const much = useShown(() => millimetres(inIt()));
  const most = useShown(() => sizes.find((size) => size > inIt() * 1.04) ?? 400);
  const since = useShown((now) => whenSaid(emptiedAt(now.here.town.id), now.now));
  const snow = useShown(({ here, at }) => Math.round(snowAt(here.town, at)));
  const falls = useShown(({ here }) => (here.air.rain < 0.05 ? 0 : here.air.white > 0.5 ? 2 : 1));
  useEffect(() => {
    const level = createNeedle((share) => water.current && (water.current.style.transform = `translateY(${((1 - share) * 100).toFixed(2)}%)`), { quick: 1.9, rest: 0.5, fine: 0.002 });
    return onShow(() => {
      const now = inIt();
      level.to(now / (sizes.find((size) => size > now * 1.04) ?? 400));
    }, sight);
  }, [emptied, sight]);
  const empty = () => {
    const before = recall().emptied;
    remember({ emptied: { ...before, [id]: show.now } });
    sound("slide", { kit: "glass", volume: 0.6 });
    touch("tap");
    toast("Emptied over the flower bed", { action: { label: "Undo", onSelect: () => remember({ emptied: before }) } });
  };
  return (
    <Piece title="Rain gauge" className={className} aside={<Button size="sm" variant="ghost" className="-me-2" onClick={empty}>Empty</Button>} inside="flex flex-1 gap-3">
      <div aria-hidden className="cumulus-gauge" data-falls={falls || undefined}>
        <i className="drip" /><i className="drip" /><i className="drip" />
        <span className="tube"><i ref={water} /></span>
        <svg viewBox="0 0 78 196">
          <path d={`M26 30V176Q26 ${BOTTOM} 36 ${BOTTOM}H42Q52 ${BOTTOM} 52 176V30Z`} className="glass" />
        <path d="M12 12L26 32H52L66 12Z" className="funnel" /><path d="M10 10H68" className="lip" />
        {[0.2, 0.4, 0.6, 0.8, 1].map((share) => <path key={share} d={`M52 ${BOTTOM - (BOTTOM - TOP) * share}H${share === 1 ? 42 : 45}`} className="tick" />)}
        {[0.2, 0.6, 1].map((share) => <text key={share} x="57" y={BOTTOM - (BOTTOM - TOP) * share + 3.5}>{most * share}</text>)}
          <path d="M30.5 38V174" className="shine" />
        </svg>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-end pb-1">
        <p className="cumulus-figure"><Ticker>{much}</Ticker><small>mm</small></p>
        <p className="text-small text-pretty text-ink-3">{emptied[id] === undefined ? `${much === "0" ? "Dry since" : "Since"} ${since}. Empty it and it counts from now.` : `${much === "0" ? "Dry since" : "Since"} you emptied it, ${since}.`}</p>
        {snow > 0 && <p className="mt-1 text-small text-ink-2"><Ticker>{snow}</Ticker> cm of snow lying.</p>}
      </div>
    </Piece>
  );
}

