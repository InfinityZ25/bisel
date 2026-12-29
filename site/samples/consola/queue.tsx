import { Button, Card, EmptyState, IconButton, Meter, SortableList, Ticker, Well, sound } from "@bisel/react";
import { ArrowDownToLine, AudioLines, Box, Cpu, Pause, Play, Wallpaper, X } from "lucide-react";

import { Picture, inkOf } from "./cart.js";
import { useConsole } from "./console.js";
import { gameOf } from "./games.js";
import { tell, useSave } from "./memory.js";
import { Room } from "./places.js";
import { secondsLeft, speedOf, type Job } from "./save.js";
import { wareOf } from "./things.js";

const signs = { room: Wallpaper, kit: AudioLines, shell: Box };
const time = (seconds: number) => (seconds >= 90 ? `${Math.round(seconds / 60)} min` : `${Math.ceil(seconds)} s`);

const wrap = gameOf("wrap")!;

/** What's on its way down, in the order they want it. The first one gets the whole line. */
export function Queue() {
  const { visit, open } = useConsole();
  const save = useSave();
  const { jobs, paused } = save;
  return (
    <Room
      title="Queue"
      about={jobs.length ? <>{paused ? "Waiting for you to say so." : <><span className="tabular-nums">{speedOf(save)}</span> MB a second, <Ticker className="tabular-nums">{time(secondsLeft(save))}</Ticker> for all of it.</>}</> : "Nothing on its way."}
      actions={jobs.length > 0 && <Button data-first icon={paused ? <Play aria-hidden /> : <Pause aria-hidden />} onClick={() => tell({ type: "pause", paused: !paused })}>{paused ? "Go on" : "Pause"}</Button>}
      className="con-queue"
    >
      {jobs.length ? (
        <Well>
          <SortableList
            label="Downloads"
            items={jobs}
            itemName={({ name }) => name}
            onReorder={(next: Job[]) => { tell({ type: "order", jobs: next }); sound("drop", { volume: 0.5 }); }}
            renderItem={(job, place) => {
              const Sign = signs[wareOf(job.id)?.kind as keyof typeof signs] ?? Cpu;
              return (
                <div className="con-job">
                  <Sign aria-hidden className="size-6 shrink-0 text-ink-2" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap justify-between gap-x-3 text-body"><b className="truncate font-semibold">{job.name}</b><span className="shrink-0 text-small text-ink-3 tabular-nums">{place === 0 && !paused ? time((job.size - job.done) / speedOf(save)) : place === 0 ? "Paused" : `after ${time(secondsLeft(save, place))}`}</span></p>
                    <Meter label={job.name} value={job.done} max={job.size} format={(value) => `${Math.round(value)} of ${job.size} MB`} className="mt-2" />
                    <p className="mt-1.5 text-caption text-ink-3 tabular-nums">{Math.round(job.done)} of {job.size} MB</p>
                  </div>
                  <IconButton label={`Call off ${job.name}`} onClick={() => { tell({ type: "cancel", job: job.id }); sound("off", { volume: 0.5 }); }}><X aria-hidden /></IconButton>
                </div>
              );
            }}
          />
        </Well>
      ) : <EmptyState icon={<ArrowDownToLine aria-hidden />} title="The line’s quiet" action={<Button data-first onClick={() => visit("shop")}>See what’s in the shop</Button>}>Whatever you buy comes down here first. You can put it in order.</EmptyState>}
      <Card flush className="con-meanwhile">
        <span aria-hidden className="con-meanwhile-look con-inked" style={inkOf(wrap)}><Picture game={wrap} /></span>
        <div className="con-meanwhile-text">
          <div className="min-w-0"><h2 className="text-body font-semibold">{jobs.length ? "Meanwhile" : "Nothing to wait for?"}</h2><p className="text-small text-pretty text-ink-3">A sheet of bubbles. Nobody has ever finished a wait and wished they’d popped fewer.</p></div>
          <Button onClick={() => open(wrap)}>Pop some</Button>
        </div>
      </Card>
    </Room>
  );
}
