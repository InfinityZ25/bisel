import { cn, Ticker } from "@bisel/react";
import { Shirt } from "lucide-react";
import { useEffect, useMemo, useRef, useSyncExternalStore, type PointerEvent, type ReactNode, type RefObject } from "react";

import { nextChange, wear } from "../model/ahead.js";
import { clock, dateName, degrees, shortDate, skyName, type Units } from "../model/say.js";
import { round } from "../model/maths.js";
import { Shaded } from "../desk/room.js";
import { show, useShown } from "../show/clock.js";
import { Chime } from "./chime.js";
import { openPane, type Pane } from "./pane.js";
import { Snow } from "./snow.js";
import { lastThunder, onThunder } from "./thunder.js";

const nobody = () => null;

/** What there was to hear. */
function Thunder() {
  const heard = useSyncExternalStore(onThunder, lastThunder, nobody);
  const near = useShown(({ here }) => here.air.strikes > 0.3);
  if (!heard || !near) return null;
  return <p role="status" className="cumulus-pill">{heard.rolled ? `That was ${Math.max(1, round(heard.far))} km away` : "Lightning. Count the seconds"}</p>;
}

export function WindowPane({ units, pane, children, className }: { units: Units; pane: RefObject<Pane | null>; children?: ReactNode; className?: string }) {
  const glass = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = glass.current!;
    const open = (pane.current = openPane(element));
    // The water goes round whatever's stuck on the glass, wherever the screen's size puts it.
    const measure = () => {
      const outer = element.getBoundingClientRect();
      open.cards = [...element.querySelectorAll("[data-glass]")].map((card) => {
        const box = card.getBoundingClientRect();
        return { x: box.left - outer.left, y: box.top - outer.top, width: box.width, height: box.height };
      });
      const card = open.cards[0];
      // The town stands in what's left beside the card, and the sun goes over that.
      open.clear = card && outer.width > 640 ? (card.x + card.width) / outer.width : 0;
      const hangs = element.closest(".cumulus-desk")?.querySelector(".cumulus-lamp")?.getBoundingClientRect();
      open.lamp = hangs?.height ? [(hangs.left - outer.left) / outer.width, 1 - (hangs.bottom - outer.top) / outer.height] : null;
      open.changed();
    };
    const sized = new ResizeObserver(measure);
    const watch = () => {
      sized.disconnect();
      sized.observe(element);
      for (const card of element.querySelectorAll("[data-glass]")) sized.observe(card);
    };
    watch();
    // Warnings are stuck on and taken off.
    const cards = new MutationObserver(watch);
    cards.observe(element, { childList: true });
    return () => {
      cards.disconnect();
      sized.disconnect();
      open.close();
      pane.current = null;
    };
  }, [pane]);
  const wipe = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("[data-glass], button")) return pane.current?.lift();
    const box = event.currentTarget.getBoundingClientRect();
    pane.current?.wipe(event.clientX - box.left, event.clientY - box.top);
  };
  return (
    <div ref={glass} className={cn("cumulus-window", className)} onPointerMove={wipe} onPointerLeave={() => pane.current?.lift()} onPointerUp={() => pane.current?.lift()}>
      <Chime />
      <OnGlass units={units} />
      <Thunder />
      {children}
      <span aria-hidden className="cumulus-ledge"><Snow salt={1} deep={1.3} /></span>
    </div>
  );
}

/** What happens next and what to put on for it. They look hours ahead, so they're worked out by the quarter and not by the picture. */
function useAhead() {
  const id = useShown(({ here }) => here.town.id);
  const quarter = useShown((now) => Math.round(now.at * 4) / 4);
  return useMemo(() => [nextChange(show.here.town, quarter, show.now), wear(show.here.town, quarter)] as const, [quarter, id]);
}
/** The same on a phone, where the glass has no room for it. */
export function Clothes({ className }: { className?: string }) {
  const [next, clothes] = useAhead();
  return (
    <Shaded className={cn("cumulus-clothes", className)}>
      <section aria-label="What to wear" className="cumulus-piece edge bg-surface p-4">
        <p className="cumulus-wear"><Shirt aria-hidden /><span>{clothes}</span></p>
        <p className="mt-1 ps-7 text-small text-ink-2">{next}</p>
      </section>
    </Shaded>
  );
}

/** The card on the glass: how it is out there, and what to put on. */
function OnGlass({ units }: { units: Units }) {
  const name = useShown(({ here }) => here.town.name);
  const day = useShown((now) => dateName(now.at));
  const short = useShown((now) => shortDate(now.at));
  const time = useShown((now) => clock(now.at));
  const temp = useShown(({ here }) => degrees(here.air.temp, units));
  const feels = useShown(({ here }) => degrees(here.air.feels, units));
  const sky = useShown(({ here }) => skyName(here.air, here.light.sun.high < -0.5));
  const [next, clothes] = useAhead();
  return (
    <section data-glass aria-label={`The weather in ${name}`} className="cumulus-card cumulus-now">
      <Snow />
      <p className="when flex items-baseline justify-between gap-3 text-small text-ink-2"><span className="cumulus-long">{day}</span><span className="cumulus-short">{short}</span><Ticker className="tabular-nums">{time}</Ticker></p>
      <p className="cumulus-temp"><Ticker>{temp}</Ticker></p>
      <p className="sky text-heading font-semibold text-balance text-ink">{sky}</p>
      <p className="cumulus-feels text-body text-ink-2">Feels like <Ticker>{feels}</Ticker><span className="cumulus-next">. {next}</span></p>
      <p className="cumulus-wear"><Shirt aria-hidden /><span>{clothes}</span></p>
    </section>
  );
}
