import { Button, EmptyState, HoldButton, Kbd, Segmented, cn } from "bisel";
import { memo } from "react";

import type { Day, Entry } from "./day.js";
import { Lamp, Plate } from "./parts.js";
import { Recorder } from "./recorder.js";
import type { Run } from "./run.js";
import { stations as all, type Station } from "./stations.js";

export type Page = "room" | "rocket" | "keys" | "log";

/** The six people, and what's been written down. Side by side where there's room for both. */
export function Wall({ run, day, stations, page, onPage }: { run: Run; day: Day; stations: Station[]; page: Page; onPage: (page: Page) => void }) {
  const { poll } = day;
  const asking = Boolean(poll) && Object.keys(poll!.said).length < all.length;
  const noes = stations.some(({ id }) => poll?.said[id] === "no" && !day.overruled.includes(id));
  return (
    <Plate data-panel="wall" aria-label="The room">
      <header className="flex h-10 shrink-0 items-center gap-2 ps-1.5 pe-1.5 touch:h-13">
        <Segmented label="On the wall" size="sm" value={page === "log" ? "log" : "room"} onValueChange={(to) => onPage(to as Page)} className="apogee-turn" options={[{ value: "room", label: "The room" }, { value: "log", label: "The log" }]} />
        <h2 data-of="room" className="apogee-untold ps-2 text-small font-semibold text-ink">The room</h2>
        <h2 data-of="log" className="apogee-untold ps-2 text-small font-semibold text-ink">The log</h2>
        <span data-of="room" className="ms-auto flex items-center gap-1.5">
          {noes && !asking && day.phase === "count" && <HoldButton size="sm" tone="danger" duration={900} done="Overruled" onHold={() => run.order({ do: "overrule" })}>Overrule</HoldButton>}
          <Button data-ask="" aria-keyshortcuts="p" size="sm" variant={noes ? "ghost" : "secondary"} disabled={day.phase !== "count" || asking} onClick={() => run.order({ do: "poll" })}>Ask the room<Kbd aria-hidden className="max-xl:hidden touch:hidden">P</Kbd></Button>
        </span>
      </header>
      <div className="flex min-h-0 flex-1">
        <Room {...{ run, day, stations, asking }} />
        <div data-of="log" className="flex min-h-0 min-w-0 flex-1 flex-col px-3 pb-2">
          <Recorder run={run} className="apogee-strip h-18" />
          <Log entries={day.log} />
        </div>
      </div>
    </Plate>
  );
}

function Room({ run, day, stations, asking }: { run: Run; day: Day; stations: Station[]; asking: boolean }) {
  const said = day.poll?.said ?? {};
  const turn = asking ? all.findIndex(({ id }) => !said[id]) : -1;
  return (
    <ul data-of="room" className="apogee-room min-h-0 min-w-0 flex-1 overflow-y-auto pb-1.5">
      {stations.map(({ id, says, why, remedies }, index) => {
        const answer = said[id];
        const overruled = day.overruled.includes(id);
        const quiet = day.phase === "ready";
        const word = overruled ? "Overruled" : answer === "go" ? "Go" : answer === "no" ? "No go" : says === "go" ? "Ready" : says === "no" ? "No" : "Not yet";
        return (
          <li key={id} data-turn={index === turn || undefined} className="apogee-station">
            <Lamp tone={overruled ? "warn" : answer === "go" ? "good" : answer === "no" || (says === "no" && !quiet) ? "bad" : undefined} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2 text-small leading-[1.125rem]">
                <span className="font-medium text-ink">{all[index].name}</span>
                {!remedies && <span className={cn("text-caption font-medium", overruled ? "text-warn" : answer === "go" ? "text-good" : answer === "no" || (says === "no" && !quiet) ? "text-bad" : "text-ink-3")}>{quiet ? "" : word}</span>}
              </span>
              <span className={cn("block text-caption leading-4 text-ink-3", remedies ? "text-pretty" : "truncate")}>{quiet ? all[index].watches : why}</span>
            </span>
            {remedies && <span className="flex shrink-0 gap-1">{remedies.map((remedy) => <Button key={remedy.id} size="sm" onClick={() => run.order({ do: "mend", with: remedy.id })} aria-label={remedy.label}>{remedies.length > 1 ? remedy.label.at(-1) : remedy.label}</Button>)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const inks = { plain: "text-ink-2", good: "text-good", warn: "text-warn", bad: "text-bad" };

/** It writes itself, and the last line is at the bottom, where one looks. */
export const Log = memo(function Log({ entries }: { entries: Entry[] }) {
  if (!entries.length) return <EmptyState size="sm" title="Nothing yet." className="flex-1">It starts with the count, and it doesn’t leave things out.</EmptyState>;
  return (
    <div tabIndex={0} role="log" aria-live="off" aria-label="The log" className="apogee-log focus-ring-inset fade-y flex min-h-0 flex-1 flex-col-reverse overflow-y-auto rounded-item">
      <ol className="py-1">
        {entries.map(({ id, at, text, tone }) => (
          <li key={id} className="flex gap-2.5 text-caption leading-[1.125rem]">
            <span className="shrink-0 text-ink-3 tabular-nums">{at}</span>
            <span className={cn("min-w-0 text-pretty", inks[tone])}>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
});
