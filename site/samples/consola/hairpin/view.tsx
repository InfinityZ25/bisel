import { Button, celebrate, cn, IconButton, onSize, Segmented, sound, touch } from "bisel";
import { Eye, Flag, Pause, Play as Go, RotateCcw, Route, X, Zap } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { useConsole } from "../console.js";
import { useControls } from "../controls.js";
import { Face } from "../face.js";
import { Big, Hint } from "../front.js";
import { useCalm, useNight } from "../hooks.js";
import { tell, useSave, win } from "../memory.js";
import { friends, players, type PlayerId } from "../people.js";
import { Focused, type GameProps } from "../play.js";
import { BookStyle, Hard, Hearing, Songs } from "../songbook.js";
import css from "./hairpin.css?inline";
import { makeHands } from "./hands.js";
import { REACH } from "./land.js";
import { drive, NAN } from "./lap.js";
import { makePlaying, type Driver, type Now, type Playing, type Result, type View } from "./play.js";
import { LAPS } from "./race.js";
import { lay, planOf, plans, type Plan, type Road, type RoadId } from "./road.js";
import { readTones } from "./tones.js";

/** Everybody who may be on the road. Each has a car in the colour of their face. */
const people = [...players, ...friends].map(({ id, name, face }) => ({ id, name: name.split(" ")[0], face }));
const hues = people.map(({ face }) => face.hue);
/** Who there is to beat, the quickest first. If one of them is who's playing, the last of them comes along. */
const field = [{ id: "nan", skill: 0.865, off: 0, bold: 0.5 }, { id: "olu", skill: 0.82, off: 0.5, bold: 0.6 }, { id: "ines", skill: 0.775, off: -0.5, bold: 0.35 }, { id: "bea", skill: 0.82, off: 0.3, bold: 0.4 }];
const carOf = (id: string): Driver => {
  const coat = people.findIndex((each) => each.id === id);
  return { id, name: people[coat].name, coat };
};
const [first, second, third, fourth] = ["1st", "2nd", "3rd", "4th"];
const places = [first, second, third, fourth];

/** A lap, to the hundredth. */
const lapse = (seconds: number) => `${seconds >= 60 ? `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}` : seconds.toFixed(2)}`;
/** What a watch says while it's running. */
const running = (seconds: number) => {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
};

type Phase = "choose" | "going" | "held" | "over";

/** Three roads that stand on the machine as models, until somebody goes down and drives one. */
export function Hairpin({ sizes, onLeave }: GameProps) {
  const { by, light } = useConsole();
  const save = useSave();
  const calm = useCalm();
  const night = useNight();
  const me = save.who ?? "guest";
  const [phase, setPhase] = useState<Phase>("choose");
  const [plan, setPlan] = useState(plans[0]);
  const [against, setAgainst] = useState(true);
  const [view, setView] = useState<View>("behind");
  const [count, setCount] = useState(0);
  const [place, setPlace] = useState<[place: number, lap: number]>([4, 1]);
  const [flash, setFlash] = useState<{ id: number; text: string; more: string } | null>(null);
  /** Who drives ahead of somebody who's on their own, as a car that can be seen through. */
  const [chased, setChased] = useState<Driver | null>(null);
  const [ended, setEnded] = useState<{ results: Result[]; at: number; best: number; record: boolean } | null>(null);
  const [state, setState] = useState<"waking" | "ready" | "none">("waking");
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const playing = useRef<Playing | null>(null);
  const [hands] = useState(makeHands);
  /** Somebody has gone down to the road. A quick finger is off before the model of that road is even up, and then it isn't wanted any more. */
  const left = useRef(false);
  const still = useRef(calm);
  still.current = calm;
  const best = (id: RoadId) => save.players[me].laps[id] as number | undefined;
  const drivers = useMemo<Driver[]>(() => {
    const rivals = field.filter(({ id }) => id !== me).slice(0, 3).map(({ id, ...hand }) => ({ ...carOf(id), hand }));
    return against ? [...rivals, carOf(me)] : [carOf(me)];
  }, [me, against]);
  const going = phase === "going";

  const on = useRef<{ lap: (time: number, path: number[]) => void; end: (results: Result[], slips: number) => void; picture: (now: Now) => void }>(null!);
  on.current = {
    lap(time, path) {
      const [mine, hers] = [best(plan.id), save.players.nan.laps[plan.id]];
      const record = time < (mine ?? Infinity);
      if (record) tell({ type: "lap", road: plan.id, time, path });
      if (me !== "nan" && time < hers) win("nans");
      setFlash({ id: Date.now(), text: lapse(time), more: record ? (mine ? `${lapse(mine - time)} quicker than before` : "Your first, and so your best") : `${lapse(time - mine!)} behind your best` });
      sound(record ? "good" : "notice", { volume: 0.7 });
      if (record && !against) chase({ ...carOf(me), name: "You" }, path);
    },
    end(results, slips) {
      const at = results.findIndex(({ id }) => id === me);
      const quickest = results[at].best;
      setEnded({ results, at, best: quickest, record: quickest <= (best(plan.id) ?? Infinity) });
      setPhase("over");
      hands.letGo();
      sound(at === 0 ? "level" : "good");
      if (at === 0) {
        win("first");
        celebrate(undefined, { strength: 0.8 });
      }
      if (!slips) win("tidy");
    },
    picture(now) {
      const [root, face] = [hud.current, stage.current];
      if (!root || !face) return;
      const set = (name: string, value: string) => {
        const each = root.querySelector<HTMLElement>(`[data-says="${name}"]`);
        if (each && each.textContent !== value) each.textContent = value;
      };
      set("time", running(now.time));
      set("speed", String(Math.round(now.speed * 3.6)));
      set("wrong", now.wrong ? "The other way round" : "");
      now.dots.forEach(({ x, z }, index) => {
        const dot = root.querySelector(`[data-dot="${index}"]`);
        dot?.setAttribute("transform", `translate(${x.toFixed(1)} ${z.toFixed(1)})`);
        dot?.setAttribute("visibility", "visible");
      });
      now.tags.forEach(({ x, y, clear }, index) => {
        const tag = root.querySelector<HTMLElement>(`[data-tag="${index}"]`);
        if (!tag) return;
        tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        tag.style.opacity = clear.toFixed(2);
      });
      const { steer, brake, push } = now.feet;
      const lever = face.querySelector<HTMLElement>(".hai-lever")!;
      lever.style.transform = `translateX(${(steer * 50).toFixed(1)}%)`;
      face.querySelector("[data-key=brake]")!.toggleAttribute("data-down", brake > 0.3);
      face.querySelector("[data-key=push]")!.toggleAttribute("data-down", push);
      face.querySelector<HTMLElement>(".hai-charge > i")!.style.transform = `scaleX(${now.charge.toFixed(3)})`;
    },
  };

  useEffect(() => {
    const now = (playing.current = makePlaying(canvas.current!, () => still.current, hands.read, {
      onReady: () => setState("ready"),
      onCount(left) {
        setCount(left);
        sound(left ? "count" : "go");
        light()?.rumble(0, left ? 0.3 : 0.8, left ? 60 : 160);
      },
      onPlace: (place, lap) => setPlace([place, lap]),
      onPass: (gained) => sound(gained ? "sparkle" : "tick", { volume: 0.4 }),
      onPicture: (now) => on.current.picture(now),
      onLap: (time, path) => on.current.lap(time, path),
      onEnd: (results, slips) => on.current.end(results, slips),
      onHit(what, hard, side) {
        sound(what === "wall" ? "boom" : "thud", { volume: 0.25 + hard * 0.6, from: side });
        touch(hard > 0.4 ? "thud" : "tick");
        light()?.rumble(0.3 + hard * 0.7, hard, 90 + hard * 160);
      },
    }));
    if (!now) return setState("none");
    return () => now.stop();
  }, [hands, light]);
  // Painted for this hour.
  useEffect(() => playing.current?.paint(readTones(canvas.current!, night, hues)), [night]);
  // The model of the one they're looking at. While they drive it's under them already.
  useEffect(() => {
    if (phase === "choose" && !left.current) playing.current?.show(plan);
  }, [plan, phase]);
  useEffect(() => playing.current?.look(view), [view]);
  // Less movement is seen from further away.
  useEffect(() => setView(calm ? "above" : "behind"), [calm]);
  // As large as the room, and as fine as it's worth: past four million dots nobody sees more, and every card works harder.
  useEffect(() => {
    const element = canvas.current!;
    return onSize([element, card.current].filter((each) => each !== null), () => {
      const { clientWidth: width, clientHeight: height } = element;
      const lies = card.current?.getBoundingClientRect();
      const { left, top } = element.getBoundingClientRect();
      return () => {
        if (!width || !height) return;
        const sharp = Math.min(2, devicePixelRatio, Math.sqrt(4.2e6 / (width * height)));
        const { kind, front, face, unit } = sizes;
        const over = lies && { left: lies.left - left, right: lies.right - left, top: lies.top - top };
        const stand = over && {
          wide: { left: over.right + 24 * unit, right: width - 36 * unit, top: 84 * unit, bottom: front - 20 * unit },
          tall: { left: 14, right: width - 14, top: 150, bottom: over.top - 14 },
          low: { left: 20, right: over.left - 16, top: 104, bottom: front - 8 },
        }[kind];
        playing.current?.fit({ width, height, sharp, foot: face, stand });
      };
    });
  }, [sizes, phase === "choose"]);
  // What was said goes away by itself.
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 2800);
    return () => clearTimeout(timer);
  }, [flash]);

  const chase = (who: Driver, path: number[]) => {
    setChased(who);
    playing.current?.after(path, who.coat);
  };
  const start = (next: Plan) => {
    left.current = true;
    setPlan(next);
    setEnded(null);
    setFlash(null);
    setPlace([drivers.length, 1]);
    setCount(0);
    hands.letGo();
    setPhase("going");
    const [mine, path] = [best(next.id), save.players[me].paths[next.id]];
    playing.current?.start(next, drivers, against);
    if (against) setChased(null);
    else if (mine && path?.length) chase({ ...carOf(me), name: "You" }, path);
    else chase(carOf("nan"), drive(next.id, NAN).path);
  };
  const hold = () => {
    playing.current?.hold();
    hands.letGo();
    setPhase("held");
  };
  const goOn = () => {
    setCount(0);
    setPhase("going");
    playing.current?.goOn();
  };
  const choose = () => {
    left.current = false;
    setPhase("choose");
  };
  const turnView = () => setView((now) => (now === "behind" ? "above" : "behind"));
  const latest = useRef(hold);
  latest.current = hold;

  useControls({
    back: () => (going ? (hold(), true) : false),
    button: (name) => {
      if (name === "menu" && (going || phase === "held")) return (going ? hold : goOn)(), true;
      return false;
    },
    lean: (x) => {
      if (phase !== "choose") return going;
      playing.current?.turn(-x * 0.035);
      if (!x) playing.current?.letGo(0);
      return true;
    },
    // While it's driven a pad is the car's, all but the two that stop it.
    raw: (name, down) => {
      if (!going || name === "b" || name === "menu") return false;
      if (name === "y" && down) turnView();
      return true;
    },
  });

  // The keys and the fingers, only while there's something to drive.
  useEffect(() => {
    if (!going) return;
    const heard = new AbortController();
    const { signal } = heard;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const down = event.type === "keydown";
      if (event.code === "KeyC" && down && !event.repeat) turnView();
      if (event.code === "KeyP" && down && !event.repeat) latest.current();
      // On a button that has been gone to, these two press it.
      if ((event.key === " " || event.key === "Enter") && (event.target as HTMLElement).closest(".hai-top button")) return;
      if (hands.key(event.code, down)) event.preventDefault();
    };
    document.addEventListener("keydown", onKey, { signal });
    document.addEventListener("keyup", onKey, { signal });
    // One finger has the lever, wherever it lies, and others the keys.
    let steering: { id: number; from: number; wide: number } | null = null;
    const lean = (x: number) => {
      const { from, wide } = steering!;
      hands.lean(Math.min(1, Math.max(-1, (x - from) / wide)));
    };
    const root = stage.current!;
    root.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      const target = event.target as HTMLElement;
      const key = target.closest<HTMLElement>("[data-key]")?.dataset.key as "brake" | "push" | undefined;
      event.preventDefault();
      if (key) return hands.hold(event.pointerId, key);
      if (steering) return;
      const groove = target.closest(".hai-groove")?.getBoundingClientRect();
      // In the groove it goes to where the finger is. Anywhere else it's from there that it's turned.
      steering = { id: event.pointerId, from: groove ? groove.left + groove.width / 2 : event.clientX, wide: groove ? groove.width * 0.36 : Math.min(110, innerWidth * 0.16) };
      lean(event.clientX);
    }, { signal });
    addEventListener("pointermove", (event) => {
      if (event.pointerId === steering?.id) lean(event.clientX);
    }, { signal, passive: true });
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(type, (event) => {
        hands.hold(event.pointerId, null);
        if (event.pointerId !== steering?.id) return;
        steering = null;
        hands.lean(null);
      }, { signal });
    addEventListener("blur", hands.letGo, { signal });
    document.addEventListener("visibilitychange", () => document.hidden && latest.current(), { signal });
    root.focus({ preventScroll: true });
    return () => {
      heard.abort();
      hands.letGo();
    };
    // eslint-disable-next-line
  }, [going, hands]);

  // The model can be taken hold of and looked at from every side.
  useEffect(() => {
    if (phase !== "choose") return;
    const heard = new AbortController();
    const { signal } = heard;
    const element = canvas.current!;
    let held: { id: number; x: number; at: number; speed: number } | null = null;
    element.addEventListener("pointerdown", (event) => {
      if (event.button || held) return;
      held = { id: event.pointerId, x: event.clientX, at: event.timeStamp, speed: 0 };
      element.setPointerCapture(event.pointerId);
    }, { signal });
    element.addEventListener("pointermove", (event) => {
      if (event.pointerId !== held?.id) return;
      const by = -(event.clientX - held.x) / 190;
      held = { id: held.id, x: event.clientX, at: event.timeStamp, speed: held.speed * 0.5 + (by / Math.max(4, event.timeStamp - held.at)) * 500 };
      playing.current?.turn(by);
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const)
      element.addEventListener(type, (event) => {
        if (event.pointerId !== held?.id) return;
        playing.current?.letGo(event.timeStamp - held.at > 60 ? 0 : held.speed);
        held = null;
      }, { signal });
    document.addEventListener("keydown", (event) => {
      const way = { KeyQ: -1, KeyE: 1 }[event.code];
      if (!way || event.altKey || event.ctrlKey || event.metaKey) return;
      playing.current?.turn(0);
      playing.current?.letGo(way * 2.6);
    }, { signal });
    return () => heard.abort();
  }, [phase]);

  const [now, lap] = place;
  const out = (label: string, icon: ReactNode, onClick: () => void, word: string) => <span className="flex items-center gap-3"><Hint by={by} on={{ keys: "Esc", pad: "B" }}>{word}</Hint><IconButton label={label} variant="secondary" size="lg" onClick={onClick}>{icon}</IconButton></span>;
  return (
    <>
      <BookStyle />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <canvas ref={canvas} aria-hidden data-phase={phase} data-ready={state === "ready" || undefined} className="hai-road" />

      <div ref={hud} className="hai-hud">
        <header className="con-score hai-top">
          <div className="min-w-0">
            {phase === "choose" ? (
              <><h2 className="con-named">Hairpin</h2><p className="con-of">Three roads, and people you know in the other cars.</p></>
            ) : phase === "over" ? null : (
              <div className="hai-board floating-surface">
                {against && <p className="hai-place">{now}<small>{places[now - 1].slice(1)}</small></p>}
                <div>
                  <p className="hai-time" data-says="time">0:00.0</p>
                  <p>
                    {against ? <>Lap {Math.min(lap, LAPS)} of {LAPS}</> : best(plan.id) ? <>Lap {lap}, best {lapse(best(plan.id)!)}</> : <>Lap {lap}</>}
                    {/* From behind it's on the road, and large. */}
                    {view === "above" && <>, <span data-says="speed" className="hai-speed">0</span> km/h</>}
                  </p>
                </div>
              </div>
            )}
          </div>
          {going ? (
            <div className="hai-right">
              <span className="flex items-center gap-3">
                <Hint by={by} on={{ keys: "C", pad: "Y" }}>{null}</Hint>
                <IconButton label={view === "behind" ? "See it from above" : "See it from behind"} variant="secondary" size="lg" onClick={() => { turnView(); stage.current?.focus({ preventScroll: true }); }}><Eye aria-hidden /></IconButton>
                <Hint by={by} on={{ keys: "Esc", pad: "B" }}>{null}</Hint>
                <IconButton label="Pause" variant="secondary" size="lg" onClick={hold}><Pause aria-hidden /></IconButton>
              </span>
              <Map road={lay(plan)} hues={[...drivers, ...(chased ? [chased] : [])].map(({ coat }) => hues[coat])} me={drivers.length - 1} />
            </div>
          ) : out("Leave the game", <X aria-hidden />, onLeave, "Leave")}
        </header>
        {going && (
          <div aria-hidden className="hai-tags">
            {(chased ? [chased] : drivers.slice(0, -1)).map(({ id, name, coat }, index) => <span key={id} data-tag={index} style={{ opacity: 0 }}><b style={{ "--hue": hues[coat] } as CSSProperties}><Face look={people[coat].face} size={24} />{name}</b></span>)}
          </div>
        )}
        {going && count > 0 && <p aria-hidden className="con-counting"><b key={count}>{count}</b></p>}
        {going && <p className="hai-wrong" data-says="wrong" />}
        {flash && going && <p key={flash.id} className="hai-flash floating-surface"><b>{flash.text}</b><span>{flash.more}</span></p>}
      </div>

      <div ref={stage} role="group" tabIndex={-1} aria-label={`${plan.name}. The arrows drive, Space lets the battery out`} data-going={going || undefined} data-ring-none inert={!going} className="hai-stage">
        <div className="hai-face">
          <button type="button" tabIndex={-1} data-key="brake" data-ring-none data-sound="none" className="hai-key raised"><span>Brake</span>{by !== "finger" && <kbd aria-hidden>{by === "pad" ? "LT" : "↓"}</kbd>}</button>
          <div aria-hidden className="hai-groove"><span className="hai-ticks" /><span className="hai-lever"><i /></span></div>
          <button type="button" tabIndex={-1} data-key="push" data-ring-none data-sound="none" className="hai-key raised">
            <span><Zap aria-hidden className="fill-current" />Push</span>{by !== "finger" && <kbd aria-hidden>{by === "pad" ? "A" : "Space"}</kbd>}
            <span aria-hidden className="hai-charge"><i /></span>
          </button>
        </div>
      </div>

      {phase === "choose" && state !== "none" && (
        <div ref={card} className="con-book hai-book floating-surface">
          <Focused key="roads">
            <Songs
              label="Roads"
              at={plan.id}
              pages={plans.map((each) => ({ id: each.id, name: each.name, about: <><Hard much={each.hard} />, {(lay(each).long / 1000).toFixed(1)} km</>, best: best(each.id) ? lapse(best(each.id)!) : undefined }))}
              onAt={(id) => setPlan(planOf(id)!)}
              onChoose={(id) => start(planOf(id)!)}
            />
          </Focused>
          <Segmented full label="Who’s there" value={against ? "race" : "alone"} onValueChange={(value) => setAgainst(value === "race")} options={[{ value: "race", label: "Four cars" }, { value: "alone", label: "On your own" }]} className="hai-who" />
          <Hearing without="Silent, and no slower for it." />
        </div>
      )}
      {state === "none" && (
        <div role="alert" className="con-over-card con-asked floating-surface">
          <h2>There’s no road here</h2>
          <p>It’s drawn by the graphics card, and this browser won’t let anybody near it. Every other cartridge works without.</p>
          <div className="con-again mt-4"><Focused><Big onClick={onLeave}>Back to the shelf</Big></Focused></div>
        </div>
      )}
      {phase === "held" && (
        <div role="dialog" aria-label="Stopped" className="con-over-card con-asked floating-surface">
          <h2>{plan.name}</h2>
          <p>It waits. You’ll be counted back in.</p>
          {!against && <Laps road={plan.id} me={me} />}
          <Hearing without="The sound is off." />
          <div className="con-asked-keys">
            <Focused><Big icon={<Go aria-hidden className="fill-current" />} onClick={goOn}>Carry on</Big></Focused>
            <Button size="lg" icon={<RotateCcw aria-hidden />} onClick={() => start(plan)}>Again</Button>
            <Button size="lg" icon={<Route aria-hidden />} onClick={choose}>Roads</Button>
          </div>
        </div>
      )}
      {phase === "over" && ended && (
        <div role="dialog" aria-label="That’s the race" className="con-over-card con-asked hai-over floating-surface">
          <h2>{ended.at === 0 ? "First over the line" : `${["", "Second", "Third", "Fourth"][ended.at]}, ${(ended.results[ended.at].time - ended.results[0].time).toFixed(1)} behind ${ended.results[0].name}`}</h2>
          <p>Your quickest lap was {lapse(ended.best)}{ended.record ? ", and you’ve never done a quicker one" : `. Your best is ${lapse(best(plan.id)!)}`}.</p>
          <ol>{ended.results.map(({ id, name, time }, index) => <li key={id} data-me={id === me || undefined}><span><Flag aria-hidden className={cn("me-2 inline size-4 align-[-2px]", index && "invisible")} />{name}</span><span className="tabular-nums">{index ? `+${(time - ended.results[0].time).toFixed(1)}` : running(time)}</span></li>)}</ol>
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => start(plan)}>Again</Big></Focused><Button size="lg" onClick={choose}>Roads</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{phase === "over" && ended ? `${places[ended.at]} of ${ended.results.length}.` : going ? (against ? `${places[now - 1]}, lap ${Math.min(lap, LAPS)} of ${LAPS}.` : `Lap ${lap}.`) + (flash ? ` ${flash.text}, ${flash.more}.` : "") : ""}</p>
    </>
  );
}

/** Everybody's quickest lap of a road, the quickest first. */
function Laps({ road, me }: { road: RoadId; me: PlayerId }) {
  const save = useSave();
  const all = players.map(({ id, name }) => ({ id, name, time: save.players[id].laps[road] ?? Infinity })).sort((a, b) => a.time - b.time);
  return <ol className="hai-laps">{all.map(({ id, name, time }) => <li key={id} data-me={id === me || undefined}><span>{name}</span><span className="tabular-nums">{time < Infinity ? lapse(time) : "nothing yet"}</span></li>)}</ol>;
}

/** The road from above, and a dot for everybody on it. The largest is you. */
function Map({ road, hues, me }: { road: Road; hues: number[]; me: number }) {
  const path = useMemo(() => {
    const all = Array.from({ length: Math.ceil(road.count / 5) }, (_, index) => `${road.x[index * 5].toFixed(0)} ${road.z[index * 5].toFixed(0)}`);
    return `M${all.join("L")}Z`;
  }, [road]);
  const [far, across] = [REACH * 0.92, [-road.across[0], road.ahead[0]]];
  return (
    <svg aria-hidden viewBox={`${-far} ${-far} ${far * 2} ${far * 2}`} className="hai-map">
      <path d={path} className="hai-map-edge" />
      <path d={path} className="hai-map-road" />
      <path d={`M${road.x[0] - across[0] * 24} ${road.z[0] - across[1] * 24}L${road.x[0] + across[0] * 24} ${road.z[0] + across[1] * 24}`} className="hai-map-line" />
      {/* Yours last, so that it's over the others. */}
      {[...hues.keys()].sort((a, b) => Number(a === me) - Number(b === me)).map((index) => <circle key={index} data-dot={index} visibility="hidden" r={index === me ? 24 : 18} style={{ "--hue": hues[index] } as CSSProperties} className="hai-dot" />)}
    </svg>
  );
}
