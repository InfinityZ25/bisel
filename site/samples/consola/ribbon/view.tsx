import { Button, burst, celebrate, refuse, sound, touch } from "bisel";
import { Mail, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { useConsole } from "../console.js";
import { useControls } from "../controls.js";
import { Face } from "../face.js";
import { Big } from "../front.js";
import { useBeforePaint, useCalm } from "../hooks.js";
import { onWay } from "../light.js";
import { tell, useSave, win } from "../memory.js";
import { friends, players } from "../people.js";
import { Focused, Score, type GameProps } from "../play.js";
import { BookStyle, Everybody, Hard, Hearing, Songs } from "../songbook.js";
import { beside, isCapital, keyFor, nameOf, rowsFor } from "./keys.js";
import { letterOf, levelOf, levels, textOf, WIDE, type Level } from "./letters.js";
import { Hammers, Keys, Roller, Sheet } from "./machine.js";
import css from "./ribbon.css?inline";
import { clack, readied } from "./sound.js";
import { begin, farOf, isFor, placeOf, rings, rivalOf, shareOf, speedOf, STAYS, strike, type Rival, type Typing } from "./typing.js";

const people = [...players, ...friends].map(({ id, name, face }) => ({ id, name: name.split(" ")[0], face }));
const someone = (id: string) => people.find((each) => each.id === id)!;
const saved = (level: Level) => `ribbon/${level.id}`;
/** Where the paper is looked at from when nobody types on it: its middle. */
const MIDDLE = WIDE / 2;

type Phase = "choose" | "going" | "over";
type Ended = { speed: number; share: number; record: boolean; /** By how many letters they were done first, or weren't. */ ahead: number; rival: Rival };

/** A typewriter with a letter in it, in pencil. Somebody a little quicker has the same one. */
export function Ribbon({ sizes, room, onLeave }: GameProps) {
  const { by, light } = useConsole();
  const save = useSave();
  const calm = useCalm();
  const me = save.who ?? "guest";
  const [phase, setPhase] = useState<Phase>("choose");
  const [level, setLevel] = useState(levels[0]);
  // Not the same one every evening. This one is counted as it opens, a moment before or after, and once a letter is begun it's that one.
  const [begun, setBegun] = useState<number | null>(null);
  const turn = begun ?? Math.max(0, (save.players[me].played.ribbon?.times ?? 0) - 1);
  const [rival, setRival] = useState<Rival>({ id: "teo", pace: 0 });
  const [ended, setEnded] = useState<Ended | null>(null);
  /** The line they're on, for whoever has it read to them. */
  const [line, setLine] = useState(0);
  const [missed, setMissed] = useState("");
  const [rows, setRows] = useState(rowsFor);
  const [at, setAt] = useState("f");
  const lines = letterOf(level, turn);
  const text = useMemo(() => textOf(lines), [lines]);
  const root = useRef<HTMLDivElement>(null);
  const typing = useRef<Typing>(begin());
  const best = (each: Level) => save.players[me].songs[saved(each)] ?? 0;
  const going = phase === "going";

  const one = <T extends HTMLElement>(what: string) => root.current!.querySelector<T>(what)!;
  const keyOf = (key: string) => root.current!.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);

  /** Puts the paper where the next letter goes, and the light on its key. */
  const place = (back = false) => {
    const { at } = typing.current;
    const { line, along } = placeOf(text, at);
    // All of it is seen while it's chosen and when it's done. In between it's the line they're on.
    const up = going && at < text.length ? line : lines.length - 0.2;
    const [carriage, paper] = [one(".rib-carriage"), one(".rib-paper")];
    carriage.toggleAttribute("data-back", back);
    carriage.style.transform = up === line ? `scale(1) translateX(${-along}ch)` : `scale(var(--off)) translateX(${-MIDDLE}ch)`;
    paper.style.transform = `translateY(calc(var(--pitch) * ${-up}))`;
    for (const each of root.current!.querySelectorAll<HTMLElement>(".rib-spool > i")) each.style.transform = `rotate(${at * 11}deg)`;
    for (const each of root.current!.querySelectorAll("[data-next]")) each.removeAttribute("data-next");
    if (up !== line) return;
    keyOf(keyFor(text[at]))?.setAttribute("data-next", "");
    if (isCapital(text[at])) for (const each of root.current!.querySelectorAll("[data-shift]")) each.setAttribute("data-next", "");
  };
  /** How they stand. The other goes on by itself for as long as time counts, and then waits. */
  const race = () => {
    const { at, seconds, last } = typing.current;
    one('[data-says="speed"]').textContent = String(speedOf(typing.current));
    one('[data-runs="me"]').style.transform = `translateX(${(at / text.length) * 100}%)`;
    const other = one('[data-runs="other"]');
    for (const each of other.getAnimations()) each.cancel();
    const there = (after: number) => `translateX(${(farOf(rival.pace, seconds + after, text.length) * 100).toFixed(2)}%)`;
    other.style.transform = last === null ? "none" : there(0);
    if (last === null || at === text.length) return;
    // Once for each key, and not once for each picture.
    if (calm) other.style.transform = there(STAYS);
    else other.animate([{ transform: there(0) }, { transform: there(STAYS) }], { duration: STAYS * 1000, fill: "forwards" });
  };
  // A letter that has just been put in, or taken out half done.
  useBeforePaint(() => {
    if (phase === "over") return;
    typing.current = begin();
    for (const each of root.current!.querySelectorAll(".rib-line > *")) for (const mark of ["data-on", "data-slip"]) each.removeAttribute(mark);
    place();
    if (going) race();
    // eslint-disable-next-line
  }, [text, phase]);
  // Whoever has another keyboard finds this one laid out as theirs is.
  useEffect(() => {
    const { keyboard } = navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } };
    let gone = false;
    keyboard?.getLayoutMap?.().then((map) => gone || setRows(rowsFor((code) => map.get(code))), () => {});
    return () => void (gone = true);
  }, []);
  useEffect(() => {
    if (going) place();
    // eslint-disable-next-line
  }, [rows]);

  const start = (next: Level, again = false) => {
    readied();
    const others = Object.fromEntries(players.map(({ id }) => [id, save.players[id].songs[saved(next)] ?? 0]));
    setRival(rivalOf(me, best(next), { ...next.friends, ...others }));
    setLevel(next);
    setBegun(turn + Number(again));
    setEnded(null);
    setMissed("");
    setLine(0);
    setPhase("going");
    clack("feed");
  };
  const choose = () => {
    setEnded(null);
    setPhase("choose");
    light()?.dim(false);
  };
  // There was a list with the light on it, and now there are keys.
  useEffect(() => {
    if (!going) return;
    const first = keyFor(text[0]);
    setAt(first);
    light()?.put(keyOf(first));
    // eslint-disable-next-line
  }, [going, text, light]);

  const swing = (key: string) => {
    if (calm) return;
    const hammer = root.current!.querySelector(`[data-hammer="${CSS.escape(key)}"]`);
    // It's there with the key, and falls back in its own time.
    const lies = (much: number) => `rotate(var(--at)) translateY(var(--reach)) scaleY(${much})`;
    hammer?.animate([{ transform: lies(-0.8) }, { transform: lies(-1), offset: 0.2 }, { transform: lies(0.5) }], { duration: 150, easing: "ease-in" });
    one(".rib-tape").animate([{ transform: "translateY(-60%)" }, { transform: "translateY(-60%)", offset: 0.3 }, { transform: "none" }], { duration: 130 });
  };
  const finish = () => {
    const { at, seconds, slipped } = typing.current;
    const [speed, share] = [speedOf(typing.current), shareOf(typing.current)];
    const record = speed > best(level);
    const ahead = Math.round(at - farOf(rival.pace, seconds, text.length) * text.length);
    if (record) tell({ type: "song", song: saved(level), score: speed });
    win("sealed");
    if (!slipped.length) win("spotless");
    if (speed >= 60) win("sixty");
    setEnded({ speed, share, record, ahead, rival });
    setPhase("over");
    light()?.dim(false);
    clack("feed", { after: 0.3 });
    if (record && ahead > 0) celebrate(undefined, { strength: 0.6 });
    else sound("good", { volume: 0.7, delay: 500 });
  };
  /** A key goes down, whatever it's pressed with. `easy` when that has no way to hold another. */
  const type = (char: string, moment: number, easy: boolean) => {
    const before = typing.current;
    if (!going || before.at >= text.length) return;
    const { typing: next, how } = strike(before, text, char, moment, easy);
    typing.current = next;
    const key = keyFor(char);
    const side = ((keyOf(key)?.offsetLeft ?? 0) / (one(".rib-keys").offsetWidth || 1)) * 2 - 1;
    const { line, along } = placeOf(text, before.at);
    const printed = root.current!.querySelectorAll(".rib-line")[line]?.children[along];
    if (how === "wrong") {
      printed?.setAttribute("data-slip", "");
      swing(key);
      swing(keyFor(text[before.at]));
      refuse(one(".rib-body"));
      clack("jam", { side });
      touch("bad");
      light()?.rumble(0.5, 0, 70);
      setMissed(nameOf(keyFor(text[before.at])));
      race();
      return;
    }
    printed?.setAttribute("data-on", "");
    if (missed) setMissed("");
    if (how === "return") {
      clack("back");
      light()?.rumble(0.5, 0.2, 180);
      const whole = lines.slice(0, line).join("\n").length + Number(line > 0);
      // A line without a slip is worth a few sparks.
      if (!next.slipped.some((each) => each >= whole)) burst(one(".rib-now"), { count: 10, power: 0.35, angle: -90, spread: 130 });
      setLine(line + 1);
    } else {
      swing(key);
      clack(char === " " ? "space" : "key", { side });
      light()?.rumble(0, 0.25, 20);
    }
    if (rings(text, next.at)) {
      clack("bell", { after: 0.05, side: 1 });
      if (!calm) one(".rib-bell").animate([0, 1, -0.85, 0.6, -0.35, 0.15, 0].map((far) => ({ transform: `translateX(${far * 9}%) scale(${1 + Math.abs(far) * 0.08})` })), { duration: 480, easing: "ease-out" });
    }
    place(how === "return");
    race();
    if (how === "done") finish();
  };

  // Whoever is still typing when it's over hasn't chosen anything by that: a space more, or a last new line.
  useEffect(() => {
    if (phase !== "over") return;
    const until = performance.now() + 700;
    const heard = new AbortController();
    const hear = (event: KeyboardEvent) => {
      if (event.timeStamp > until || (event.key !== " " && event.key !== "Enter")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    for (const type of ["keydown", "keyup"] as const) addEventListener(type, hear, { capture: true, signal: heard.signal });
    return () => heard.abort();
  }, [phase]);

  const latest = useRef(type);
  useEffect(() => {
    latest.current = type;
  });
  useControls({
    back: () => (phase === "choose" ? false : (choose(), true)),
    raw: (name, down, moment) => {
      if (name !== "a" || !going) return false;
      const { activeElement } = document;
      const key = activeElement instanceof HTMLElement && root.current!.contains(activeElement) ? activeElement.dataset.key : undefined;
      if (!key) return false;
      activeElement!.toggleAttribute("data-down", down);
      if (down) type(key, moment, true);
      return true;
    },
  });

  // The keys of a keyboard, and the fingers.
  useEffect(() => {
    if (!going) return;
    const heard = new AbortController();
    const { signal } = heard;
    const own = one(".rib-keys");
    /** Which one each key of the keyboard has down, and each finger. */
    const [held, fingers] = [new Map<string, HTMLElement | null>(), new Map<number, HTMLElement>()];
    const down = (key: HTMLElement | null) => key?.setAttribute("data-down", "");
    const up = (key: HTMLElement | null | undefined) => key?.removeAttribute("data-down");
    const shifts = own.querySelectorAll("[data-shift]");
    /** An accent that waits for its letter. On some keyboards that's the only way to an apostrophe. */
    let waits = false;
    document.addEventListener("keydown", (event) => {
      if (event.key === "Shift") for (const each of shifts) each.setAttribute("data-down", "");
      if ((event.altKey || event.ctrlKey || event.metaKey) && !event.getModifierState("AltGraph")) return;
      const { key } = event;
      // Whoever has gone to the way out means that, and not the paper.
      if ((key === " " || key === "Enter") && (event.target as HTMLElement).closest("button:not([data-key])")) return;
      let char = key === "Enter" ? "\n" : [...key].length === 1 ? key : null;
      if (key === "Dead") {
        char = isFor("’", textAt()) ? "’" : null;
        waits = true;
      } else if (waits && key !== "Shift") {
        char ??= [...key].length === 2 ? [...key][1] : null;
        waits = false;
      }
      if (char === null) return;
      event.preventDefault();
      if (event.repeat) return;
      const pressed = keyOf(keyFor(char));
      held.set(event.code, pressed);
      down(pressed);
      // Whoever types looks at the paper, and not for a light that runs along behind.
      light()?.dim(true);
      latest.current(char, event.timeStamp, event.getModifierState("CapsLock"));
    }, { signal });
    const textAt = () => text[typing.current.at] ?? "";
    document.addEventListener("keyup", (event) => {
      if (event.key === "Shift") for (const each of shifts) each.removeAttribute("data-down");
      if (!held.has(event.code)) return;
      event.preventDefault();
      up(held.get(event.code));
      held.delete(event.code);
    }, { signal });
    own.addEventListener("pointerdown", (event) => {
      const key = (event.target as Element).closest<HTMLElement>("[data-key]");
      if (event.button || !key) return;
      // The light stays with whoever steers by it: a finger only types.
      event.preventDefault();
      fingers.set(event.pointerId, key);
      down(key);
      touch("tap");
      latest.current(key.dataset.key!, event.timeStamp, true);
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(type, (event) => {
        up(fingers.get(event.pointerId));
        fingers.delete(event.pointerId);
      }, { signal });
    // Pressed by something that has neither, such as a voice.
    own.addEventListener("click", (event) => {
      const key = (event.target as Element).closest<HTMLElement>("[data-key]");
      if (key && !event.detail && !(event as PointerEvent).pointerType) latest.current(key.dataset.key!, event.timeStamp, true);
    }, { signal });
    const none = () => {
      for (const each of own.querySelectorAll("[data-down]")) up(each as HTMLElement);
      held.clear();
      fingers.clear();
    };
    addEventListener("blur", none, { signal });
    const off = onWay(own, (way) => {
      const from = (document.activeElement as HTMLElement | null)?.dataset.key;
      if (!from) return false;
      light()?.dim(false);
      const to = beside(rows, from, way);
      if (to === null) return way === "up" ? false : "edge";
      setAt(to);
      keyOf(to)?.focus({ preventScroll: true });
      return true;
    });
    return () => (heard.abort(), off(), none(), light()?.dim(false));
    // eslint-disable-next-line
  }, [going, text, rows, light]);

  const [mine, other] = [someone(me), someone(rival.id)];
  // It comes as near as there's room for: beside a list that isn't very near, and on a tablet that's held up it's a good deal.
  const nearer = sizes.kind === "wide" ? Math.max(1, Math.min((room - 24) / 724, (sizes.front + sizes.face) / 756) / sizes.unit) : 1;
  const own = rival.id === me;
  return (
    <div ref={root} data-phase={phase} data-by={by} className="rib">
      <BookStyle />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="rib-stand" style={{ ...(going && nearer > 1 && { "--u": `${sizes.unit * nearer}px` }), "--from": going ? 1 / nearer : nearer } as CSSProperties}>
        <div className="rib-carriage">
          <Roller />
          <div className="rib-feed"><div key={`${level.id} ${turn}`} className="rib-paper"><Sheet lines={lines} /></div><i aria-hidden className="rib-curl" /></div>
        </div>
        <div className="rib-body">
          <div aria-hidden className="rib-basket" />
          <div aria-hidden className="rib-spool"><i /></div>
          <div aria-hidden className="rib-spool"><i /></div>
          <p aria-hidden className="rib-plate">Ribbon</p>
          <i aria-hidden className="rib-bell" />
          <div role="application" aria-label="Typewriter. Type what’s on the paper" aria-describedby="rib-letter" inert={!going} className="rib-keys">
            <Keys rows={rows} at={at} />
          </div>
        </div>
        <div aria-hidden className="rib-strikes">
          <i className="rib-now" />
          <svg viewBox="-140 0 280 60" className="rib-tape"><path d="M-130 38-24 4H24L130 38V50L24 16H-24L-130 50Z" /><path d="M-130 38-24 4H24L130 38V44L24 10H-24L-130 44Z" /><circle cx="-130" cy="44" r="8" /><circle cx="130" cy="44" r="8" /></svg>
          <Hammers rows={rows} />
          <i className="rib-fork" />
        </div>
      </div>

      {phase === "choose" ? (
        <Score onLeave={onLeave}><h2 className="con-named">Ribbon</h2><p className="con-of">A letter to write, and somebody who’s a little quicker.</p></Score>
      ) : (
        <Score onLeave={choose} word="Letters" label="Back to the letters" icon={going ? <X aria-hidden /> : <Mail aria-hidden />}>
          {going && (
            <div className="rib-board floating-surface">
              <p><b data-says="speed" className="rib-speed">0</b> words a minute</p>
              <div className="rib-race">
                <i data-runs="other"><Face look={other.face} gaze={-1} className={own ? "rib-before" : undefined} /></i>
                <i data-runs="me"><Face look={mine.face} gaze={1} /></i>
              </div>
              <p className="rib-after">{own ? `You, at your best: ${rival.pace}` : `${other.name} does ${rival.pace}`}</p>
            </div>
          )}
        </Score>
      )}

      {phase === "choose" && (
        <div className="con-book rib-book floating-surface">
          <Focused>
            <Songs
              label="Letters"
              at={level.id}
              pages={levels.map((each) => ({ id: each.id, name: each.name, about: <><Hard much={each.hard} />, {each.takes}</>, best: best(each) ? `${best(each)} a minute` : undefined }))}
              onAt={(id) => setLevel(levelOf(id)!)}
              onChoose={(id) => start(levelOf(id)!)}
            />
          </Focused>
          <Hearing without="It’s half the fun of one of these." />
        </div>
      )}
      {phase === "over" && ended && (
        <div role="dialog" aria-label="That’s the letter" className="con-over-card con-asked rib-over floating-surface">
          <h2>{ended.speed} words a minute{ended.record ? ", and that’s your best" : ""}</h2>
          <p>{ended.share === 100 ? "Not one wrong key." : `${ended.share}% right the first time.`} {told(ended, own, other.name)}</p>
          <Everybody song={saved(level)} say={(score) => `${score} a minute`} />
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => start(level, true)}>Another</Big></Focused><Button size="lg" onClick={choose}>Letters</Button></div>
        </div>
      )}
      <p id="rib-letter" className="sr-only">{lines.join(" ")}</p>
      <p role="status" className="sr-only">{!going ? "" : missed ? `Not that one. ${missed}.` : lines[line]}</p>
    </div>
  );
}

/** How it went between the two of them. */
function told({ ahead, rival: { pace } }: Ended, own: boolean, name: string) {
  const letters = `${Math.abs(ahead)} ${Math.abs(ahead) === 1 ? "letter" : "letters"}`;
  if (own) return ahead > 0 ? "" : `Your best is still ${pace}.`;
  if (ahead > 0) return `You were done ${letters} before ${name}.`;
  return ahead === 0 ? `You and ${name} were done together.` : `${name} was done before you.`;
}
