import { Button, celebrate, cn, onSize, touch } from "bisel";
import { ListMusic, Pause, Play as Go, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { PadKey } from "../../parts/pad/pad.js";
import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Big } from "./front.js";
import { useCalm, useNight } from "./hooks.js";
import { tell, useSave, win } from "./memory.js";
import { Focused, Score, type GameProps } from "./play.js";
import { LANES, timesOf, type Lane } from "./plectrum.js";
import css from "./plectrum.css?inline";
import { inkOf, type View } from "./plectrum.draw.js";
import { makePlaying, type Ended, type Playing } from "./plectrum.play.js";
import { BookStyle, Everybody, Hard, Hearing, Songs } from "./songbook.js";
import { setOut, songOf, songs, type Song } from "./songs.js";

/** Where the keys are on any keyboard, whatever is printed on them. Four in a row, or the arrows for whoever has one hand free. */
const keys: Record<string, Lane> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
/** On a pad the left thumb has two and the right thumb two, and the shoulders are for chords. */
const pads: Record<string, Lane> = { left: 0, l: 0, right: 1, up: 1, down: 1, x: 2, a: 3, r: 3 };
const letters = { keys: ["D", "F", "J", "K"], pad: ["←", "→", "X", "A"] };
const [first, second, third, fourth] = ["The lowest string", "The second string", "The third string", "The highest string"];
const names = [first, second, third, fourth];
const figure = (score: number) => score.toLocaleString("en-GB");
const lasts = (song: Song) => {
  const seconds = Math.round(setOut(song).long);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** A road of four strings, and three songs that come down it. */
export function Plectrum({ sizes, onLeave }: GameProps) {
  const { by, light } = useConsole();
  const save = useSave();
  const calm = useCalm();
  const night = useNight();
  const [phase, setPhase] = useState<"choose" | "going" | "held" | "over">("choose");
  const [song, setSong] = useState(songs[0]);
  const [count, setCount] = useState(0);
  const [ended, setEnded] = useState<(Ended & { record: boolean }) | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const playing = useRef<Playing | null>(null);
  const score = useRef<HTMLParagraphElement>(null);
  const streak = useRef<HTMLParagraphElement>(null);
  const gone = useRef<HTMLElement>(null);
  const still = useRef(calm);
  still.current = calm;
  const best = (id: string) => save.players[save.who ?? "guest"].songs[`plectrum/${id}`];

  const over = useRef<(ended: Ended) => void>(() => {});
  over.current = (ended) => {
    const record = ended.score > (best(song.id) ?? 0);
    setEnded({ ...ended, record });
    setPhase("over");
    if (record) tell({ type: "song", song: `plectrum/${song.id}`, score: ended.score });
    if (record && ended.hits > ended.all * 0.6) celebrate(undefined, { strength: 0.6 });
    if (ended.best >= 50) win("fifty");
    if (ended.hits === ended.all) win("clean");
  };
  /** What's seen of a string that's under a finger. In no hurry to go through React. */
  const mark = (lane: Lane) => void stage.current?.querySelector(`[data-lane="${lane}"]`)?.toggleAttribute("data-down", playing.current?.isDown(lane) ?? false);

  useEffect(() => {
    const now = (playing.current = makePlaying(canvas.current!, () => still.current, {
      onScore(points, row) {
        if (!score.current || !streak.current) return;
        score.current.textContent = figure(points);
        const [times, notches, words] = streak.current.children;
        times.textContent = `×${timesOf(row)}`;
        [...notches.children].forEach((notch, index) => notch.toggleAttribute("data-on", row >= 30 || index < row % 10));
        words.textContent = row > 1 ? `${row} in a row` : "";
      },
      onCount: setCount,
      onGone: (share) => void (gone.current && (gone.current.style.transform = `scaleX(${share.toFixed(4)})`)),
      onHit(_, how) {
        touch("tick");
        light()?.rumble(0, how === "right" ? 0.45 : 0.25, 36);
      },
      onSlip: () => light()?.rumble(0.35, 0, 70),
      onEnd: (ended) => over.current(ended),
    }));
    now.show(songs[0]);
    return () => now.stop();
  }, [light]);
  // The neck is painted for this room and this hour.
  useEffect(() => {
    const element = canvas.current!;
    const { unit, front, kind } = sizes;
    return onSize([element], () => {
      const { clientWidth: width, clientHeight: height } = element;
      return () => {
        const sharp = Math.min(2, devicePixelRatio);
        Object.assign(element, { width: Math.round(width * sharp), height: Math.round(height * sharp) });
        element.getContext("2d")!.setTransform(sharp, 0, 0, sharp, 0, 0);
        const strike = front - { wide: 78 * unit, tall: 74, low: 38 }[kind];
        const far = { wide: 34 * unit, tall: 40, low: 6 }[kind];
        const more = (front - far) / (strike - far);
        const half = { wide: Math.min(Math.max(262 * unit, 230), width * 0.3), tall: (width / 2 - 14) / more, low: Math.min(190 * unit, width * 0.24) }[kind];
        const view: View = { width, height, unit: kind === "low" ? unit * 0.72 : unit, front, strike, far, half, dark: night, sharp };
        playing.current?.fit(view, [{ wide: 190 * unit, tall: 190, low: 96 }[kind], front - 26 * unit]);
        stage.current?.style.setProperty("--ple-wide", `${Math.round(half * 2 * more)}px`);
      };
    });
  }, [sizes, night, calm]);

  const start = (next: Song) => {
    setSong(next);
    setEnded(null);
    setPhase("going");
    playing.current?.start(next);
  };
  const hold = () => {
    playing.current?.hold();
    LANES.forEach(mark);
    setPhase("held");
  };
  const goOn = () => {
    setPhase("going");
    playing.current?.goOn();
  };
  const choose = () => {
    playing.current?.hold();
    playing.current?.show(song);
    setPhase("choose");
  };
  const going = phase === "going";
  const latest = useRef(hold);
  latest.current = hold;

  const strike = (lane: Lane, down: boolean, moment: number, mouse = false) => {
    if (down) playing.current?.press(lane, moment, mouse);
    else playing.current?.release(lane, moment);
    if (mouse) LANES.forEach(mark);
    else mark(lane);
  };
  useControls({
    back: () => (going ? (hold(), true) : false),
    button: (name) => (name === "menu" && (going || phase === "held") ? ((going ? hold : goOn)(), true) : false),
    raw: (name, down, moment) => {
      const lane = pads[name];
      if (lane === undefined || (!going && down)) return false;
      strike(lane, down, moment);
      return going;
    },
  });
  // The keys, the fingers, and a page that goes out of sight. All of them only while there's something to play.
  useEffect(() => {
    if (!going) return;
    const heard = new AbortController();
    const { signal } = heard;
    const pointers = new Map<number, Lane>();
    const onKey = (event: KeyboardEvent) => {
      const own = (event.target as HTMLElement).dataset?.lane;
      const lane = keys[event.code] ?? (own !== undefined && (event.key === " " || event.key === "Enter") ? (Number(own) as Lane) : undefined);
      if (lane === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) strike(lane, event.type === "keydown", event.timeStamp);
    };
    document.addEventListener("keydown", onKey, { signal });
    document.addEventListener("keyup", onKey, { signal });
    const laneAt = (x: number, y: number): Lane | null => {
      const all = stage.current!.querySelector(".ple-keys")!.getBoundingClientRect();
      const room = stage.current!.getBoundingClientRect();
      const kind = stage.current!.closest<HTMLElement>(".consola")!.dataset.kind;
      // Up on the road a thumb has the quarter of the screen that's its own. A mouse has the string it points at.
      if (kind !== "wide") return y < room.top + room.height * 0.3 ? null : (Math.min(3, Math.max(0, Math.floor(((x - room.left) / room.width) * 4))) as Lane);
      const place = ((x - all.left) / all.width) * 4;
      return place < -0.6 || place > 4.6 ? null : (Math.min(3, Math.max(0, Math.floor(place))) as Lane);
    };
    stage.current!.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      const own = (event.target as HTMLElement).closest<HTMLElement>("[data-lane]")?.dataset.lane;
      const lane = own === undefined ? laneAt(event.clientX, event.clientY) : (Number(own) as Lane);
      if (lane === null) return;
      event.preventDefault();
      pointers.set(event.pointerId, lane);
      strike(lane, true, event.timeStamp, event.pointerType === "mouse");
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(type, (event) => {
        const lane = pointers.get(event.pointerId);
        if (lane === undefined) return;
        pointers.delete(event.pointerId);
        // A mouse that took several at once lets go of them all.
        for (const each of event.pointerType === "mouse" ? LANES : [lane]) strike(each, false, event.timeStamp);
      }, { signal });
    // What's let go somewhere else is never heard of here.
    addEventListener("blur", () => LANES.forEach((lane) => strike(lane, false, performance.now())), { signal });
    document.addEventListener("visibilitychange", () => document.hidden && latest.current(), { signal });
    stage.current!.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    return () => heard.abort();
    // eslint-disable-next-line
  }, [going]);

  const share = ended ? Math.floor((ended.hits / ended.all) * 100) : 0;
  return (
    <>
      <BookStyle />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <canvas ref={canvas} aria-hidden data-choosing={phase === "choose" || undefined} className="con-tall ple-road" />
      <div ref={stage} role="group" aria-label="Four strings" data-going={going || undefined} inert={!going} className="ple-stage">
        <div className="ple-keys">
          {LANES.map((lane) => (
            <button key={lane} type="button" data-lane={lane} data-ring-none data-sound="none" aria-label={names[lane]} style={{ "--lane": inkOf(lane) } as CSSProperties} className="ple-key raised">
              <i aria-hidden />
              {by !== "finger" && <span aria-hidden>{by === "pad" ? <PadKey name={letters.pad[lane]} /> : letters.keys[lane]}</span>}
            </button>
          ))}
        </div>
      </div>
      {phase === "going" ? <Score onLeave={hold} word="Pause" label="Pause" icon={<Pause aria-hidden />}>{hud()}</Score> : <Score onLeave={onLeave}>{phase === "choose" ? <><h2 className="con-named">Plectrum</h2><p className="con-of">Three songs by Olu, who has a kettle and isn’t afraid to use it.</p></> : hud()}</Score>}
      {going && count > 0 && <p aria-hidden className="con-counting"><b key={count}>{Math.min(count, 4)}</b></p>}
      {phase === "choose" && (
        <div className="con-book floating-surface">
          <Focused key="songs"><Songs label="Songs" at={song.id} pages={songs.map((each) => ({ id: each.id, name: each.name, about: <><Hard much={each.hard} />, {lasts(each)}</>, best: best(each.id) ? figure(best(each.id)) : undefined }))} onAt={(id) => { const next = songOf(id)!; if (next !== song) { setSong(next); playing.current?.show(next); } }} onChoose={(id) => start(songOf(id)!)} /></Focused>
          <Hearing without="Silent, and it can be played by eye." />
        </div>
      )}
      {phase === "held" && (
        <div role="dialog" aria-label="Stopped" className="con-over-card con-asked floating-surface">
          <h2>{song.name}</h2>
          <p>It waits. You’ll be counted back in.</p>
          <Hearing without="The sound is off." />
          <div className="con-asked-keys">
            <Focused><Big icon={<Go aria-hidden className="fill-current" />} onClick={goOn}>Carry on</Big></Focused>
            <Button size="lg" icon={<RotateCcw aria-hidden />} onClick={() => start(song)}>Again</Button>
            <Button size="lg" icon={<ListMusic aria-hidden />} onClick={choose}>Songs</Button>
          </div>
        </div>
      )}
      {phase === "over" && ended && (
        <div role="dialog" aria-label="That’s the song" className="con-over-card con-asked floating-surface">
          <h2>{ended.hits === ended.all ? "Not a note dropped" : ended.record ? `${figure(ended.score)}, and that’s your best` : `${figure(ended.score)} for ${song.name}`}</h2>
          <p>{ended.hits} of {ended.all} notes{share < 100 && `, ${share}%`}. {ended.best > 1 ? `${ended.best} in a row.` : "The strings were there all along."}</p>
          <Everybody song={`plectrum/${song.id}`} say={figure} />
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => start(song)}>Again</Big></Focused><Button size="lg" onClick={choose}>Songs</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{going ? `${song.name}.` : ended && phase === "over" ? `${figure(ended.score)}. ${ended.hits} of ${ended.all} notes.` : ""}</p>
    </>
  );

  function hud() {
    return (
      <>
        <p ref={score} className="con-points">0</p>
        <p ref={streak} className="ple-streak"><b>×1</b><span aria-hidden className="ple-notches">{Array.from({ length: 10 }, (_, index) => <i key={index} />)}</span><span className={cn("max-sm:sr-only")} /></p>
        <div aria-hidden className="con-gone"><i ref={gone} /></div>
      </>
    );
  }
}
