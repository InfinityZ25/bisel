import { Aura, Button, IconButton, SoundToggle, cn, getFeel, keyboardInitiated, setFeel, sound, still } from "@bisel/react";
import { ArrowLeft, Moon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Bar, Others } from "./bar.js";
import { useProjector, useShowing, useTick } from "./booth.js";
import { Dark } from "./dark.js";
import { clock, filmOf, type FilmId } from "./films.js";
import { Glass } from "./glass.js";
import { Hall } from "./hall.view.js";
import { settleFrom, standing } from "./hand.js";
import { change, getHouse, useHouse } from "./house.js";
import { useKeys, type Command } from "./keys.js";
import { resumeAt, watcher } from "./model.js";
import { Over } from "./over.js";
import { chapterAt, cueAt, reels, type ReelId } from "./reels.js";
import { Screen } from "./screen.js";
import { useSleep } from "./sleep.js";
import { Stalls, type StallsHandle } from "./stalls.view.js";
import { WallSwitch } from "./switch.js";
import { useLightOf } from "./wearing.js";

/** Nobody has touched anything for this long, and what isn't the film goes away. In milliseconds. */
const QUIET = 2800;

/** The room, with the lights down: the picture on the wall, its light on everything, and who came with you. */
export default function Room({ film, at, state, holds, later, onLeave, onCorner, onNext }: { film: FilmId & ReelId; at: number | null; state: "here" | "leaving"; /** On the way out, whether the picture goes home from here, or is somewhere else by now. */ holds: boolean; /** What's to come after it, when it's an evening of them. */ later: FilmId[]; onLeave: () => void; onCorner: () => void; onNext: (film: FilmId) => void }) {
  const projector = useProjector();
  const showing = useShowing();
  const house = useHouse();
  const root = useRef<HTMLElement>(null);
  const stalls = useRef<StallsHandle>(null);
  const [lights, setLights] = useState(false);
  const [full, setFull] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [said, setSaid] = useState<{ id: number; what: ReactNode } | null>(null);
  const { title } = filmOf(film);
  const { playing } = showing;
  // The next one of an evening comes in while the last is still on the projector.
  const over = showing.over && showing.film === film;
  const { set, asleep } = useSleep();
  const { sleep } = projector;

  // It begins where it was sent, or where it was left.
  const here = state === "here";
  useEffect(() => {
    if (!here) return;
    root.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    let gone = false;
    const threaded = projector.load(film);
    // Said straight away: whoever is quick with the keys has moved it on by the time it's threaded.
    if (at !== null) projector.seek(at);
    else if (projector.showing.mode !== "film") projector.seek(resumeAt(watcher(getHouse()), film));
    void threaded.then(() => {
      if (gone) return;
      projector.setSpeed(getHouse().speed);
      projector.play("film");
    });
    return () => void (gone = true);
  }, [projector, film, at, here]);
  useEffect(() => {
    if (here) projector.setSpeed(house.speed);
  }, [projector, house.speed, here]);
  // When it's over the lights come up, as they do.
  useEffect(() => {
    if (!over) return;
    setLights(true);
    stalls.current?.about("end");
  }, [over]);

  /* Nobody's doing anything. */
  const holding = useRef(false);
  const timer = useRef(0);
  const stir = () => {
    setQuiet(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => !holding.current && projector.showing.playing && setQuiet(true), QUIET);
  };
  const hold = (on: boolean) => {
    holding.current = on;
    stir();
  };
  useEffect(() => {
    stir();
    return () => clearTimeout(timer.current);
  }, [playing]);
  const shown = !quiet || !playing;

  const say = (what: ReactNode) => setSaid({ id: Date.now(), what });
  useEffect(() => {
    if (!said) return;
    const gone = setTimeout(() => setSaid(null), 800);
    return () => clearTimeout(gone);
  }, [said]);
  const louder = (by: number) => {
    const { volume, muted } = getHouse();
    if (!getFeel().sound) setFeel({ sound: 0.6 });
    const next = Math.min(1, Math.max(0, (muted ? 0 : volume) + by));
    change((now) => ({ ...now, volume: next, muted: next === 0 }));
    say(`${Math.round(next * 100)}%`);
  };
  const skip = (seconds: number) => {
    projector.seek(projector.at + seconds);
    say(seconds > 0 ? `+${seconds}` : `−${-seconds}`);
  };
  /** How the picture stood before it was given the whole screen, or gave it back. */
  const stood = useRef<ReturnType<typeof standing> | null>(null);
  const fill = (on: boolean) => {
    stood.current = still() || document.fullscreenElement ? null : standing(root.current!.querySelector<HTMLElement>(".noct-picture")!);
    setFull(on);
  };
  const toggleFull = async () => {
    const frame = root.current!.closest<HTMLElement>(".noct")!;
    if (full) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      return fill(false);
    }
    // On a phone that's upright the picture is as wide as it can be already. It has to be turned: the phone, if that can be asked for, and the room if it can't.
    if (innerWidth < innerHeight) {
      await frame.requestFullscreen?.().catch(() => {});
      await (screen.orientation as unknown as { lock?: (way: string) => Promise<void> }).lock?.("landscape").catch(() => {});
    } else void frame.requestFullscreen?.().catch(() => {});
    fill(true);
  };
  useLayoutEffect(() => {
    if (stood.current) settleFrom(root.current!.querySelector<HTMLElement>(".noct-picture")!, stood.current);
    stood.current = null;
  }, [full]);
  useEffect(() => {
    const onChange = () => !document.fullscreenElement && setFull(false);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);
  const switchLights = (on: boolean) => {
    setLights(on);
    if (on) stalls.current?.about("lights");
  };
  const run = (command: Command) => {
    stir();
    sleep.wake();
    if (command === "play") {
      if (playing) projector.pause();
      else {
        if (over) setLights(false);
        projector.play("film");
      }
    } else if (command === "back" || command === "on") skip(command === "on" ? 5 : -5);
    else if (command === "backMore" || command === "onMore") skip(command === "onMore" ? 10 : -10);
    else if (command === "louder" || command === "softer") louder(command === "louder" ? 0.1 : -0.1);
    else if (command === "mute") {
      const { muted } = change((now) => ({ ...now, muted: !now.muted })) && getHouse();
      say(muted ? "Muted" : "Sound on");
    } else if (command === "subtitles") change((now) => ({ ...now, subtitles: !now.subtitles }));
    else if (command === "full") void toggleFull();
    else if (command === "corner") onCorner();
    else if (command === "lights") {
      if (keyboardInitiated()) sound(lights ? "off" : "on");
      switchLights(!lights);
    } else if (command === "leave") {
      if (full) void toggleFull();
      else onLeave();
    } else projector.seek((filmOf(film).long * Number(command.slice(3))) / 10);
  };
  useKeys((command) => here && run(command));

  const rush = (on: boolean) => {
    projector.setSpeed(on ? 2 : getHouse().speed);
    if (on) say("Twice as fast");
  };

  return (
    <div className="noct-hall" data-state={state}>
      <div className="noct-lies" data-full={full || undefined}>
        <section
          ref={root}
          tabIndex={-1}
          aria-label={`${title}, in the dark`}
          data-appearance="dark"
          data-quiet={shown ? undefined : ""}
          data-state={state}
          inert={!here}
          data-lights={lights ? "up" : "down"}
          data-full={full || undefined}
          style={useLightOf(filmOf(film))}
          onPointerMove={(event) => event.pointerType === "mouse" && stir()}
          onKeyDown={stir}
          onFocus={(event) => event.target !== root.current && stir()}
          className="noct-room bisel-theme text-ink"
        >
          <Hall />
          <Stalls ref={stalls} film={film} together={house.together} house={lights} />
          <Aura live strength={lights ? 0.35 : 1} spread={120} className="noct-picture">
            <Screen on={here || holds} />
            <Glass
              onPress={() => run("play")}
              onTap={() => (asleep ? run("play") : shown && playing ? setQuiet(true) : stir())}
              onSkip={skip}
              onRush={rush}
              onLouder={louder}
            >
              <Subtitles film={film} on={house.subtitles} size={house.size} />
              {said && <p key={said.id} role="status" className="noct-said">{said.what}</p>}
            </Glass>
            {over && <Over film={film} later={later} onAgain={() => run("play")} onNext={onNext} onSoon={() => setLights(false)} />}
          </Aura>
          <Dark much={0.93} />
          <header className="noct-room-top noct-goes">
            <IconButton label="Out of the room" variant="secondary" onClick={onLeave}><ArrowLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
            <div className="min-w-0 flex-1"><h1 className="truncate text-title font-semibold">{title}</h1><Whereabouts film={film} /></div>
            <div className="noct-top-others"><Others onThrow={(what) => stalls.current?.throws(what)} onHold={hold} /></div>
            <SoundToggle className="noct-top-sound" />
          </header>
          <WallSwitch on={lights} onChange={switchLights} label="House lights" className="noct-goes" />
          <div className="noct-goes noct-bar-place" onFocus={stir}>
            <Bar film={film} run={run} lights={lights} full={full} sleep={set} onSleep={sleep.choose} onThrow={(what) => stalls.current?.throws(what)} onHold={hold} />
          </div>
          {asleep && (
            <div className="noct-asleep">
              <Moon aria-hidden className="size-6 text-ink-2" />
              <p className="mt-3 text-title font-medium">It’s kept your place, at {clock(projector.at)}</p>
              <p className="mt-1 text-body text-ink-2">Good night.</p>
              <Button className="mt-5" onClick={() => run("play")}>I was only resting my eyes</Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Whereabouts({ film }: { film: ReelId }) {
  const { chapters } = reels[film];
  const [chapter, setChapter] = useState(0);
  useTick((at) => setChapter(chapterAt(chapters, at)));
  return <p className="truncate text-small text-ink-2">{chapters[chapter].name}</p>;
}

function Subtitles({ film, on, size }: { film: ReelId; on: boolean; size: string }) {
  const [text, setText] = useState<string | null>(null);
  useTick((at) => setText(cueAt(reels[film].cues, at)?.text ?? null));
  if (!on || !text) return null;
  return <p className="noct-subtitles" data-size={size}><span className={cn(text[0] === "[" && "italic")}>{text}</span></p>;
}
