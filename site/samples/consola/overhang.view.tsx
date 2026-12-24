import { Button, burst, celebrate, createSpring, onSize, shakeScreen, sound, touch } from "bisel";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useConsole } from "./console.js";
import { Big, Hint } from "./front.js";
import { tell, useSave, win } from "./memory.js";
import { drop, isRight, pass, raise, scoreOf, type Tower } from "./overhang.js";
import { drawTower, type View } from "./overhang.draw.js";
import { players } from "./people.js";
import { Score } from "./play.js";

/**
 * A tower on top of the machine. Let go when it's over the one below. The
 * machine plays it too, when nobody's there. Whoever comes along then has the
 * tower as it stands, and goes on with it.
 */
export function Overhang({ itself, onLeave }: { itself: boolean; onLeave: () => void }) {
  const { light, by } = useConsole();
  const save = useSave();
  const canvas = useRef<HTMLCanvasElement>(null);
  const tower = useRef<Tower>(raise());
  const [score, setScore] = useState(0);
  const [state, setState] = useState<"ready" | "going" | "over">("ready");
  const [record, setRecord] = useState(false);
  /** So many of them the machine put there. */
  const [lent, setLent] = useState(0);
  const best = save.players[save.who ?? "guest"].high;
  const view = useRef<View>({ width: 0, height: 0, foot: 0, low: 0, unit: 1, up: 0, sink: 0, dark: true, hue: 212 });
  const goes = useRef<() => void>(() => {});
  const running = state !== "over";
  // What the loop asks, whoever is playing by now.
  const plays = useRef<{ itself: boolean; letGo: () => void; again: () => void }>(null);
  useEffect(() => {
    plays.current = { itself, letGo, again };
  });

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const main = element.closest<HTMLElement>(".consola")!;
    // The machine it stands on goes down as it goes up.
    const machine = main.querySelector<HTMLElement>(".con-home > .con-lower");
    const now = view.current;
    let frame = 0;
    let last = 0;
    const up = createSpring(0, (value) => (now.up = value), 0.05);
    const sink = createSpring(0, (value) => (now.sink = value), 0.02);
    const draw = () => {
      drawTower(context, tower.current, now);
      if (machine) machine.style.transform = now.up ? `translateY(${now.up.toFixed(1)}px)` : "";
    };
    const tick = (time: number) => {
      const seconds = last ? Math.min(0.05, (time - last) / 1000) : 0;
      last = time;
      tower.current = pass(tower.current, seconds);
      if (plays.current?.itself && isRight(tower.current)) plays.current.letGo();
      const { over, offcuts, slabs } = tower.current;
      // The machine goes down first, out of the way, and then with every storey that would reach too high.
      const rise = now.low + Math.max(0, (slabs.length + 1.5) * 34 * now.unit - (now.foot + now.low) * 0.52);
      if (up.target !== rise) up.to(rise, { response: 0.7 });
      draw();
      frame = !over || offcuts.length || Math.abs(up.value - up.target) > 0.5 || Math.abs(sink.value) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    goes.current = () => {
      last = 0;
      frame ||= requestAnimationFrame(tick);
    };
    const stop = onSize([element], () => {
      const { clientWidth: width, clientHeight: height } = element;
      const style = getComputedStyle(element);
      const unit = parseFloat(getComputedStyle(main).getPropertyValue("--u")) || 1;
      const [front, face] = ["--front", "--machine"].map((name) => parseFloat(getComputedStyle(main).getPropertyValue(name)) || 0);
      return () => {
        const sharp = Math.min(2, devicePixelRatio);
        Object.assign(element, { width: Math.round(width * sharp), height: Math.round(height * sharp) });
        context.setTransform(sharp, 0, 0, sharp, 0, 0);
        Object.assign(now, { width, height, foot: front - 15 * unit, low: Math.max(0, face - 70), unit: Math.min(unit, width / 560), dark: style.color.includes("255"), hue: Number(style.getPropertyValue("--bisel-hue")) || 212 });
        draw();
      };
    });
    land.current = (much) => sink.to(0, { response: 0.22, damping: 0.4, velocity: much });
    goes.current();
    return () => {
      cancelAnimationFrame(frame);
      up.stop();
      sink.stop();
      stop();
      if (machine) machine.style.transform = "";
    };
  }, []);
  const land = useRef<(much: number) => void>(() => {});

  const again = useCallback(() => {
    tower.current = raise();
    setScore(0);
    setLent(0);
    setRecord(false);
    setState("ready");
    goes.current();
    sound("go", { volume: 0.5 });
  }, []);
  const letGo = () => {
    if (tower.current.over) return;
    const { tower: next, how, lost } = drop(tower.current);
    tower.current = next;
    const high = scoreOf(next);
    setScore(high);
    if (itself) {
      setLent(high);
      return land.current(60);
    }
    if (how === "missed") {
      setState("over");
      sound("bad", { volume: 0.6 });
      sound("boom", { volume: 0.4, delay: 0.12 });
      shakeScreen({ strength: 0.4 });
      touch("bad");
      light()?.rumble(1, 0.5, 260);
      // One that was begun by the machine is nobody's best.
      const beaten = high > best && !lent;
      setRecord(beaten);
      if (beaten) {
        if (high >= 5) celebrate(undefined, { strength: 0.6 });
        tell({ type: "score", score: high, tower: next.slabs.map(({ x, width }) => [Number(x.toFixed(3)), Number(width.toFixed(3))]) });
      }
      return;
    }
    setState("going");
    if (how === "straight") {
      sound("count", { volume: 0.7, pitch: Math.min(14, next.straight * 2) });
      touch("good");
      light()?.rumble(0, 0.7, 50);
      const { width, foot, unit, up } = view.current;
      const box = canvas.current!.getBoundingClientRect();
      if (next.straight >= 2) burst({ x: box.x + width / 2 + next.slabs[next.slabs.length - 1].x * 330 * unit, y: box.y + foot + up - next.slabs.length * 34 * unit }, { count: 8 + next.straight * 3, power: 0.4 });
    } else {
      sound("thud", { volume: 0.35 + lost * 0.6, pitch: 4 - lost * 6 });
      touch("thud");
      light()?.rumble(0.4 + lost * 0.6, 0, 60);
    }
    land.current(60 + lost * 120);
    if (high - lent >= 10) win("ten");
    if (Math.min(next.straight, high - lent) >= 5) win("straight");
  };
  const highs = players.map(({ id, name }) => ({ id, name, high: save.players[id].high })).sort((a, b) => b.high - a.high);
  return (
    <>
      <canvas ref={canvas} aria-hidden className="con-tall" />
      {running && !itself && (
        <button
          type="button"
          autoFocus
          data-first
          data-ring-none
          data-sound="none"
          aria-label={`Let it go. ${score} high`}
          onPointerDown={(event) => event.button === 0 && letGo()}
          onKeyDown={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            // A click would come with the key's way up, and by then it's too late.
            event.preventDefault();
            if (!event.repeat) letGo();
          }}
          className="con-drop"
        />
      )}
      <Score onLeave={onLeave}>
        <p className="con-high">{score}</p>
        <p className="con-of">{itself ? "The machine, on its own" : lent && score === lent ? "It’s yours. Go on from here" : score > highs[0].high && !lent ? "Nobody has ever been here" : best ? `Your best is ${best}. ${highs[0].name} has ${highs[0].high}` : `${highs[0].name} has ${highs[0].high}`}</p>
      </Score>
      {state === "ready" && !itself && <p className="con-how">{by === "finger" ? "Touch anywhere when it’s over the one below" : <><Hint by={by} on={{ keys: "Space", pad: "A" }}>when it’s over the one below</Hint></>}</p>}
      {state === "over" && (
        <div role="dialog" aria-label="That’s it" className="con-over-card floating-surface">
          <h2>{record ? `${score} high, and that’s your best` : score === 0 ? "Straight past it" : `${score} high`}</h2>
          {lent > 0 && <p>{lent === score ? "All of them the machine’s" : `${lent} of them the machine’s`}, so it isn’t counted.</p>}
          <ol>{highs.map(({ id, name, high }) => <li key={id} data-me={id === save.who || undefined}><span>{name}</span><span className="tabular-nums">{high || "nothing yet"}</span></li>)}</ol>
          <div className="flex gap-2"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={again}>Again</Big></Focused><Button size="lg" onClick={onLeave}>Leave</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{state === "over" ? `Missed. ${score} high.` : ""}</p>
    </>
  );
}

/** The light goes to it as it appears. */
function Focused({ children }: { children: React.ReactNode }) {
  const { light } = useConsole();
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => light()?.put(root.current?.querySelector("button")), [light]);
  return <span ref={root} className="contents">{children}</span>;
}
