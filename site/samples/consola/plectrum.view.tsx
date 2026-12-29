import { Button, celebrate, cn, onSize, Segmented, sound, touch } from "@bisel/react";
import { ListMusic, Pause, Play as Go, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { PadKey } from "../../parts/pad/pad.js";
import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Big } from "./front.js";
import { useCalm, useNight } from "./hooks.js";
import { tell, useSave, win } from "./memory.js";
import { Focused, Score, type GameProps } from "./play.js";
import { LANES, levels, timesOf, type Lane, type Level } from "./plectrum.js";
import css from "./plectrum.css?inline";
import { inkOf, type View } from "./plectrum.draw.js";
import { makePlaying, type Ended, type Playing } from "./plectrum.play.js";
import { BookStyle, Everybody, Hard, Hearing, Songs } from "./songbook.js";
import { setOut, songOf, type Song } from "./songs.js";
import { songs } from "./songs/all.js";

/** Where the keys are on any keyboard, whatever is printed on them. In a row, or the arrows and the one beside them for whoever has one hand free. */
const keys: Record<string, Lane> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, KeyL: 4, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, Slash: 4 };
/** On a pad it's held like the neck: two fingers of each hand on the shoulders and the triggers, and the fifth is the thumb's. */
const pads: Record<string, Lane> = { lt: 0, l: 1, r: 2, rt: 3, a: 4 };
const letters = { keys: ["D", "F", "J", "K", "L"], pad: ["LT", "L", "R", "RT", "A"] };
const nth = ["lowest", "second", "third", "fourth"];
const say: Record<Level, { name: string; many: string }> = { easy: { name: "Easy", many: "three" }, medium: { name: "Medium", many: "four" }, hard: { name: "Hard", many: "five" } };
const levelOf = (name: string) => levels.find((level) => level === name) ?? "medium";
/** What their best is kept under. On four strings it's the name alone: there was a time when there were no others. */
const keptAs = (song: Song, level: Level) => `plectrum/${song.id}${level === "medium" ? "" : `/${level}`}`;
const figure = (score: number) => score.toLocaleString("en-GB");
const lasts = (song: Song) => {
  const seconds = Math.round(setOut(song, "medium").long);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** A road of three strings, four or five, and the songs that come down it. */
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
  const me = save.players[save.who ?? "guest"];
  const level = levelOf(me.level);
  const lanes = LANES[level];
  const best = (song: Song) => me.songs[keptAs(song, level)];
  const opens = useRef(level);

  const over = useRef<(ended: Ended) => void>(() => {});
  over.current = (ended) => {
    const record = ended.score > (best(song) ?? 0);
    setEnded({ ...ended, record });
    setPhase("over");
    if (record) tell({ type: "song", song: keptAs(song, level), score: ended.score });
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
    now.show(songs[0], opens.current);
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
        const four = { wide: Math.min(Math.max(262 * unit, 230), width * 0.3), tall: (width / 2 - 14) / more, low: Math.min(190 * unit, width * 0.24) }[kind];
        // A neck with fewer strings is narrower, though not by all of one. Held up, a phone has no width to spare for that.
        const view = (level: Level): View => {
          const half = kind === "tall" ? four : four * { easy: 0.84, medium: 1, hard: 1.12 }[level];
          stage.current?.style.setProperty(`--ple-${level}`, `${Math.round(half * 2 * more)}px`);
          return { width, height, unit: kind === "low" ? unit * 0.72 : unit, front, strike, far, half, lanes: LANES[level], dark: night, sharp };
        };
        playing.current?.fit({ easy: view("easy"), medium: view("medium"), hard: view("hard") }, [{ wide: 190 * unit, tall: 190, low: 96 }[kind], front - 26 * unit]);
      };
    });
  }, [sizes, night, calm]);

  const start = (next: Song) => {
    setSong(next);
    setEnded(null);
    setPhase("going");
    playing.current?.start(next, level);
  };
  const hold = () => {
    playing.current?.hold();
    lanes.forEach(mark);
    setPhase("held");
  };
  const goOn = () => {
    setPhase("going");
    playing.current?.goOn();
  };
  const choose = () => {
    playing.current?.hold();
    playing.current?.show(song, level);
    setPhase("choose");
  };
  const turn = (next: Level) => {
    tell({ type: "level", level: next });
    playing.current?.show(song, next);
  };
  const going = phase === "going";
  const latest = useRef(hold);
  latest.current = hold;

  const strike = (lane: Lane, down: boolean, moment: number, mouse = false) => {
    if (!lanes.includes(lane)) return;
    if (down) playing.current?.press(lane, moment, mouse);
    else playing.current?.release(lane, moment);
    if (mouse) lanes.forEach(mark);
    else mark(lane);
  };
  useControls({
    back: () => (going ? (hold(), true) : false),
    button: (name) => {
      if (name === "menu" && (going || phase === "held")) return (going ? hold : goOn)(), true;
      if (phase !== "choose" || (name !== "l" && name !== "r")) return false;
      const next = levels[levels.indexOf(level) + (name === "l" ? -1 : 1)];
      if (next) turn(next), sound("detent", { volume: 0.5 });
      return true;
    },
    raw: (name, down, moment) => {
      const lane = pads[name];
      // While it's played nothing else on a pad does anything, but for the two that stop it: a thumb that slips costs nobody the song.
      if (lane === undefined) return going && name !== "b" && name !== "menu";
      if (!going && down) return false;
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
    const many = lanes.length;
    const laneAt = (x: number, y: number): Lane | null => {
      const all = stage.current!.querySelector(".ple-keys")!.getBoundingClientRect();
      const room = stage.current!.getBoundingClientRect();
      const kind = stage.current!.closest<HTMLElement>(".consola")!.dataset.kind;
      // Up on the road each string has its own share of the screen. A mouse has the string it points at.
      if (kind !== "wide") return y < room.top + room.height * 0.3 ? null : (Math.min(many - 1, Math.max(0, Math.floor(((x - room.left) / room.width) * many))) as Lane);
      const place = ((x - all.left) / all.width) * many;
      return place < -0.6 || place > many + 0.6 ? null : (Math.min(many - 1, Math.max(0, Math.floor(place))) as Lane);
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
        for (const each of event.pointerType === "mouse" ? lanes : [lane]) strike(each, false, event.timeStamp);
      }, { signal });
    // What's let go somewhere else is never heard of here.
    addEventListener("blur", () => lanes.forEach((lane) => strike(lane, false, performance.now())), { signal });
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
      <div ref={stage} role="group" aria-label={`${say[level].many[0].toUpperCase()}${say[level].many.slice(1)} strings`} data-going={going || undefined} inert={!going} className="ple-stage">
        <div className="ple-keys" style={{ "--ple-wide": `var(--ple-${level})`, "--strings": lanes.length } as CSSProperties}>
          {lanes.map((lane) => (
            <button key={lane} type="button" data-lane={lane} data-ring-none data-sound="none" aria-label={`The ${lane === lanes.length - 1 ? "highest" : nth[lane]} string`} style={{ "--lane": inkOf(lane) } as CSSProperties} className="ple-key raised">
              <i aria-hidden />
              {by !== "finger" && <span aria-hidden>{by === "pad" ? <PadKey name={letters.pad[lane]} /> : letters.keys[lane]}</span>}
            </button>
          ))}
        </div>
      </div>
      {phase === "going" ? <Score onLeave={hold} word="Pause" label="Pause" icon={<Pause aria-hidden />}>{hud()}</Score> : <Score onLeave={onLeave}>{phase === "choose" ? <><h2 className="con-named">Plectrum</h2><p className="con-of">Songs by Olu, who has a kettle and isn’t afraid to use it.</p></> : hud()}</Score>}
      {going && count > 0 && <p aria-hidden className="con-counting"><b key={count}>{Math.min(count, 4)}</b></p>}
      {phase === "choose" && (
        <div className="con-book ple-book floating-surface">
          <div className="ple-levels">
            {by === "pad" && <span aria-hidden className="con-hint"><kbd data-pad><PadKey name="L" /></kbd></span>}
            <Segmented full label="How hard" value={level} onValueChange={turn} options={levels.map((each) => ({ value: each, label: say[each].name }))} />
            {by === "pad" && <span aria-hidden className="con-hint"><kbd data-pad><PadKey name="R" /></kbd></span>}
          </div>
          <Focused key="songs"><Songs className="fade-y" label={`Songs on ${say[level].many} strings`} at={song.id} pages={songs.map((each) => ({ id: each.id, name: each.name, about: <><Hard much={each.hard} words={["Unhurried", "Brisk", "Flat out"]} />, {lasts(each)}</>, best: best(each) ? figure(best(each)) : undefined }))} onAt={(id) => { const next = songOf(id)!; if (next !== song) { setSong(next); playing.current?.show(next, level); } }} onChoose={(id) => start(songOf(id)!)} /></Focused>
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
          <p>{ended.hits} of {ended.all} notes on {say[level].many} strings{share < 100 && `, ${share}%`}. {ended.best > 1 ? `${ended.best} in a row.` : "The strings were there all along."}</p>
          <Everybody song={keptAs(song, level)} say={figure} />
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => start(song)}>Again</Big></Focused><Button size="lg" onClick={choose}>Songs</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{going ? `${song.name}, on ${say[level].many} strings.` : ended && phase === "over" ? `${figure(ended.score)}. ${ended.hits} of ${ended.all} notes.` : ""}</p>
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
