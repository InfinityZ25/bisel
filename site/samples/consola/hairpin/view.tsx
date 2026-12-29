import { Button, celebrate, cn, IconButton, onSize, Segmented, sound, touch } from "@bisel/react";
import { Eye, Flag, Pause, Play as Go, RotateCcw, Route, X, Zap } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { PadKey, lastPad, usePads } from "../../../parts/pad/pad.js";
import { useConsole } from "../console.js";
import { useControls } from "../controls.js";
import { Face } from "../face.js";
import { Big, Hint } from "../front.js";
import { useCalm, useFinger, useNight } from "../hooks.js";
import { tell, useSave, win } from "../memory.js";
import { players, playerOf, type PlayerId } from "../people.js";
import { Focused, type GameProps } from "../play.js";
import { BookStyle, Hard, Hearing, Songs } from "../songbook.js";
import { Draws, Garage } from "./garage.js";
import css from "./hairpin.css?inline";
import { makeHands, type Hands } from "./hands.js";
import { REACH } from "./land.js";
import { drive, NAN } from "./lap.js";
import { shapeOf, type Shape } from "./panes.js";
import { makePlaying, type Driver, type Now, type Playing, type Result, type View } from "./play.js";
import { LAPS } from "./race.js";
import { nextRide, rideOf, type RideId } from "./rides.js";
import { lay, planOf, plans, type Plan, type Road, type RoadId } from "./road.js";
import { devicesOf, hand, MOST, other, settle, sit, stand, type Seat } from "./seats.js";
import { Panes, Pressed, Sofa, type Stood } from "./together.js";
import { readTones } from "./tones.js";
import { carOf, coatOf, hues, lapse, people, places, rivals, running } from "./who.js";

/** Three others, nobody, or whoever sits beside you and as many others as there are cars left. */
type Mode = "race" | "alone" | "together";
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
  const [mode, setMode] = useState<Mode>("race");
  const against = mode !== "alone";
  const [count, setCount] = useState(0);
  /** How it is for everybody who's playing. It's nearly always one. */
  const [stood, setStood] = useState<Stood[]>([]);
  const change = (seat: number, next: (now: Stood) => Partial<Stood>) => setStood((all) => all.map((each, index) => (index === seat ? { ...each, ...next(each) } : each)));
  /** Who drives ahead of somebody who's on their own, as a car that can be seen through. */
  const [chased, setChased] = useState<Driver | null>(null);
  const [ended, setEnded] = useState<{ results: Result[]; at: number; best: number; record: boolean } | null>(null);
  const pads = usePads();
  const finger = useFinger();
  const devices = useMemo(() => devicesOf(pads.map(({ index }) => index), finger), [pads, finger]);
  /** Who'd play together, and who does. */
  const [sofa, setSofa] = useState<Seat[]>([]);
  const [team, setTeam] = useState<Seat[] | null>(null);
  const [shape, setShape] = useState<Shape>("beside");
  const [state, setState] = useState<"waking" | "ready" | "none">("waking");
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const playing = useRef<Playing | null>(null);
  /** What each of those who are playing has in their hands. */
  const hands = useRef<Hands[]>([]);
  /** When each of them last felt the grass. */
  const shaken = useRef<number[]>([]);
  const letGo = () => hands.current.forEach((each) => each.letGo());
  /** Somebody has gone down to the road. A quick finger is off before the model of that road is even up, and then it isn't wanted any more. */
  const left = useRef(false);
  const still = useRef(calm);
  still.current = calm;
  const best = (id: RoadId) => save.players[me].laps[id] as number | undefined;
  const rideFor = (who: PlayerId) => rideOf(save.players[who].ride).id;
  /** Whose car they're looking at from close by, or nobody's: then it's the road. */
  const [near, setNear] = useState<PlayerId | null>(null);
  const setRide = (who: PlayerId, ride: RideId) => {
    tell({ type: "ride", ride, who });
    setNear(who);
  };
  /** Whoever is playing comes last, in the order they sit in. */
  const drivers = useMemo<Driver[]>(() => {
    const playing = team?.map(({ who }) => who) ?? [me];
    return [...(against ? rivals(playing) : []), ...playing.map((id, seat) => ({ ...carOf(id, rideFor(id)), feet: () => hands.current[seat].read() }))];
    // eslint-disable-next-line
  }, [me, against, team, ...players.map(({ id }) => rideFor(id))]);
  const going = phase === "going";
  /** Of a team, whoever's controller isn't there any more. */
  const missing = team?.find(({ on }) => typeof on === "number" && !pads.some(({ index }) => index === on));

  const on = useRef<{ lap: (seat: number, time: number, path: number[]) => void; end: (results: Result[], slips: number[]) => void; picture: (nows: readonly Now[], dots: readonly { x: number; z: number }[]) => void; hit: (seat: number, hard: number) => void }>(null!);
  on.current = {
    lap(seat, time, path) {
      const who = team?.[seat].who ?? me;
      const [mine, hers] = [save.players[who].laps[plan.id] as number | undefined, save.players.nan.laps[plan.id]];
      const record = time < (mine ?? Infinity);
      if (record) tell({ type: "lap", road: plan.id, time, path, ride: rideFor(who), who: team?.[seat].who });
      if (who !== "nan" && time < hers) win("nans", team?.[seat].who);
      change(seat, () => ({ flash: { id: Date.now(), text: lapse(time), more: record ? (mine ? `${lapse(mine - time)} quicker than before` : "Your first, and so your best") : `${lapse(time - mine!)} behind your best` } }));
      sound(record ? "good" : "notice", { volume: 0.7 });
      if (record && !against) chase({ ...carOf(me, rideFor(me)), name: "You" }, path);
    },
    end(results, slips) {
      const playing = team?.map(({ who }) => who) ?? [me];
      const at = results.findIndex(({ id }) => (playing as string[]).includes(id));
      const quickest = team ? Math.min(...results.filter(({ id }) => (playing as string[]).includes(id)).map(({ best }) => best)) : results[at].best;
      setEnded({ results, at, best: quickest, record: quickest <= (best(plan.id) ?? Infinity) });
      setStood((all) => all.map((each, seat) => ({ ...each, place: results.findIndex(({ id }) => id === playing[seat]) + 1, home: true, flash: null })));
      setPhase("over");
      letGo();
      sound(at === 0 ? "level" : "good");
      if (at === 0) {
        win("first", team ? (results[0].id as PlayerId) : undefined);
        celebrate(undefined, { strength: 0.8 });
      }
      slips.forEach((often, seat) => often || win("tidy", team?.[seat].who));
      team?.forEach(({ who }) => win("sofa", who));
    },
    hit(seat, hard) {
      const pad = team?.[seat].on;
      if (!team || typeof pad === "number") light()?.rumble(0.3 + hard * 0.7, hard, 90 + hard * 160, pad as number | undefined);
    },
    picture(nows, dots) {
      const [all, face] = [hud.current, stage.current];
      if (!all || !face) return;
      dots.forEach(({ x, z }, index) => {
        const dot = all.querySelector(`[data-dot="${index}"]`);
        dot?.setAttribute("transform", `translate(${x.toFixed(1)} ${z.toFixed(1)})`);
        dot?.setAttribute("visibility", "visible");
      });
      nows.forEach((now, seat) => {
        const root = (team && all.querySelector<HTMLElement>(`[data-pane="${seat}"]`)) || all;
        const set = (name: string, value: string) => {
          const each = root.querySelector<HTMLElement>(`[data-says="${name}"]`);
          if (each && each.textContent !== value) each.textContent = value;
        };
        set("time", running(now.time));
        set("speed", String(Math.round(now.speed * 3.6)));
        set("wrong", now.wrong ? "The other way round" : "");
        now.tags.forEach(({ x, y, clear }, index) => {
          const tag = root.querySelector<HTMLElement>(`[data-tag="${index}"]`);
          if (!tag) return;
          tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          tag.style.opacity = clear.toFixed(2);
        });
        // Whoever holds a pad feels the grass, a little at a time and for as long as they're on it.
        const pad = team?.[seat].on;
        if (now.rough > 0.1 && performance.now() - (shaken.current[seat] ?? 0) > 110 && (!team || typeof pad === "number")) {
          shaken.current[seat] = performance.now();
          light()?.rumble(now.rough * 0.22, now.rough * 0.3, 130, pad as number | undefined);
        }
        const filled = `scaleX(${now.charge.toFixed(3)})`;
        const own = root.querySelector<HTMLElement>(".hai-charge > i");
        if (own) own.style.transform = filled;
        // What's on the face of the machine goes along with whoever has it under their fingers.
        if (team && team[seat].on !== "finger") return;
        const lever = face.querySelector<HTMLElement>(".hai-lever");
        if (!lever) return;
        const { steer, brake, push } = now.feet;
        lever.style.transform = `translateX(${(steer * 50).toFixed(1)}%)`;
        face.querySelector("[data-key=brake]")!.toggleAttribute("data-down", brake > 0.3);
        face.querySelector("[data-key=push]")!.toggleAttribute("data-down", push);
        face.querySelector<HTMLElement>(".hai-charge > i")!.style.transform = filled;
      });
    },
  };

  useEffect(() => {
    const now = (playing.current = makePlaying(canvas.current!, () => still.current, {
      onReady: () => setState("ready"),
      onCount(left) {
        setCount(left);
        sound(left ? "count" : "go");
        light()?.rumble(0, left ? 0.3 : 0.8, left ? 60 : 160);
      },
      onPlace: (seat, place, lap) => change(seat, () => ({ place, lap })),
      onPass: (_, gained) => sound(gained ? "sparkle" : "tick", { volume: 0.4 }),
      onPicture: (nows, dots) => on.current.picture(nows, dots),
      onLap: (seat, time, path) => on.current.lap(seat, time, path),
      onHome(seat, place) {
        change(seat, () => ({ place, home: true }));
        sound(place === 1 ? "level" : "good");
      },
      onEnd: (results, slips) => on.current.end(results, slips),
      onHit(seat, what, hard, side) {
        sound(what === "wall" ? "boom" : "thud", { volume: 0.25 + hard * 0.6, from: side });
        touch(hard > 0.4 ? "thud" : "tick");
        on.current.hit(seat, hard);
      },
    }));
    if (!now) return setState("none");
    return () => now.stop();
  }, [light]);
  // Painted for this hour.
  useEffect(() => playing.current?.paint(readTones(canvas.current!, night, hues)), [night]);
  // The model of the one they're looking at. While they drive it's under them already.
  useEffect(() => {
    if (phase === "choose" && !left.current) playing.current?.show(plan);
  }, [plan, phase]);
  // What they'd drive, from close by. A person and a car are looked at together: each has theirs in their own colour.
  const nearly = near && rideFor(near);
  useEffect(() => {
    if (phase === "choose") playing.current?.approach(near && nearly && { ride: nearly, coat: coatOf(near) });
  }, [near, nearly, phase]);
  /** Has a small picture made of one. It's another function when the hour changes, and so they're all made again. */
  const draws = useMemo(() => (state === "ready" ? (into: HTMLCanvasElement, ride: RideId, coat: number) => playing.current?.portrait(into, ride, coat) : null), [state, night]);
  const looks = stood.map(({ view }) => view).join();
  useEffect(() => stood.forEach(({ view }, seat) => playing.current?.look(seat, view)), [looks]);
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
          tall: { left: 14, right: width - 14, top: 150, near: 108, bottom: over.top - 14 },
          low: { left: 20, right: over.left - 16, top: 104, near: 84, bottom: front - 8 },
        }[kind];
        playing.current?.fit({ width, height, sharp, foot: face, stand });
        setShape(shapeOf(team?.length ?? 1, width, height - face));
      };
    });
  }, [sizes, phase === "choose", team?.length]);
  // What was said goes away by itself.
  const said = stood.map(({ flash }) => flash?.id).join();
  useEffect(() => {
    if (!stood.some(({ flash }) => flash)) return;
    const timer = setTimeout(() => setStood((all) => all.map((each) => (each.flash && Date.now() - each.flash.id > 2700 ? { ...each, flash: null } : each))), 2800);
    return () => clearTimeout(timer);
  }, [said]);
  // While they choose, whoever's controller goes is gone too, and a new one is only somebody's once it's pressed.
  const choosing = mode === "together" && (phase === "choose" || phase === "over");
  useEffect(() => {
    if (choosing) setSofa((seats) => settle(seats, me, devices, by === "pad" ? lastPad() : undefined));
    // eslint-disable-next-line
  }, [choosing, devices, me]);

  const chase = (who: Driver, path: number[]) => {
    setChased(who);
    playing.current?.after(path, who.coat, who.ride);
  };
  const start = (next: Plan) => {
    left.current = true;
    const several = mode === "together" && sofa.length > 1 ? sofa : null;
    letGo();
    hands.current = several ? several.map(({ on }) => makeHands(on)) : [makeHands()];
    setPlan(next);
    setEnded(null);
    // Less movement is seen from further away.
    setStood((before) => hands.current.map((_, seat, { length }) => ({ place: 5 - length + seat, lap: 1, view: before.length === hands.current.length ? before[seat].view : calm ? "above" : "behind", home: false, flash: null })));
    setCount(0);
    setTeam(several);
    setOff((now) => now + 1);
    setPhase("going");
  };
  /** How often they've gone. Each time everybody is put in their places, once it's known who they are. */
  const [off, setOff] = useState(0);
  useEffect(() => {
    if (!off) return;
    const [mine, path] = [best(plan.id), save.players[me].paths[plan.id]];
    playing.current?.start(plan, drivers, against, stood.map(({ view }) => view));
    if (against) setChased(null);
    else if (mine && path?.length) chase({ ...carOf(me, rideOf(save.players[me].rode[plan.id]).id), name: "You" }, path);
    else chase(carOf("nan"), drive(plan.id, NAN).path);
    // eslint-disable-next-line
  }, [off]);
  const hold = () => {
    playing.current?.hold();
    letGo();
    setPhase("held");
  };
  const goOn = () => {
    setCount(0);
    setPhase("going");
    playing.current?.goOn();
  };
  const choose = () => {
    left.current = false;
    setNear(null);
    setTeam(null);
    setPhase("choose");
  };
  /** One of them sees it from somewhere else, or everybody does. */
  const turnView = (seat?: number) => setStood((all) => all.map((each, index) => (seat === undefined || seat === index ? { ...each, view: (seat === undefined ? all[0] : each).view === "behind" ? "above" : "behind" } : each)));
  const latest = useRef(hold);
  latest.current = hold;
  // Nobody races on without a wheel: a controller that's gone, or whose battery is, stops it for everybody.
  const there = useRef(pads.length);
  useEffect(() => {
    if (going && (team ? missing : by === "pad" && pads.length < there.current)) hold();
    there.current = pads.length;
    // eslint-disable-next-line
  }, [pads, missing?.on]);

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
    raw: (name, down, _, index) => {
      if (early()) return true;
      if (phase === "held" && missing && index !== undefined && !team!.some(({ on }) => on === index)) {
        if (down) takeOver(index);
        return true;
      }
      if (phase === "choose" && mode === "together" && index !== undefined) return sits(index, name, down);
      if (!going || name === "b" || name === "menu") return false;
      if (name === "y" && down) turnView(team ? team.findIndex(({ on }) => on === index) : 0);
      return true;
    },
  });
  /** Whoever was still letting the battery out as it ended, or as somebody else stopped it, didn't mean the card that has come since. */
  const came = useRef(0);
  const early = () => (phase === "over" || (phase === "held" && team !== null)) && performance.now() - came.current < 1000;
  useEffect(() => {
    if (phase !== "over" && phase !== "held") return;
    came.current = performance.now();
    const heard = new AbortController();
    document.addEventListener("keydown", (event) => {
      if ((event.key !== "Enter" && event.key !== " ") || !event.isTrusted || !early()) return;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true, signal: heard.signal });
    return () => heard.abort();
    // eslint-disable-next-line
  }, [phase]);
  /** Another controller, for whoever's is gone. */
  const takeOver = (index: number) => {
    hands.current[team!.indexOf(missing!)] = makeHands(index);
    setTeam(hand(team!, missing!.on, index));
    setSofa((seats) => hand(seats, missing!.on, index));
    sound("on");
    light()?.rumble(0.3, 0.5, 120, index);
  };
  /** A button of a pad while they choose. The first press sits down with it, the ones on its shoulders are for being somebody else, and the one on the left is for another car. */
  const sits = (index: number, name: string, down: boolean): boolean => {
    const at = sofa.findIndex(({ on }) => on === index);
    const take = () => setSofa((seats) => settle(sit(seats, index), me, devices));
    if (at < 0) {
      if (down && sofa.length < MOST) {
        take();
        sound("on");
        light()?.rumble(0.3, 0.5, 120, index);
      }
      return sofa.length < MOST;
    }
    const sure = sofa[at].sure;
    if (down && !sure) take();
    if (name === "l" || name === "r") {
      if (down) setSofa((seats) => other(seats, index, name === "l" ? -1 : 1));
      return true;
    }
    if (name === "x") {
      // The press that sits them down doesn't take away what they had as well.
      if (down && sure) setRide(sofa[at].who, nextRide(rideFor(sofa[at].who)));
      return true;
    }
    if (name !== "b" || sofa.length < 3) return false;
    if (down) setSofa((seats) => stand(seats, index));
    return true;
  };
  // Whoever wants the other half of the keyboard only has to touch it.
  useEffect(() => {
    if (phase !== "choose" || mode !== "together") return;
    const heard = new AbortController();
    document.addEventListener("keydown", (event) => {
      if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code) && !event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat) setSofa((seats) => sit(seats, "letters"));
    }, { signal: heard.signal });
    return () => heard.abort();
  }, [phase, mode]);

  // The keys and the fingers, only while there's something to drive.
  useEffect(() => {
    if (!going) return;
    /** Whoever has the machine itself under their fingers. */
    const touching = () => hands.current[team ? team.findIndex(({ on }) => on === "finger") : 0] as Hands | undefined;
    const heard = new AbortController();
    const { signal } = heard;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const down = event.type === "keydown";
      if (event.code === "KeyC" && down && !event.repeat) turnView(team ? undefined : 0);
      if (event.code === "KeyP" && down && !event.repeat) latest.current();
      // On a button that has been gone to, these two press it.
      if ((event.key === " " || event.key === "Enter") && (event.target as HTMLElement).closest(".hai-top button")) return;
      if (hands.current.filter((each) => each.key(event.code, down)).length) event.preventDefault();
    };
    document.addEventListener("keydown", onKey, { signal });
    document.addEventListener("keyup", onKey, { signal });
    // One finger has the lever, wherever it lies, and others the keys.
    let steering: { id: number; from: number; wide: number } | null = null;
    const lean = (x: number) => {
      const { from, wide } = steering!;
      touching()?.lean(Math.min(1, Math.max(-1, (x - from) / wide)));
    };
    const root = stage.current!;
    root.addEventListener("pointerdown", (event) => {
      if (event.button || !touching()) return;
      const target = event.target as HTMLElement;
      const key = target.closest<HTMLElement>("[data-key]")?.dataset.key as "brake" | "push" | undefined;
      event.preventDefault();
      if (key) return touching()!.hold(event.pointerId, key);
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
        touching()?.hold(event.pointerId, null);
        if (event.pointerId !== steering?.id) return;
        steering = null;
        touching()?.lean(null);
      }, { signal });
    addEventListener("blur", letGo, { signal });
    document.addEventListener("visibilitychange", () => document.hidden && latest.current(), { signal });
    root.focus({ preventScroll: true });
    return () => {
      heard.abort();
      letGo();
    };
    // eslint-disable-next-line
  }, [going]);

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

  const [{ place: now, lap, view, flash } = { place: 4, lap: 1, view: "behind" as View, flash: null }] = stood;
  const map = <Map road={lay(plan)} hues={[...drivers, ...(chased ? [chased] : [])].map(({ coat }) => hues[coat])} last={drivers.length - 1} many={team?.length ?? 1} />;
  const counting = going && count > 0 && <p aria-hidden className="con-counting"><b key={count}>{count}</b></p>;
  const touched = !team || team.some(({ on }) => on === "finger");
  const out = (label: string, icon: ReactNode, onClick: () => void, word: string) => <span className="flex items-center gap-3"><Hint by={by} on={{ keys: "Esc", pad: "B" }}>{word}</Hint><IconButton label={label} variant="secondary" size="lg" onClick={onClick}>{icon}</IconButton></span>;
  return (
    <>
      <BookStyle />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <canvas ref={canvas} aria-hidden data-phase={phase} data-ready={state === "ready" || undefined} className="hai-road" />
      {phase === "choose" && <i aria-hidden data-near={near !== null || undefined} className="hai-haze" />}
      {team?.length === 3 && phase !== "choose" && <div className="hai-wall" />}

      <div ref={hud} data-many={team?.length} className="hai-hud">
        <header data-near={(phase === "choose" && near !== null) || undefined} className="con-score hai-top">
          <div className="min-w-0">
            {phase === "choose" ? (
              <><h2 className="con-named">Hairpin</h2><p className="con-of">Three roads, five things to drive, and people you know in the others.</p></>
            ) : phase === "over" || team ? null : (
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
                <IconButton label={view === "behind" ? "See it from above" : "See it from behind"} variant="secondary" size="lg" onClick={() => { turnView(team ? undefined : 0); stage.current?.focus({ preventScroll: true }); }}><Eye aria-hidden /></IconButton>
                <Hint by={by} on={{ keys: "Esc", pad: "B" }}>{null}</Hint>
                <IconButton label="Pause" variant="secondary" size="lg" onClick={hold}><Pause aria-hidden /></IconButton>
              </span>
              {!team && map}
            </div>
          ) : out("Leave the game", <X aria-hidden />, onLeave, "Leave")}
        </header>
        {team && phase !== "choose" && <Panes shape={shape} seats={team} stood={stood} drivers={drivers} map={phase !== "over" && map} count={going ? count : 0} />}
        {going && !team && (
          <div aria-hidden className="hai-tags">
            {(chased ? [chased] : drivers.slice(0, -1)).map(({ id, name, coat }, index) => <span key={id} data-tag={index} style={{ opacity: 0 }}><b style={{ "--hue": hues[coat] } as CSSProperties}><Face look={people[coat].face} size={24} />{name}</b></span>)}
          </div>
        )}
        {!team && counting}
        {going && !team && <p className="hai-wrong" data-says="wrong" />}
        {flash && going && !team && <p key={flash.id} className="hai-flash floating-surface"><b>{flash.text}</b><span>{flash.more}</span></p>}
      </div>

      <div ref={stage} role="group" tabIndex={-1} aria-label={team ? `${plan.name}, for ${team.length}` : `${plan.name}. The arrows drive, Space lets the battery out`} data-going={going || undefined} data-ring-none inert={!going} className="hai-stage">
        {!touched && <Pressed seats={team!} pads={pads} />}
        {touched && <div className="hai-face">
          <button type="button" tabIndex={-1} data-key="brake" data-ring-none data-sound="none" className="hai-key raised"><span>Brake</span>{by !== "finger" && !team && <kbd aria-hidden>{by === "pad" ? <PadKey name="LT" /> : "↓"}</kbd>}</button>
          <div aria-hidden className="hai-groove"><span className="hai-ticks" /><span className="hai-lever"><i /></span></div>
          <button type="button" tabIndex={-1} data-key="push" data-ring-none data-sound="none" className="hai-key raised">
            <span><Zap aria-hidden className="fill-current" />Push</span>{by !== "finger" && !team && <kbd aria-hidden>{by === "pad" ? <PadKey name="A" /> : "Space"}</kbd>}
            <span aria-hidden className="hai-charge"><i /></span>
          </button>
        </div>}
      </div>

      {phase === "choose" && state !== "none" && (
        <Draws value={draws}><div ref={card} data-many={mode === "together" || undefined} className="con-book hai-book floating-surface">
          <Focused key="roads">
            <Songs
              label="Roads"
              at={plan.id}
              pages={plans.map((each) => ({ id: each.id, name: each.name, about: <><Hard much={each.hard} />, {(lay(each).long / 1000).toFixed(1)} km</>, best: best(each.id) ? lapse(best(each.id)!) : undefined }))}
              onAt={(id) => (setPlan(planOf(id)!), setNear(null))}
              onChoose={(id) => start(planOf(id)!)}
            />
          </Focused>
          {mode !== "together" && <Garage ride={rideFor(me)} coat={coatOf(me)} onRide={(ride) => setRide(me, ride)} onNear={() => setNear(me)} />}
          <Segmented full label="Who’s there" value={mode} onValueChange={(value) => (setMode(value as Mode), setNear(null))} options={[{ value: "race", label: "Race" }, { value: "alone", label: "Alone" }, { value: "together", label: "Together" }]} className="hai-who" />
          {mode === "together" && <Sofa seats={sofa} pads={pads} devices={devices} rideFor={rideFor} onRide={setRide} onSeats={setSofa} />}
          <Hearing without="Silent, and no slower for it." />
        </div></Draws>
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
          {missing ? <p>{playerOf(missing.who).name}’s controller has gone. Bring it back, or press a button on another.</p> : by === "pad" && !pads.length ? <p>The controller has gone. Bring it back, or go on with what you have.</p> : <p>It waits. You’ll be counted back in.</p>}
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
        <div role="dialog" aria-label="That’s the race" data-many={team?.length} className="con-over-card con-asked hai-over floating-surface">
          <h2>{team ? `${ended.results[0].name} wins` : ended.at === 0 ? "First over the line" : `${["", "Second", "Third", "Fourth"][ended.at]}, ${(ended.results[ended.at].time - ended.results[0].time).toFixed(1)} behind ${ended.results[0].name}`}</h2>
          {team ? <p>{ended.at > 0 && `${ended.results[ended.at].name} is the first of you. `}{ended.results.find(({ best }) => best === ended.best)!.name} had your quickest lap, {lapse(ended.best)}.</p> : <p>Your quickest lap was {lapse(ended.best)}{ended.record ? ", and you’ve never done a quicker one" : `. Your best is ${lapse(best(plan.id)!)}`}.</p>}
          <ol>{ended.results.map(({ id, name, time }, index) => <li key={id} data-me={(team ? team.some(({ who }) => who === id) : id === me) || undefined}><span><Flag aria-hidden className={cn("me-2 inline size-4 align-[-2px]", index && "invisible")} />{name}</span><span className="tabular-nums">{index ? `+${(time - ended.results[0].time).toFixed(1)}` : running(time)}</span></li>)}</ol>
          <div className="con-again"><Focused><Big icon={<RotateCcw aria-hidden />} onClick={() => start(plan)}>Again</Big></Focused><Button size="lg" onClick={choose}>Roads</Button></div>
        </div>
      )}
      <p role="status" className="sr-only">{phase === "over" && ended ? team ? ended.results.map(({ name }, index) => `${places[index]}, ${name}.`).join(" ") : `${places[ended.at]} of ${ended.results.length}.` : going && team ? stood.map(({ place }, seat) => `${playerOf(team[seat].who).name} ${places[place - 1]}.`).join(" ") : going ? (against ? `${places[now - 1]}, lap ${Math.min(lap, LAPS)} of ${LAPS}.` : `Lap ${lap}.`) + (flash ? ` ${flash.text}, ${flash.more}.` : "") : ""}</p>
    </>
  );
}

/** Everybody's quickest lap of a road, the quickest first. */
function Laps({ road, me }: { road: RoadId; me: PlayerId }) {
  const save = useSave();
  const all = players.map(({ id, name }) => ({ id, name, time: save.players[id].laps[road] ?? Infinity })).sort((a, b) => a.time - b.time);
  return <ol className="hai-laps">{all.map(({ id, name, time }) => <li key={id} data-me={id === me || undefined}><span>{name}</span><span className="tabular-nums">{time < Infinity ? lapse(time) : "nothing yet"}</span></li>)}</ol>;
}

/** The road from above, and a dot for everybody on it. The largest is you, or are. */
function Map({ road, hues, last, many }: { road: Road; hues: number[]; /** Of those who are playing, which are together. */ last: number; many: number }) {
  const mine = (index: number) => index <= last && index > last - many;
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
      {[...hues.keys()].sort((a, b) => Number(mine(a)) - Number(mine(b))).map((index) => <circle key={index} data-dot={index} visibility="hidden" r={mine(index) ? 24 : 18} style={{ "--hue": hues[index] } as CSSProperties} className="hai-dot" />)}
    </svg>
  );
}
