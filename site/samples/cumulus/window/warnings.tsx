import { Button, IconButton, Popover, sound, toast } from "@bisel/react";
import { CloudFog, CloudLightning, CloudRainWind, Flame, Snowflake, ThermometerSnowflake, Wind, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { AHEAD, warningsFor, warningTime, type Warning, type WarningKind } from "../model/ahead.js";
import { townOf } from "../model/island.js";
import type { Units } from "../model/say.js";
import { hold, show, useShown } from "../show/clock.js";
import { recall, remember, useMemory } from "../show/memory.js";

const icons: Record<WarningKind, typeof Wind> = { gale: Wind, thunder: CloudLightning, snow: Snowflake, ice: ThermometerSnowflake, rain: CloudRainWind, fog: CloudFog, heat: Flame };

/** What's worth a warning in the two days that are on the rail, and which of them nobody has read. */
export function useWarnings(units: Units): { all: Warning[]; unread: Warning[] } {
  const id = useShown(({ here }) => here.town.id);
  // By the hour: a warning isn't worked out again for every minute.
  const from = useShown((now) => Math.floor(now.from));
  const { read } = useMemory();
  const all = useMemo(() => warningsFor(townOf(id)!, from, units), [id, from, units.temp, units.wind]);
  return useMemo(() => ({ all, unread: all.filter((each) => !read.includes(each.id)) }), [all, read]);
}
/** The next one slides in under the same finger, and for this long it doesn't take that for a second press. A key is pressed on purpose, unless it's held. */
const SLIDES = 600;
const dismiss = (warning: Warning) => {
  const before = recall().read;
  remember({ read: [...before, warning.id] });
  toast(`${warning.name}: noted`, { action: { label: "Undo", onSelect: () => remember({ read: before }) } });
};
export function closeShutters(shut: boolean) {
  remember({ shutters: shut });
  sound(shut ? "thud" : "open", { kit: "wood", volume: 0.8 });
}

function Line({ warning, now }: { warning: Warning; now: number }) {
  const Icon = icons[warning.kind];
  return (
    <div className="flex gap-3">
      <span className="cumulus-badge" data-level={warning.level}><Icon aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-ink">{warning.name}</p>
        <p className="text-small text-ink-2">{warningTime(warning, now)}. {warning.about}.</p>
      </div>
    </div>
  );
}

/** The next one nobody has read, stuck on the glass, and how many more there are behind it. */
export function Warnings({ units }: { units: Units }) {
  const { all, unread } = useWarnings(units);
  const now = useShown((shown) => Math.floor(shown.now * 12) / 12);
  const { shutters } = useMemory();
  const [first] = unread;
  const [root, came, noted] = [useRef<HTMLElement>(null), useRef(-SLIDES), useRef(false)];
  useEffect(() => {
    if (!noted.current) return;
    [came.current, noted.current] = [performance.now(), false];
    // The button they pressed has gone. The next one's is where the last one's was, and after that there's the rail.
    const next = root.current?.querySelector<HTMLElement>("[data-noted]") ?? [...document.querySelectorAll<HTMLElement>(".cumulus-strip input")].find((rail) => rail.checkVisibility());
    next?.focus({ preventScroll: true });
  }, [first?.id]);
  if (!first) return null;
  const look = (warning: Warning) => hold(Math.min(show.from + AHEAD, Math.max(show.from, warning.from + Math.min(1, (warning.to - warning.from) / 2))));
  const rest = all.filter((each) => each !== first);
  return (
    <section key={first.id} ref={root} data-glass role="status" aria-label="Warning" className="cumulus-warning" data-level={first.level}>
      <Line warning={first} now={now} />
      <p className="mt-1.5 text-small text-pretty text-ink-2 cumulus-advice">{first.advice}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {first.kind === "gale" ? <Button size="sm" onClick={() => closeShutters(!shutters)}>{shutters ? "Open the shutters" : "Close the shutters"}</Button> : <Button size="sm" onClick={() => look(first)}>See it</Button>}
        {rest.length > 0 && (
          <Popover label="All warnings" align="end" className="w-80" trigger={<Button size="sm" variant="ghost">{rest.length} more</Button>}>
            {({ close }) => (
              <ul className="grid gap-1">
                {all.map((warning) => <li key={warning.id}><button type="button" className="focus-ring w-full cursor-pointer rounded-item p-2 text-start hover:bg-surface-2" onClick={() => { look(warning); close(); }}><Line warning={warning} now={now} /></button></li>)}
              </ul>
            )}
          </Popover>
        )}
      </div>
      <IconButton label="Noted" size="sm" className="absolute end-1.5 top-1.5" data-noted="" onKeyDown={(event) => event.repeat && event.preventDefault()} onClick={(event) => {
        if (event.detail && performance.now() - came.current < SLIDES) return;
        noted.current = true;
        dismiss(first);
      }}><X aria-hidden /></IconButton>
    </section>
  );
}
