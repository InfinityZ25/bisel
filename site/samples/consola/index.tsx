import { Soundscape, onSize, setFeel, sound, swallowClick, type BackdropHandle } from "bisel";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { useSentTheme, useSite, wear } from "../../theme.js";
import { useBlinks } from "./blink.js";
import cartridges from "./cart.css?inline";
import machine from "./consola.css?inline";
import { Consola as Context, PLACES, type Console, type Place } from "./console.js";
import { askBack, askButton, askLean, askRaw, useControls } from "./controls.js";
import { keyName } from "./front.js";
import { gameOf, games, type Game } from "./games.js";
import { useBeforePaint, useCalm } from "./hooks.js";
import { Home, type HomeHandle } from "./home.js";
import { startLight, type By, type Light } from "./light.js";
import { getSave, notify, tell, useSave, win } from "./memory.js";
import { usePads } from "./pad.js";
import { playerOf, type PlayerId } from "./people.js";
import rooms from "./rooms.css?inline";
import { sizesFor } from "./shelf.js";
import type { RoomId } from "./things.js";
import { after, paceOf, useIdle } from "./time.js";
import { News, Top } from "./top.js";

const Room = lazy(() => import("./room.js").then(({ Room }) => ({ default: Room })));
const Settings = lazy(() => import("./settings.js"));
const Night = lazy(() => import("./night.js"));
/** Seen once, on the first evening. */
const Start = lazy(() => import("./start.js").then(({ Start }) => ({ default: Start })));
/** It's fetched while the machine starts up, or while they're asking for it. */
const Who = lazy(() => import("./who.js").then(({ Who }) => ({ default: Who })));
const Play = lazy(() => import("./play.js"));

type Phase = "off" | "boot" | "who" | "home";
/** How long nobody has to do anything before it starts playing by itself, and before it goes to sleep, in seconds. */
const [ALONE, NIGHT] = [75, 600];
const placeOf = (hash: string) => PLACES.find((place) => `#${place}` === hash);

export default function Consola() {
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const main = useRef<HTMLElement>(null);
  const save = useSave();
  const calm = useCalm();
  const [phase, setPhase] = useState<Phase>("off");
  const [place, setPlace] = useState<Place>("shelf");
  const [by, setBy] = useState<By>("hand");
  const [trying, setTrying] = useState<PlayerId | null>(null);
  const [over, setOver] = useState<"settings" | "night" | "alone" | null>(null);
  const [playing, setPlaying] = useState<Game | null>(null);
  const [chosen, setChosen] = useState(games[0]);
  const [holding, setHolding] = useState(false);
  const [hung, setHung] = useState<RoomId | null>(null);
  const light = useRef<Light | null>(null);
  const [getLight] = useState(() => () => light.current);
  const home = useRef<HomeHandle>(null);
  const wall = useRef<BackdropHandle>(null);
  const sizes = useMemo(() => room && sizesFor(room.width, room.height, games.length), [room]);

  useBeforePaint(() => onSize([main.current!], () => {
    const { clientWidth: width, clientHeight: height } = main.current!;
    return () => setRoom((now) => (now?.width === width && now.height === height ? now : { width, height }));
  }), []);

  // Where it begins: the first evening it starts up, and after that it knows who lives here. An address goes straight to its place.
  useEffect(() => {
    const { hash } = location;
    const { started, who } = getSave();
    const own = gameOf(hash.slice(1));
    if (placeOf(hash) || own?.own) {
      if (!started) tell({ type: "start" });
      if (!who) tell({ type: "sit", who: "vera" });
      setPlace(placeOf(hash) ?? "shelf");
      if (own?.own) setPlaying(own);
      setPhase("home");
    } else setPhase(!started ? "boot" : who ? "home" : "who");
    const onPop = () => {
      const own = gameOf(location.hash.slice(1));
      setPlace(placeOf(location.hash) ?? "shelf");
      setPlaying(own?.own ? own : null);
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const visit = useCallback((next: Place) => {
    setPlace((now) => {
      if (now === next) return now;
      // Back, on a phone, is back to the shelf and not away from here.
      if (location.hash !== `#${next}`) history[now === "shelf" ? "pushState" : "replaceState"](null, "", `#${next}`);
      return next;
    });
    sound("whoosh", { volume: 0.22, pitch: next === "shelf" ? -2 : 3 });
  }, []);

  useEffect(() => {
    light.current = startLight({
      root: main.current!,
      onBack: () => void askBack(),
      onButton: (name) => void askButton(name),
      onLean: (x, y) => void askLean(x, y),
      onRaw: askRaw,
      onBy: setBy,
    });
    return () => light.current?.stop();
  }, []);

  const who = trying ?? save.who;
  const { theme } = playerOf(who ?? "vera");
  const { dress } = useSite();
  const sent = useSentTheme();
  // Until it has been read who lives here there's no colour to put on: one of somebody else's would have the whole page fade over to theirs.
  const own = dress === "own" && !sent && phase !== "off";
  const dressed = useRef(false);
  useEffect(() => {
    if (!own) return;
    wear(theme, { melt: dressed.current });
    dressed.current = true;
  }, [own, theme]);

  useBlinks(main, !calm && over !== "night");

  // A controller that comes is welcomed, in its own hands and in the one place where things are said.
  const pads = usePads();
  const here = useRef<number[]>([]);
  useEffect(() => {
    for (const { index, marks } of pads) {
      if (here.current.includes(index) || phase !== "home") continue;
      notify({ kind: "pad", title: "Controller connected", text: `${keyName("A", marks)} chooses, and ${keyName("B", marks)} goes back` });
      light.current?.rumble(0.2, 0.5, 140, index);
    }
    here.current = pads.map(({ index }) => index);
    // eslint-disable-next-line
  }, [pads]);

  // The settings are still on their way in the first moments, and a pad may ask for them already.
  useControls({ button: (name) => name === "menu" && phase === "home" && (setOver("settings"), true) });

  const awake = phase === "home" && !over && !playing;
  // Left alone for long enough it plays by itself, and in the end it goes to sleep.
  useIdle(awake, ALONE, () => setOver("alone"));
  useEffect(() => (over === "alone" ? after(NIGHT, () => setOver("night")) : undefined), [over]);
  // Whatever wakes it only wakes it.
  useEffect(() => {
    if (over !== "alone") return;
    const wake = (event: Event) => {
      if (event instanceof PointerEvent && event.type === "pointermove" && Math.hypot(event.movementX, event.movementY) < 2) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type === "pointerdown") swallowClick();
      setOver(null);
      sound("on", { volume: 0.4 });
    };
    const types = ["keydown", "pointerdown", "pointermove"] as const;
    for (const type of types) addEventListener(type, wake, { capture: true });
    return () => {
      for (const type of types) removeEventListener(type, wake, { capture: true });
    };
  }, [over]);

  // What's on its way down comes down, whichever room they're in.
  const coming = phase === "home" && save.jobs.length > 0 && !save.paused && over !== "night";
  useEffect(() => {
    if (!coming) return;
    const timer = setInterval(() => tell({ type: "fetch", seconds: paceOf() }), 1000);
    return () => clearInterval(timer);
  }, [coming]);

  const consola: Console = {
    place, by, visit, pads,
    reach: () => void import("./places.js").catch(() => {}),
    light: getLight,
    take: (game) => { visit("shelf"); home.current?.take(game); },
    play: (game) => { visit("shelf"); home.current?.play(game); },
    open: setPlaying,
    tryRoom: setHung,
    trying: hung,
    openSettings: () => setOver("settings"),
    sleep: () => { setOver("night"); win("sleep"); },
    switchPlayer: () => { setOver(null); visit("shelf"); setTrying(save.who); setPhase("who"); },
    forget: () => { setOver(null); tell({ type: "forget" }); setFeel({ sound: 0 }); visit("shelf"); setPhase("boot"); },
  };
  const leaveGame = () => {
    if (gameOf(location.hash.slice(1))) history.replaceState(null, "", "#shelf");
    setPlaying(null);
  };

  const player = who ? save.players[who] : null;
  // The screens it starts with are still on their way at first, and a page has a name from the beginning.
  const named = <h1 className="sr-only">Consola</h1>;
  return (
    <SampleFrame slug="consola" app>
      <style dangerouslySetInnerHTML={{ __html: machine + cartridges + rooms }} />
      <Context value={consola}>
        <Soundscape kit={player?.kit ?? "glass"} haptics />
        <main
          ref={main}
          id="bisel-main"
          tabIndex={-1}
          data-phase={phase}
          data-place={place}
          data-kind={sizes?.kind}
          data-short={sizes?.short || undefined}
          data-sofa={(sizes && sizes.kind === "wide" && sizes.unit > 1.1) || undefined}
          data-by={by}
          data-alone={over === "alone" || undefined}
          data-playing={playing?.slug}
          className="consola"
          style={sizes ? ({ "--u": `${sizes.unit}px`, "--print": `${sizes.print}px`, "--big": Math.min(1.5, sizes.unit), "--front": `${sizes.front}px`, "--machine": `${sizes.face}px` } as CSSProperties) : undefined}
        >
          {phase === "off" && named}
          {room && sizes && phase !== "off" && (
            <>
              {phase !== "boot" && <Suspense><Room ref={wall} room={hung ?? player?.room ?? "silk"} game={phase === "who" ? { ...games[0], look: theme } : chosen} still={calm || over === "night" || Boolean(playing)} dim={(holding || place !== "shelf") && !hung} /></Suspense>}
              {phase === "boot" && <Suspense fallback={named}><Start sizes={sizes} room={room.width} onDone={() => { tell({ type: "start" }); setPhase(getSave().who ? "home" : "who"); }} /></Suspense>}
              {phase === "who" && <Suspense fallback={named}><Who sizes={sizes} room={room.width} first={save.who} onTry={setTrying} onChoose={(id) => { tell({ type: "sit", who: id }); setTrying(null); setPhase("home"); win("on"); }} /></Suspense>}
              {phase === "home" && save.who && (
                <>
                  <Home key={save.who} ref={home} sizes={sizes} room={room.width} alone={over === "alone"} away={Boolean(playing) || over === "alone"} covered={over === "settings" || over === "night"} flat={playing?.slug === "hairpin" || playing?.slug === "wrap" || playing?.slug === "spinet" || playing?.slug === "ribbon"} onOpen={setPlaying} onChosen={setChosen} onHold={setHolding} />
                  <div className="con-top-bar" inert={Boolean(playing) || over === "alone"}><Top who={save.who} gaze={0.6} /></div>
                  {over !== "alone" && <News narrow={sizes.kind === "tall"} />}
                </>
              )}
              {playing && <Suspense><Play game={playing} sizes={sizes} room={room.width} itself={over === "alone"} onLeave={leaveGame} /></Suspense>}
              {over === "alone" && <p className="con-anything">{by === "finger" ? "Touch it anywhere" : "Press anything"}</p>}
            </>
          )}
          <Suspense>
            {phase === "home" && <Settings open={over === "settings"} onClose={() => setOver(null)} />}
            {over === "night" && <Night onWake={() => setOver(null)} />}
          </Suspense>
        </main>
      </Context>
    </SampleFrame>
  );
}
