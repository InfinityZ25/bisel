import { Button } from "@bisel/react";
import { useMemo } from "react";

import { bestHours, errands, type Stretch } from "../model/ahead.js";
import { townOf } from "../model/island.js";
import { dayName, roughly } from "../model/say.js";
import { hold, useShown } from "../show/clock.js";
import { remember, useMemory } from "../show/memory.js";
import { Piece } from "./room.js";
import { lookUp } from "./scroll.js";

/** The best hours on the rail for what they've chosen to do, or null. */
export function useGoodHours(): { chosen: (typeof errands)[number] | null; best: Stretch | null } {
  const { errand } = useMemory();
  const id = useShown(({ here }) => here.town.id);
  const from = useShown((now) => Math.ceil(now.from * 4) / 4);
  return useMemo(() => {
    const chosen = errands.find((each) => each.id === errand) ?? null;
    return { chosen, best: chosen && bestHours(townOf(id)!, chosen, from) };
  }, [errand, id, from]);
}
const verdict = (much: number) => (much > 0.85 ? "It won’t get better than that." : much > 0.6 ? "Good enough for anyone." : much > 0.38 ? "It’ll do." : "If you must.");

/** When to do it. The hours are marked under the rail. */
export function GoodFor({ className }: { className?: string }) {
  const { chosen, best } = useGoodHours();
  const now = useShown((shown) => Math.floor(shown.now));
  return (
    <Piece title="A good time for" className={className} inside="flex flex-col">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="What for">
        {errands.map(({ id, name }) => <Button key={id} size="sm" aria-pressed={chosen?.id === id} onClick={() => remember({ errand: chosen?.id === id ? null : id })}>{name}</Button>)}
      </div>
      <div className="mt-auto pt-3" aria-live="polite">
        {!chosen && <p className="text-small text-pretty text-ink-3">Choose one, and its best hours are marked under the rail.</p>}
        {chosen && !best && <p className="text-body text-pretty text-ink">{chosen.none}</p>}
        {best && (
          <>
            <p className="text-title font-semibold text-balance text-ink">{dayName(best.from, now)}, {roughly(best.from)} to {roughly(best.to)}</p>
            <p className="mt-0.5 flex items-center justify-between gap-2 text-small text-ink-2">{verdict(best.much)}<Button size="sm" variant="ghost" className="-me-2 -my-1 shrink-0" onClick={() => { hold((best.from + best.to) / 2); lookUp(); }}>See it</Button></p>
          </>
        )}
      </div>
    </Piece>
  );
}

