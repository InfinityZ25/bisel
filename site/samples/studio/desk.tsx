import { Dial, Fader, Glide, Slider, Swap, Ticker, cn } from "@bisel/react";
import { Volume2 } from "lucide-react";
import { memo, useRef, type Dispatch } from "react";

import { decibels, desk, MASTER, panned, semitones, tracks, type Channel } from "./data.js";
import { heardOn } from "./engine.js";
import type { Change } from "./machine.js";
import { say } from "./note.js";
import { MuteSolo } from "./steps.js";
import { Wave } from "./wave.js";

const db = (level: number) => `${decibels(level)} dB`;
const pairs = [0, 2, 4, 6];

type DeskProps = { channels: Channel[]; master: number; selected: number; dispatch: Dispatch<Change>; onHit: (track: number) => void; className?: string };

/** A strip for each track, under the two columns of steps it's as wide as, with the chosen one's sound before them and the master after. */
export function Desk({ channels, master, selected, dispatch, onHit, className }: DeskProps) {
  return (
    <section aria-label="Desk" className={cn("sixteen-desk", className)}>
      <SoundPanel selected={selected} channel={channels[selected]} dispatch={dispatch} />
      <div className="sixteen-strips relative isolate">
        <Glide watch={selected} className="-z-1 rounded-item bg-surface-3 max-md:rounded-control" />
        {pairs.map((pair) => (
          <div key={pair} className="sixteen-pair">
            {[pair, pair + 1].map((index) => <Strip key={index} index={index} channel={channels[index]} heard={heardOn(channels, index)} selected={index === selected} dispatch={dispatch} onHit={onHit} />)}
          </div>
        ))}
      </div>
      <div className="sixteen-master max-md:hidden">
        <p className="flex h-6.5 items-center justify-between gap-2 text-small font-medium text-ink">Master<Ticker className="text-caption font-normal text-ink-2">{decibels(master)}</Ticker></p>
        <div className="flex min-h-0 justify-center gap-2.5">
          <span className="flex gap-[3px]"><Meter name="left" /><Meter name="right" /></span>
          <Fader aria-label="Master level" value={master} defaultValue={MASTER} format={db} onValueChange={(to) => dispatch({ type: "master", to })} className="h-full min-h-0" />
        </div>
      </div>
    </section>
  );
}

/** The master where there's no room for a fader: a line across. */
export function Output({ master, dispatch, className }: { master: number; dispatch: Dispatch<Change>; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Volume2 aria-hidden className="size-4 shrink-0 text-ink-3" />
      <Slider aria-label="Master level" value={master} format={db} onValueChange={(to) => {
        dispatch({ type: "master", to });
        say("Master", db(to));
      }} />
    </div>
  );
}

/** What's being heard, not what's been set. The clock writes --level once a frame. */
const Meter = ({ name, className }: { name: string | number; className?: string }) => <span aria-hidden data-meter={name} className={cn("sixteen-meter", className)} />;

type StripProps = { index: number; channel: Channel; heard: boolean; selected: boolean; dispatch: Dispatch<Change>; onHit: (track: number) => void };

const Strip = memo(function Strip({ index, channel, heard, selected, dispatch, onHit }: StripProps) {
  const { name, short } = tracks[index];
  const set = (to: Partial<Channel>) => dispatch({ type: "channel", track: index, to });
  return (
    <div role="group" aria-label={name} data-silent={!heard || undefined} data-selected={selected || undefined} className="sixteen-strip">
      <button type="button" aria-current={selected || undefined} onPointerDown={(event) => event.button === 0 && onHit(index)} onClick={(event) => event.detail === 0 && onHit(index)} className={cn("sixteen-strip-name press relative focus-ring-inset min-w-0 cursor-pointer truncate rounded-item text-small font-medium select-none max-md:text-micro", !heard ? "text-ink-3" : selected ? "text-ink" : "text-ink-2 hover:text-ink")}><span className="sr-only">Play </span><span className="xl:hidden">{short}</span><span className="max-xl:hidden">{name}</span><span className="sr-only"> and show its sound</span></button>
      <div className="sixteen-strip-fader">
        <Meter name={index} />
        <Fader aria-label={`${name} level`} value={channel.level} defaultValue={desk[index].level} format={db} onValueChange={(level) => {
          set({ level });
          say(name, db(level));
        }} className="h-full min-h-0" />
      </div>
      <div className="sixteen-strip-pan">
        <Dial size={36} aria-label={`${name} pan`} min={-50} max={50} origin={0} value={channel.pan} defaultValue={0} format={panned} onValueChange={(pan) => {
          set({ pan });
          say(`${name} pan`, panned(pan));
        }} />
        <Ticker className="text-micro text-ink-3">{panned(channel.pan)}</Ticker>
      </div>
      <Ticker className="sixteen-strip-level text-caption text-ink-2">{decibels(channel.level)}</Ticker>
      <MuteSolo index={index} channel={channel} dispatch={dispatch} className="sixteen-strip-keys md:hidden" />
    </div>
  );
});

const dials = [
  { id: "tune", label: "Tune", min: -12, max: 12, origin: 0, format: semitones },
  { id: "decay", label: "Decay", min: 0, max: 100, origin: undefined, format: String },
  { id: "tone", label: "Tone", min: 0, max: 100, origin: undefined, format: String },
] as const;

/** The chosen track's sound. Choose another and the dials turn to where that one has them. */
function SoundPanel({ selected, channel, dispatch }: { selected: number; channel: Channel; dispatch: Dispatch<Change> }) {
  const { id, name } = tracks[selected];
  const before = useRef(selected);
  const way = Math.sign(selected - before.current) as 1 | 0 | -1;
  const kept = useRef(way);
  if (way) {
    kept.current = way;
    before.current = selected;
  }
  return (
    <div role="group" aria-label={`${name}, sound`} className="sixteen-sound">
      <Swap id={id} direction={kept.current} className="sixteen-sound-name text-small font-medium text-ink">{name}</Swap>
      <Wave name={id} sound={channel} />
      <div className="sixteen-dials">
        {dials.map(({ id: which, label, ...dial }) => (
          <div key={which} className="grid justify-items-center gap-0.5">
            <Dial size={44} aria-label={`${name} ${which}`} {...dial} value={channel[which]} defaultValue={desk[selected][which]} onValueChange={(to) => {
              dispatch({ type: "channel", track: selected, to: { [which]: to } });
              say(`${name} ${which}`, dial.format(to));
            }} />
            <span aria-hidden className="text-micro text-ink-3">{label}</span>
            <Ticker className="-mt-1 text-micro font-medium text-ink-2">{dial.format(channel[which])}</Ticker>
          </div>
        ))}
      </div>
    </div>
  );
}
