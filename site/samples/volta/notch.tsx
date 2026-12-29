/* The island at the top of the glass: the time while nothing's going on, and whatever is while it is. What the car has to say comes out of it as well, and is read out. */
import { Avatar, Button, IconButton, Island, IslandActivity, IslandPiece, Ticker } from "@bisel/react";
import { MessageSquare, Moon, Pause, Phone, PhoneOff, Play, SkipForward, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { calls, excuse, someone, useCalls } from "./calls.js";
import { useNight, useTime } from "./clock.js";
import { go } from "./place.js";
import { player, usePlayer } from "./music/player.js";
import { Cover } from "./music/covers.js";
import { clockOf, secondsOf, tracks } from "./music/score.js";
import { OUTSIDE, useReadings, useWords, world } from "./world.js";

/** As many bars as there are bands, going by the music and not by a loop. */
export function Bars() {
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const bars = [...root.current!.children] as HTMLElement[];
    return world.onFrame(() => {
      const levels = player.levels();
      const { low = 0, mid = 0, high = 0 } = levels ?? {};
      [low, mid, high, mid * 0.6 + low * 0.3].forEach((level, index) => (bars[index].style.scale = `1 ${(0.18 + level * 0.82).toFixed(2)}`));
      return Boolean(levels);
    });
  }, []);
  return <span ref={root} aria-hidden className="volta-bars"><i /><i /><i /><i /></span>;
}

export default function Notch() {
  const time = useTime();
  const night = useNight();
  const { text, id } = useWords();
  const [heard, setHeard] = useState(0);
  const { call } = useCalls();
  const { playing, track, at } = usePlayer();
  const { napping, session, charging, minutes, moving, clock, full } = useReadings();
  const arrives = useTime(minutes);
  useEffect(() => {
    if (!id || !text) return;
    // Long enough to be read twice.
    const timer = setTimeout(() => setHeard(id), 2200 + text.length * 55);
    return () => clearTimeout(timer);
  }, [id, text]);
  useEffect(() => {
    if (moving && clock >= 3 && !napping) calls.comes("mum");
  }, [moving, clock, napping]);
  const on = tracks[track];
  /** It has nothing to say but the time. */
  const idle = !(text && id > heard) && !call && !napping && !session && !playing;
  const who = call && someone(call.who);
  return (
    <Island contained label="Going on" data-idle={idle || undefined} className="volta-notch" rest={<span className="flex items-center gap-2.5 px-1 text-small tabular-nums"><span className="font-semibold">{time || "–"}</span><span className="text-ink-3">{night ? OUTSIDE.night : OUTSIDE.day}° out</span></span>}>
      {text && id > heard && !napping && <IslandActivity key={id} id={`words ${id}`} priority={6} label={text} compact={<span className="px-1 text-small font-medium">{text}</span>} />}
      {call && who && (
        <IslandActivity
          id="call"
          priority={8}
          urgent={call.stage !== "talking"}
          tone="good"
          label={call.stage === "ringing" ? `${who.name} is ringing` : call.stage === "calling" ? `Ringing ${who.name}` : `Talking to ${who.name}`}
          icon={<IslandPiece name="face"><Avatar size="sm" name={who.name} decorative /></IslandPiece>}
          compact={call.stage === "talking" ? <span className="flex min-w-0 items-center gap-2 text-small"><span className="truncate">{call.line}</span><Ticker className="text-good">{clockOf(call.seconds)}</Ticker></span> : <span className="text-small text-good">{who.name}</span>}
          width={360}
          expanded={(close) => (
            <div className="grid gap-4">
              <div className="flex items-center gap-3">
                <IslandPiece name="face"><Avatar size="lg" name={who.name} decorative /></IslandPiece>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-title font-semibold">{who.name}</p>
                  <p className="text-small text-ink-3">{call.stage === "talking" ? <Ticker>{clockOf(call.seconds)}</Ticker> : call.stage === "calling" ? "Ringing…" : who.about}</p>
                </div>
                <IconButton size="lg" variant="danger" label={call.stage === "ringing" ? "Not now" : "Hang up"} onClick={() => (call.stage === "ringing" ? calls.decline("Driving. I’ll ring you.") : calls.hangUp())}><PhoneOff aria-hidden /></IconButton>
                {call.stage === "ringing" && <IconButton size="lg" variant="primary" label="Answer" onClick={() => { calls.answer(); close(); }}><Phone aria-hidden /></IconButton>}
              </div>
              {call.stage === "talking" && <p aria-live="polite" className="text-body text-balance">{call.line}</p>}
              {call.stage === "ringing" && <Button size="lg" icon={<MessageSquare aria-hidden />} onClick={() => calls.decline(excuse(arrives))}>Say I’m there at {arrives}</Button>}
            </div>
          )}
        />
      )}
      {napping && <IslandActivity id="nap" priority={5} label="Asleep until something comes up" icon={<Moon aria-hidden />} compact={<span className="px-1 text-small">Asleep. Touch the glass to wake up</span>} expanded={(close) => <div className="flex items-center gap-4"><p className="flex-1 text-small text-ink-2">The road goes by quicker with your eyes shut. It wakes you before the next turn.</p><Button size="lg" onClick={() => { world.wakeUp(); close(); }}>Wake up</Button></div>} width={380} />}
      {session && <IslandActivity id="charge" priority={3} tone="accent" label={charging ? "Charging" : "Charged"} icon={<Zap aria-hidden fill="currentColor" />} compact={<span className="text-small tabular-nums"><Ticker>{full}</Ticker> % · {charging ? <><Ticker>{session.power}</Ticker> kW</> : "ready"}</span>} />}
      {playing && (
        <IslandActivity
          id="music"
          priority={1}
          label={`Playing ${on.name}`}
          icon={<IslandPiece name="cover" className="size-6 overflow-hidden rounded-mark"><Cover id={on.id} /></IslandPiece>}
          compact={<Bars />}
          width={360}
          expanded={(close) => (
            <div className="flex items-center gap-3">
              <button type="button" aria-label="To the records" onClick={() => { go("music"); close(); }} className="focus-ring rounded-item"><IslandPiece name="cover" className="block size-14 overflow-hidden rounded-item"><Cover id={on.id} /></IslandPiece></button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-title font-semibold">{on.name}</p>
                <p className="truncate text-small text-ink-3">{on.by} · <span className="tabular-nums">{clockOf(at)} of {clockOf(secondsOf(on))}</span></p>
              </div>
              <IconButton size="lg" label="Pause" onClick={() => player.play(!playing)}>{playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}</IconButton>
              <IconButton size="lg" label="Next record" onClick={() => player.skip(1)}><SkipForward aria-hidden fill="currentColor" /></IconButton>
            </div>
          )}
        />
      )}
    </Island>
  );
}
