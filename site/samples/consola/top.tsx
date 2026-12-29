import { Button, IconButton, Island, IslandActivity, IslandPiece, Ticker } from "@bisel/react";
import { ArrowDownToLine, CheckCircle2, SlidersHorizontal, Sparkles } from "lucide-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";

import { useConsole } from "./console.js";
import { Face } from "./face.js";
import { PadSign } from "./front.js";
import { heard, tell, useNotices, useSave, win, type Notice } from "./memory.js";
import { leaveParty, useParty } from "./party.js";
import { friends, playerOf, saidAt, type PlayerId } from "./people.js";
import { secondsLeft } from "./save.js";
import { trophies, type Trophy } from "./things.js";
import { after, clockOf, everyMinute } from "./time.js";

/** It shares its file with the whole panel of settings and their sliders, and nobody turns the sound on in the first tenth of a second. */
const SoundToggle = lazy(() => import("../../../src/components/sound-toggle.js").then(({ SoundToggle }) => ({ default: SoundToggle })));
/** Its dozen engravings aren't needed until something's been won. */
const Medal = lazy(() => import("./medal.js").then(({ Medal }) => ({ default: Medal })));
const won = (trophy: Trophy, size: number) => <Suspense fallback={<i style={{ display: "block", width: size, height: size }} />}><Medal trophy={trophy} size={size} /></Suspense>;

/** Along the top: who's there, what's going on, and what time it is. */
export function Top({ who, gaze }: { who: PlayerId; gaze: number }) {
  const { switchPlayer, openSettings } = useConsole();
  const save = useSave();
  const someone = playerOf(who);
  const { notches } = save.players[who];
  const said = useNotices().length > 0;
  return (
    <header data-keep data-said={said || undefined} className="con-bar">
      <button type="button" onClick={switchPlayer} aria-label={`${someone.name}. Somebody else’s turn?`} className="con-me">
        <Face look={someone.face} size={40} gaze={gaze} />
        <span className="min-w-0"><b>{someone.name}</b><span className="con-notches"><i aria-hidden /><Ticker>{notches.toLocaleString("en-GB")}</Ticker><span className="sr-only"> notches</span></span></span>
      </button>
      <span className="con-bar-end">
        <Suspense><SoundToggle variant="ghost" size="lg" onClick={() => win("loud")} /></Suspense>
        <IconButton label="Quick settings" variant="ghost" size="lg" onClick={openSettings}><SlidersHorizontal aria-hidden /></IconButton>
      </span>
    </header>
  );
}

const Ring = ({ share, size }: { share: number; size: number }) => (
  <svg aria-hidden viewBox="0 0 20 20" width={size} height={size} fill="none" strokeWidth="2.6" className="-rotate-90"><circle cx="10" cy="10" r="8.4" className="stroke-line-strong" /><circle cx="10" cy="10" r="8.4" pathLength="1" strokeDasharray={`${share} 1`} strokeLinecap="round" className="stroke-accent-ink" /></svg>
);

/** On a phone it's under the list of who there is. */
const showParty = () => setTimeout(() => document.querySelector(".con-party")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120);

/** What's going on, in the one place where that's said. At rest it's the clock. On a phone there's only room for one thing at a time, and the others wait. */
export function News({ narrow }: { narrow: boolean }) {
  const { visit } = useConsole();
  const save = useSave();
  const notices = useNotices();
  const party = useParty();
  const [time, setTime] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => everyMinute((now) => setTime(clockOf(now))), []);
  const [latest, ...others] = notices;
  const hurry = others.length > 0;
  // Said, and then it's gone. While others are waiting nobody goes on about it.
  useEffect(() => (latest ? after(hurry ? 2.4 : latest.kind === "trophy" ? 5.5 : 4.2, () => heard(latest.id)) : undefined), [latest, hurry]);
  const job = save.jobs[0];
  const left = Math.ceil(secondsLeft(save));
  return (
    <Island label="What’s going on" contained rest={time ? <time className="px-1.5 text-body font-semibold tabular-nums">{time}</time> : undefined} open={open} onOpenChange={setOpen} data-aside={(narrow && latest && !open) || undefined} className="con-island">
      {latest && <Said key={latest.id} notice={latest} />}
      {job && !(narrow && (latest || party.among.length > 0)) && (
        <IslandActivity
          id="queue"
          label={`Downloading ${job.name}`}
          priority={1}
          icon={<Ring share={job.done / job.size} size={20} />}
          compact={<span className="tabular-nums">{save.paused ? "Paused" : <Ticker>{`${left} s`}</Ticker>}</span>}
          expanded={(close) => (
            <div className="flex items-center gap-4">
              <Ring share={job.done / job.size} size={52} />
              <div className="min-w-0 flex-1"><p className="truncate text-body font-semibold">{job.name}</p><p className="text-small text-ink-3">{save.paused ? "Paused" : `${Math.round(job.done)} of ${job.size} MB`}{save.jobs.length > 1 && `, and ${save.jobs.length - 1} after it`}</p></div>
              <Button size="sm" onClick={() => tell({ type: "pause", paused: !save.paused })}>{save.paused ? "Go on" : "Pause"}</Button>
              <Button size="sm" onClick={() => { close(); visit("downloads"); }}>Queue</Button>
            </div>
          )}
        />
      )}
      {party.among.length > 0 && !(narrow && latest) && (
        <IslandActivity
          id="party"
          label={`Party with ${party.among.length}`}
          priority={2}
          icon={<span className="flex -space-x-2">{party.among.slice(0, 3).map((id) => <Face key={id} look={friends.find((each) => each.id === id)!.face} size={24} />)}</span>}
          drop={<Face look={friends.find((each) => each.id === party.among[0])!.face} size={24} />}
          compact={<Talking among={party.among} since={party.since} />}
          expanded={(close) => (
            <div className="flex items-center gap-3">
              <span className="flex flex-1 -space-x-2">{party.among.map((id) => <Face key={id} look={friends.find((each) => each.id === id)!.face} size={44} />)}</span>
              <Button size="sm" onClick={() => { close(); visit("friends"); showParty(); }}>Show me</Button>
              <Button size="sm" variant="danger" onClick={() => { close(); leaveParty(); }}>Leave</Button>
            </div>
          )}
        />
      )}
    </Island>
  );
}

function Said({ notice }: { notice: Notice }) {
  const { visit } = useConsole();
  const trophy = trophies.find(({ id }) => id === notice.trophy);
  const friend = friends.find(({ id }) => id === notice.friend);
  const icon = trophy ? won(trophy, 26) : friend ? <Face look={friend.face} size={26} /> : notice.kind === "download" ? <CheckCircle2 aria-hidden className="size-5" /> : notice.kind === "pad" ? <PadSign className="size-5" /> : <Sparkles aria-hidden className="size-5" />;
  const large = trophy ? won(trophy, 64) : friend ? <Face look={friend.face} size={56} /> : notice.kind === "pad" ? <PadSign className="size-8" /> : <ArrowDownToLine aria-hidden className="size-8" />;
  return (
    <IslandActivity
      id={`said-${notice.id}`}
      label={`${notice.title}. ${notice.text}`}
      priority={5}
      tone="accent"
      width={380}
      icon={<IslandPiece name="picture">{icon}</IslandPiece>}
      compact={<span className="con-said block truncate font-medium">{notice.title}</span>}
      expanded={(close) => (
        <div className="flex items-center gap-4">
          <IslandPiece name="picture">{large}</IslandPiece>
          <div className="min-w-0 flex-1"><p className="text-body font-semibold text-pretty">{notice.title}</p><p className="text-small text-pretty text-ink-3">{notice.text}</p></div>
          {notice.kind !== "plain" && notice.kind !== "pad" && <Button size="sm" onClick={() => { close(); heard(notice.id); visit(trophy ? "trophies" : friend ? "friends" : "downloads"); }}>Show me</Button>}
        </div>
      )}
    />
  );
}

/** Whoever is talking, by name. It changes when somebody else does, and not sixty times a second. */
function Talking({ among, since }: { among: readonly string[]; since: number }) {
  const [name, setName] = useState("");
  const timer = useRef(0);
  useEffect(() => {
    const look = () => {
      const said = saidAt((performance.now() - since) / 1000, among);
      setName(said ? friends.find(({ id }) => id === said.who)!.name.split(" ")[0] : "");
    };
    look();
    timer.current = window.setInterval(look, 1000);
    return () => clearInterval(timer.current);
  }, [among, since]);
  return <span className="block min-w-12 truncate text-small">{name || `${among.length + 1} of you`}</span>;
}
