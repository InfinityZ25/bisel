import { AvatarGroup, IconButton, Kbd, Menu, MenuItem, MenuLabel, MenuSeparator, Popover, Slider, sound, touch, useFeel, type MenuProps } from "@bisel/react";
import { Captions, CaptionsOff, Gauge, Keyboard, Lightbulb, LightbulbOff, Maximize, Minimize, Moon, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { useRef } from "react";

import { useShowing, useTick } from "./booth.js";
import { friends, things } from "./company.js";
import { clock, filmOf } from "./films.js";
import { change, useHouse } from "./house.js";
import { keyList, type Command } from "./keys.js";
import { sizes, speeds } from "./model.js";
import type { ReelId, Thrown } from "./reels.js";
import { Scrubber } from "./scrubber.js";
import { sleeps, type Sleep } from "./sleep.js";
import { Thing } from "./thrown.js";

type BarProps = {
  film: ReelId;
  run: (command: Command) => void;
  lights: boolean;
  full: boolean;
  sleep: Sleep | null;
  onSleep: (sleep: Sleep | null) => void;
  onThrow: (what: Thrown) => void;
  /** Somebody's in the middle of something: it stays where it is. */
  onHold: (holding: boolean) => void;
};

/** A menu that keeps the bar there while it's open. */
const Choice = ({ onHold, ...props }: MenuProps & { onHold: (holding: boolean) => void }) => <Menu {...props} onOpenChange={onHold} />;

/** What a hand does to a film. It stands in the dark under the picture, and goes when nobody needs it. */
export function Bar({ film, run, lights, full, sleep, onSleep, onThrow, onHold }: BarProps) {
  const { playing, over, speed } = useShowing();
  const house = useHouse();
  const time = useRef<HTMLSpanElement>(null);
  const { long } = filmOf(film);
  useTick((at) => {
    const now = clock(at);
    if (time.current && time.current.textContent !== now) time.current.textContent = now;
  });
  return (
    <div className="noct-bar floating-surface">
      <Scrubber film={film} onHold={onHold} />
      <div className="noct-bar-row">
        <div className="noct-bar-main">
          <IconButton label="Ten seconds back" size="lg" onClick={() => run("backMore")}><RotateCcw aria-hidden /></IconButton>
          <IconButton label={over ? "Watch it again" : playing ? "Pause" : "Play"} variant="primary" size="lg" className="noct-play" onClick={() => run("play")}>
            <span className="bisel-swap"><Pause aria-hidden fill="currentColor" strokeWidth={1.75} data-hidden={!playing || undefined} /><Play aria-hidden fill="currentColor" data-hidden={playing || undefined} /></span>
          </IconButton>
          <IconButton label="Ten seconds on" size="lg" onClick={() => run("onMore")}><RotateCw aria-hidden /></IconButton>
        </div>
        <Loudness onHold={onHold} />
        <p className="noct-time text-small tabular-nums"><span ref={time} className="font-medium text-ink">0:00</span><span className="text-ink-3"> of {clock(long)}</span></p>
        <div className="noct-bar-rest">
          <div className="noct-bar-others"><Others onThrow={onThrow} onHold={onHold} /></div>
          <Choice onHold={onHold} label="Subtitles" align="end" trigger={<IconButton label="Subtitles" aria-pressed={house.subtitles}>{house.subtitles ? <Captions aria-hidden /> : <CaptionsOff aria-hidden />}</IconButton>}>
            <MenuItem checked={house.subtitles} shortcut="C" onSelect={() => run("subtitles")}>Subtitles</MenuItem>
            <MenuSeparator />
            {sizes.map((size) => <MenuItem key={size} checked={house.size === size} onSelect={() => change((now) => ({ ...now, size, subtitles: true }))}>{{ small: "Small", medium: "As they come", large: "Large enough for Nan" }[size]}</MenuItem>)}
          </Choice>
          <Choice onHold={onHold} label="Speed" align="end" trigger={<IconButton label={`Speed, ${speed}×`}>{speed === 1 ? <Gauge aria-hidden /> : <span className="text-small font-semibold tabular-nums">{speed}×</span>}</IconButton>}>
            {speeds.map((each) => <MenuItem key={each} checked={speed === each} onSelect={() => { change((now) => ({ ...now, speed: each })); }}>{each === 1 ? "As it was made" : `${each}×`}</MenuItem>)}
          </Choice>
          <Choice onHold={onHold} label="Sleep timer" align="end" trigger={<IconButton label={sleep ? `Sleep timer, ${sleeps[sleep].toLowerCase()}` : "Sleep timer"} aria-pressed={sleep !== null} className="noct-sleep"><Moon aria-hidden fill={sleep ? "currentColor" : "none"} /></IconButton>}>
            <MenuLabel>Dim the room and stop</MenuLabel>
            {(Object.keys(sleeps) as Sleep[]).map((each) => <MenuItem key={each} checked={sleep === each} onSelect={() => onSleep(sleep === each ? null : each)}>{sleeps[each]}</MenuItem>)}
            {sleep && <><MenuSeparator /><MenuItem onSelect={() => onSleep(null)}>I’m not tired</MenuItem></>}
          </Choice>
          <IconButton label={lights ? "House lights down" : "House lights up"} className="noct-bar-lights" onClick={() => { sound(lights ? "off" : "on"); touch("press"); run("lights"); }}>{lights ? <Lightbulb aria-hidden fill="currentColor" /> : <LightbulbOff aria-hidden />}</IconButton>
          <IconButton label="Into the corner" onClick={() => run("corner")}><PictureInPicture2 aria-hidden /></IconButton>
          <span className="touch:hidden"><Popover label="Keys" align="end" trigger={<IconButton label="Keys"><Keyboard aria-hidden /></IconButton>} className="w-72">
            <dl className="grid gap-2">{keyList.map(([names, what]) => <div key={what} className="flex items-center justify-between gap-3 text-small"><dt className="text-ink-2">{what}</dt><dd className="flex gap-1">{names.map((name) => <Kbd key={name}>{name}</Kbd>)}</dd></div>)}</dl>
          </Popover></span>
          <IconButton label={full ? "Back to the room" : "The whole screen"} onClick={() => run("full")}>{full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}</IconButton>
        </div>
      </div>
    </div>
  );
}

/** The speaker, and how loud. Until somebody has asked for sound in here at all, pressing it is how they ask. */
function Loudness({ onHold }: { onHold: (holding: boolean) => void }) {
  const { volume, muted } = useHouse();
  const [{ sound: allowed }, setFeel] = useFeel();
  const quiet = muted || !allowed || volume === 0;
  const loud = quiet ? 0 : volume;
  const to = (next: number) => {
    if (!allowed) setFeel({ sound: 0.6 });
    change((house) => ({ ...house, volume: next, muted: next === 0 }));
  };
  return (
    <div className="noct-loud" onPointerDown={() => onHold(true)} onPointerUp={() => onHold(false)} onPointerCancel={() => onHold(false)}>
      <IconButton label={quiet ? "Sound on" : "Mute"} onClick={() => (quiet ? to(volume || 0.6) : change((house) => ({ ...house, muted: true })))}>{loud === 0 ? <VolumeX aria-hidden /> : loud < 0.3 ? <Volume aria-hidden /> : loud < 0.7 ? <Volume1 aria-hidden /> : <Volume2 aria-hidden />}</IconButton>
      <Slider aria-label="Volume" min={0} max={100} step={1} value={Math.round(loud * 100)} onValueChange={(next) => to(next / 100)} format={(value) => `${value}%`} className="noct-loud-rail" />
    </div>
  );
}

/** Who else is here, and what you could throw. */
export function Others({ onThrow, onHold }: { onThrow: (what: Thrown) => void; onHold: (holding: boolean) => void }) {
  const { together } = useHouse();
  const people = friends.map(({ name }) => ({ name }));
  return (
    <Popover label="Watching together" align="end" onOpenChange={onHold} className="w-72" trigger={<button type="button" className="noct-others focus-ring press" aria-label={together ? `Watching with ${friends.map(({ name }) => name).join(", ").replace(/, (\w+)$/, " and $1")}` : "Watching on your own"}><AvatarGroup people={together ? people : people.slice(0, 1)} /></button>}>
      <p className="text-body font-medium text-ink">{together ? "Juno, Pim and Bea are in" : "Just you, then"}</p>
      <p className="mt-0.5 text-small text-ink-3">{together ? "They’ve seen it before and won’t say so." : "They’re outside. It’s raining a bit."}</p>
      {together && <div role="group" aria-label="Throw something" className="mt-3 grid grid-cols-6 gap-1">{things.map(({ id, label }) => <button key={id} type="button" aria-label={label} title={label} onClick={() => { sound("whoosh", { volume: 0.4 }); touch("tap"); onThrow(id); }} className="noct-throw focus-ring press"><Thing what={id} /></button>)}</div>}
      <button type="button" onClick={() => change((house) => ({ ...house, together: !together }))} className="focus-ring press mt-3 raised h-control-md w-full cursor-pointer rounded-control text-body font-medium text-ink hover:bg-control-hover">{together ? "Watch on your own" : "Let them in"}</button>
    </Popover>
  );
}
