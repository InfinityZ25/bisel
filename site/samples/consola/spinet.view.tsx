import { Button, IconButton, Segmented, celebrate, onSize, touch } from "@bisel/react";
import { ChevronsLeft, ChevronsRight, LibraryBig, Rewind, RotateCcw } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Big } from "./front.js";
import { useBeforePaint, useCalm, useNight } from "./hooks.js";
import { onWay } from "./light.js";
import { tell, useSave, win } from "./memory.js";
import { Focused, Score, type GameProps } from "./play.js";
import { BookStyle, Everybody, Hard, Hear, Songs } from "./songbook.js";
import { beginHeart, beginReading, beside, keysFrom, keysIn, letters, nameOf, shareOf, SLIPS, startFor, typed, type Key } from "./spinet.js";
import css from "./spinet.css?inline";
import type { Lane } from "./spinet.draw.js";
import { makeSpinet, type Spinet as Instrument, type Tellings } from "./spinet.play.js";
import { rollOf, tuneOf, tunes, type Tune } from "./tunes.js";

type Way = "read" | "heart";
/** The C that whoever types begins with, and where a hand of the piano is to begin with. */
const MIDDLE = 60;
const saved = (tune: Tune, way: Way) => `spinet/${tune.id}${way === "heart" ? "/heart" : ""}`;
const say = { read: (score: number) => `${score}%`, heart: (score: number) => `${score} notes` };
const lowOf = (tune: Tune) => Math.min(...rollOf(tune).steps.flatMap(({ pitches }) => pitches));
const highOf = (tune: Tune) => Math.max(...rollOf(tune).steps.flatMap(({ pitches }) => pitches));

/** All of its keys. What's down and what's next is marked on them as it happens, and they're only drawn again when there are others. */
const Keys = memo(function Keys({ keys, base, lettered, at }: { keys: readonly Key[]; /** The C that's under the letter A. */ base: number; lettered: boolean; /** The one the light would come back to. */ at: number }) {
  return keys.map(({ pitch, black, from }) => {
    const letter = lettered ? letters[pitch - base] : undefined;
    return (
      <button key={pitch} type="button" data-pitch={pitch} data-black={black || undefined} data-sound="none" tabIndex={pitch === at ? 0 : -1} aria-label={nameOf(pitch)} style={{ "--from": from } as CSSProperties} className="spi-key">
        <i aria-hidden />
        {letter ? <span aria-hidden>{letter}</span> : pitch % 12 === 0 && <span aria-hidden>C</span>}
      </button>
    );
  });
});

/** A small piano, with a roll over it that says what to play, or keeps what has been played. */
export function Spinet({ sizes, room, onLeave }: GameProps) {
  const { by, light } = useConsole();
  const save = useSave();
  const calm = useCalm();
  const night = useNight();
  const [way, setWay] = useState<Way>("read");
  const [doing, setDoing] = useState<"free" | "back" | Way>("free");
  const [tune, setTune] = useState(tunes[0]);
  const [reading, setReading] = useState(beginReading);
  const [heart, setHeart] = useState(beginHeart);
  const [turn, setTurn] = useState<"its" | "yours">("its");
  const [punched, setPunched] = useState(false);
  const [next, setNext] = useState<readonly number[]>([]);
  const [ended, setEnded] = useState<{ score: number; record: boolean } | null>(null);
  const [octave, setOctave] = useState(0);
  // It's worked out and not measured, so the first picture of it is right, and so is the one after a phone is turned.
  const shape = useMemo(() => keysIn(sizes.kind, sizes.unit, room), [sizes, room]);
  const [at, setAt] = useState(MIDDLE);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spinet = useRef<Instrument | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const best = (each: Tune, how: Way) => save.players[save.who ?? "guest"].songs[saved(each, how)] ?? 0;
  const steps = rollOf(tune).steps.length;
  const reads = doing === "read" || doing === "heart";

  // Under the hands there's always the piece of it that they need.
  const base = reads ? MIDDLE : MIDDLE + octave * 12;
  const start = reads ? startFor(lowOf(tune), highOf(tune), shape.whites) : startFor(base, base + (shape.whites > 10 ? 16 : 12), shape.whites);
  const keys = useMemo(() => keysFrom(start, shape.whites), [start, shape.whites]);
  const reach = shape.whites > 10 ? 1 : 2;

  /** What's marked on a key, now and when others take their place. */
  const marks = useRef(new Map<number, string>());
  const nexts = useRef<readonly number[]>([]);
  const keyOf = (pitch: number) => root.current?.querySelector<HTMLElement>(`[data-pitch="${pitch}"]`);
  const mark = (pitch: number) => {
    const key = keyOf(pitch);
    const how = marks.current.get(pitch);
    if (!key) return;
    if (how) key.dataset.down = how;
    else delete key.dataset.down;
    key.toggleAttribute("data-next", nexts.current.includes(pitch) && how !== "wrong");
  };

  const finish = (how: Way, score: number) => {
    const record = score > best(tune, how);
    if (record) tell({ type: "song", song: saved(tune, how), score });
    return record;
  };
  const tellings = useRef<Tellings>(null!);
  tellings.current = {
    onKey(pitch, how) {
      if (how === "up") marks.current.delete(pitch);
      else marks.current.set(pitch, how);
      mark(pitch);
    },
    onNext(pitches) {
      const before = nexts.current;
      nexts.current = pitches;
      for (const pitch of new Set([...before, ...pitches])) mark(pitch);
      setNext(pitches);
    },
    onRead: setReading,
    onHeart(now, whose) {
      setHeart(now);
      setTurn(whose);
      if (now.best >= 10) win("heart");
    },
    onHow(how) {
      if (how === "wrong" || how === "over") touch("bad"), light()?.rumble(0.4, 0, 80);
      else if (how === "round") touch("good"), light()?.rumble(0, 0.6, 60);
      else light()?.rumble(0, 0.3, 24);
    },
    onPunched: (count) => setPunched(count > 2),
    onEnd(what) {
      if (what === "back") return setDoing("free");
      const score = what === "read" ? shareOf(reading, steps) : heart.best;
      const record = finish(what, score);
      if (what === "read") win("roll");
      if (record && score >= (what === "read" ? 80 : 8)) celebrate(undefined, { strength: 0.6 });
      setEnded({ score, record });
    },
  };
  useEffect(() => {
    const told = Object.fromEntries((["onKey", "onNext", "onRead", "onHeart", "onHow", "onPunched", "onEnd"] as const).map((name) => [name, (...all: never[]) => (tellings.current[name] as (...all: never[]) => void)(...all)])) as unknown as Tellings;
    const now = (spinet.current = makeSpinet(canvas.current!, () => still.current, told));
    now.free();
    return () => now.stop();
  }, []);

  // The paper is as wide as the keys, and each hole over its own.
  useBeforePaint(() => {
    const element = canvas.current!;
    const { unit } = sizes;
    for (const { pitch } of keys) mark(pitch);
    return onSize([element], () => {
      const { clientWidth: width, clientHeight: height } = element;
      const font = getComputedStyle(element).fontFamily;
      return () => {
        if (!width || !height) return;
        const sharp = Math.min(2, devicePixelRatio);
        Object.assign(element, { width: Math.round(width * sharp), height: Math.round(height * sharp) });
        element.getContext("2d")!.setTransform(sharp, 0, 0, sharp, 0, 0);
        const edge = (width - shape.whites * shape.wide) / 2;
        const lanes = new Map<number, Lane>(keys.map(({ pitch, black, from, wide }) => [pitch, { x: edge + (from + wide / 2) * shape.wide, wide: wide * shape.wide, black }]));
        spinet.current?.fit({ width, height, unit, left: Math.min(edge, 26 * unit), right: width - Math.min(edge, 26 * unit), lanes, dark: night, sharp, font });
      };
    });
    // eslint-disable-next-line
  }, [keys, shape, sizes, night, calm]);

  const free = () => {
    if (doing === "heart" && !ended) finish("heart", heart.best);
    setEnded(null);
    setDoing("free");
    spinet.current!.free();
  };
  const begin = (next: Tune, how: Way = way) => {
    setTune(next);
    setEnded(null);
    setDoing(how);
    setAt(rollOf(next).steps[0].pitches[0]);
    if (how === "read") spinet.current!.read(next);
    else spinet.current!.byHeart(next);
  };
  const back = () => {
    setDoing("back");
    spinet.current!.back();
  };
  const shift = (by: -1 | 1) => {
    if (doing !== "free") return false;
    spinet.current!.letGoAll();
    setOctave((now) => Math.max(-2, Math.min(reach, now + by)));
    return true;
  };
  // There was a list with the light on it, and now there are keys.
  useEffect(() => {
    if (reads && !ended) light()?.put(keyOf(rollOf(tune).steps[0].pitches[0]));
    // eslint-disable-next-line
  }, [reads, ended, tune, light]);

  const focused = () => {
    const { activeElement } = document;
    return activeElement instanceof HTMLElement && root.current?.contains(activeElement) && activeElement.dataset.pitch ? Number(activeElement.dataset.pitch) : null;
  };
  const byPad = useRef<number | null>(null);
  useControls({
    back: () => (doing === "free" ? false : (free(), true)),
    button: (name) => (name === "l" || name === "r" ? shift(name === "l" ? -1 : 1) : false),
    raw: (name, down, moment) => {
      if (name !== "a") return false;
      if (!down) {
        if (byPad.current === null) return false;
        spinet.current!.release(byPad.current, moment);
        byPad.current = null;
        return true;
      }
      const pitch = focused();
      if (pitch === null) return false;
      spinet.current!.press((byPad.current = pitch), 0.75, moment);
      return true;
    },
  });
  const latest = useRef({ base, keys, doing, shift });
  latest.current = { base, keys, doing, shift };
  // The keys of a keyboard, the fingers, and a page that goes out of sight.
  useEffect(() => {
    const heard = new AbortController();
    const { signal } = heard;
    const own = root.current!.querySelector<HTMLElement>(".spi-keys")!;
    /** Which one each finger is on, and each letter. */
    const [fingers, held] = [new Map<number, number>(), new Map<string, number>()];
    const now = () => spinet.current!;
    document.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const { base, keys, shift } = latest.current;
      const lands = event.key === " " || event.key === "Enter" ? focused() : event.code in typed ? base + typed[event.code] : null;
      if (lands === null) {
        if (!event.repeat && (event.code === "KeyZ" || event.code === "KeyX")) shift(event.code === "KeyZ" ? -1 : 1);
        return;
      }
      event.preventDefault();
      if (event.repeat || !keys.some(({ pitch }) => pitch === lands)) return;
      held.set(event.code, lands);
      // Whoever types looks at the paper, and not for a light that runs along behind.
      if (event.code in typed) light()?.dim(true);
      now().press(lands, 0.75, event.timeStamp);
    }, { signal });
    document.addEventListener("keyup", (event) => {
      const pitch = held.get(event.code);
      if (pitch === undefined) return;
      held.delete(event.code);
      event.preventDefault();
      now().release(pitch, event.timeStamp);
    }, { signal });
    const under = (x: number, y: number) => {
      const key = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-pitch]");
      if (!key || !own.contains(key)) return null;
      const box = key.getBoundingClientRect();
      // Further out it's a longer lever, and louder.
      return { pitch: Number(key.dataset.pitch), loud: 0.5 + 0.4 * Math.min(1, Math.max(0, (y - box.top) / box.height)) };
    };
    own.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      const found = under(event.clientX, event.clientY);
      if (!found) return;
      // The light stays with whoever steers by it: a finger only plays.
      event.preventDefault();
      fingers.set(event.pointerId, found.pitch);
      now().press(found.pitch, found.loud, event.timeStamp);
    }, { signal });
    addEventListener("pointermove", (event) => {
      const before = fingers.get(event.pointerId);
      // With something to read, a finger that slips a little is still on the key it was meant for.
      if (before === undefined || latest.current.doing !== "free") return;
      const found = under(event.clientX, event.clientY);
      if (!found || found.pitch === before) return;
      now().release(before, event.timeStamp);
      fingers.set(event.pointerId, found.pitch);
      now().press(found.pitch, found.loud, event.timeStamp);
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(type, (event) => {
        const pitch = fingers.get(event.pointerId);
        if (pitch === undefined) return;
        fingers.delete(event.pointerId);
        now().release(pitch, event.timeStamp);
      }, { signal });
    const none = () => (fingers.clear(), held.clear(), now().letGoAll());
    addEventListener("blur", none, { signal });
    document.addEventListener("visibilitychange", () => (document.hidden ? (none(), now().away()) : now().here()), { signal });
    const off = onWay(own, (way) => {
      const from = focused();
      if (from === null) return false;
      light()?.dim(false);
      const to = beside(latest.current.keys, from, way);
      // From a black key up, it's on to whatever is over the keys.
      if (to === null) return way === "up" ? false : "edge";
      setAt(to);
      keyOf(to)?.focus({ preventScroll: true });
      return true;
    });
    return () => (heard.abort(), off(), light()?.dim(false));
    // eslint-disable-next-line
  }, [light]);

  const choose = useCallback((id: string) => begin(tuneOf(id)!), [way]); // eslint-disable-line
  const all = rollOf(tune).steps.length;
  const lettered = by === "keys" || by === "hand";
  const where = keys.some(({ pitch }) => pitch === at) ? at : (keys.find(({ pitch }) => pitch % 12 === 0) ?? keys[0]).pitch;
  return (
    <div ref={root} className="spi" style={{ "--n": shape.whites, "--w": `${shape.wide}px` } as CSSProperties}>
      <BookStyle />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="spi-stand" data-doing={reads || undefined}>
        <canvas ref={canvas} aria-hidden className="spi-paper" />
        <div className="spi-case">
          <div className="spi-board">
            {doing === "free" ? <IconButton label="An octave lower" title="An octave lower (Z)" variant="ghost" disabled={octave === -2} onClick={() => shift(-1)}><ChevronsLeft aria-hidden /></IconButton> : <span />}
            {doing === "free" && punched ? <Button size="sm" variant="ghost" icon={<Rewind aria-hidden />} onClick={back} className="spi-back"><span className="spi-word">Play it back</span></Button> : <span className="spi-plate">{reads ? tune.name : "Spinet"}</span>}
            {doing === "free" ? <IconButton label="An octave higher" title="An octave higher (X)" variant="ghost" disabled={octave === reach} onClick={() => shift(1)}><ChevronsRight aria-hidden /></IconButton> : <span />}
          </div>
          <div role="group" aria-label={`Keys, from ${nameOf(keys[0].pitch)} to ${nameOf(keys[keys.length - 1].pitch)}`} className="spi-keys">
            <Keys keys={keys} base={base} lettered={lettered} at={where} />
          </div>
        </div>
      </div>
      {doing === "free" || doing === "back" ? (
        <Score onLeave={onLeave}><h2 className="con-named">Spinet</h2><p className="con-of spi-of">Three rolls, or whatever comes to mind.</p></Score>
      ) : (
        <Score onLeave={free} word="Rolls" label="Back to the rolls" icon={<LibraryBig aria-hidden />}>
          {doing === "read" ? (
            <>
              <p className="con-points">{reading.clean}</p>
              <p className="con-of">{reading.step ? `of ${reading.step}, right first time` : "It waits for you. Follow the light"}</p>
              <div aria-hidden className="con-gone"><i style={{ transform: `scaleX(${reading.step / all})` }} /></div>
            </>
          ) : (
            <>
              <p className="con-points">{heart.best}</p>
              <p className="con-of">{turn === "its" ? `Watch. ${heart.long} notes` : `Your turn. ${heart.reading.step} of ${heart.long}`}</p>
              <p className="spi-slips"><span className="sr-only">{SLIPS - heart.slips} left</span>{Array.from({ length: SLIPS }, (_, index) => <i key={index} aria-hidden data-out={index >= SLIPS - heart.slips || undefined} />)}</p>
            </>
          )}
        </Score>
      )}
      {doing === "free" && (
        <div className="spi-book floating-surface">
          <div className="spi-ways">
            <Segmented label="How to play it" size="sm" value={way} onValueChange={setWay} options={[{ value: "read", label: "Off the roll" }, { value: "heart", label: "By heart" }]} />
            <Hear on="Hear it" off="Hush" />
          </div>
          <Focused><Songs label={way === "read" ? "Rolls, and each waits for you" : "Tunes to say back, a note longer each time"} at={tune.id} pages={tunes.map((each) => ({ id: each.id, name: each.name, about: <Hard much={each.hard} />, best: best(each, way) ? say[way](best(each, way)) : undefined }))} onChoose={choose} /></Focused>
        </div>
      )}
      {ended && reads && (
        <div role="dialog" aria-label="That’s it" className="con-over-card con-asked floating-surface">
          <h2>{doing === "read" ? (ended.score === 100 ? "All of it, right first time" : ended.record ? `${ended.score}%, and that’s your best` : `${ended.score}% of it`) : ended.score === steps ? "All of it, by heart" : ended.score ? `${ended.score} notes by heart${ended.record ? ", and that’s your best" : ""}` : "It’s gone. That happens"}</h2>
          <p>{doing === "read" ? `${reading.clean} of ${all} were right the first time.` : `${tune.name} has ${steps}.`}</p>
          <Everybody song={saved(tune, doing as Way)} say={say[doing as Way]} />
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => begin(tune, doing as Way)}>Again</Big></Focused><Button size="lg" onClick={free}>Rolls</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{ended ? "" : doing === "read" ? next.map(nameOf).join(" and ") : doing === "heart" ? (turn === "its" ? "Watch and listen." : "Your turn.") : ""}</p>
    </div>
  );
}
