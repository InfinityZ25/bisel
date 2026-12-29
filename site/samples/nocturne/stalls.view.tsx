import { onSize, prefersReducedMotion, still } from "@bisel/react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import { useProjector, useShowing, useTick } from "./booth.js";
import { answers, friends } from "./company.js";
import { ease, within } from "./posters/press.js";
import { beatsBetween, reels, type ReelId, type Thrown } from "./reels.js";
import type { Reach, Room } from "./scenes/kit.js";
import type { Ink, Sitter } from "./sitters.js";
import { ACROSS_LIGHT, crownsOver, drawStalls, headOf, saysAt } from "./stalls.js";
import { Thing } from "./thrown.js";

export type StallsHandle = { /** From you. Somebody may have something to say about it. */ throws: (what: Thrown) => void; /** They've something to say about this. */ about: (what: "lights" | "end") => void };
type Air = { id: number; what: Thrown; x: number; y: number };
/** How many things can be in the air. */
const MOST = 14;
/** How much smaller what's on the wall is drawn than it's seen. */
const SOFT = 4;
let turn = 0;

/** The rows in front of you, the three who came, whatever they've thrown, and what the film does to all of it. */
export function Stalls({ film, together, house, ref }: { film: ReelId; together: boolean; /** The house lights are up. */ house: boolean; ref?: Ref<StallsHandle> }) {
  const projector = useProjector();
  const { playing } = useShowing();
  const canvas = useRef<HTMLCanvasElement>(null);
  const wall = useRef<HTMLCanvasElement>(null);
  const [air, setAir] = useState<Air[]>([]);
  const [words, setWords] = useState<{ id: number; who: number; says: string } | null>(null);
  const [scene] = useState(() => ({
    size: { width: 0, height: 0, floor: 0 },
    /** How far down the rows the picture ends. */
    ends: 0,
    room: null as Room | null,
    reach: null as Reach | null,
    light: Array.from({ length: ACROSS_LIGHT }, () => [30, 34, 44] as Ink),
    house: 0,
    /** Since the lights came up, in seconds. */
    lit: 99,
    sitters: friends.map((friend): Sitter => ({ friend, here: 0, doing: null, since: 0, turned: 0 })),
    seconds: 0,
    small: null as CanvasRenderingContext2D | null,
    before: 0,
    seen: 0,
    looked: 0,
    frame: 0,
    calm: 0,
  }));
  const goal = useRef({ house, together });
  useEffect(() => {
    if (house && !goal.current.house) scene.lit = 0;
    goal.current = { house, together };
    wake.current();
  }, [house, together, scene]);
  useEffect(() => {
    let gone = false;
    // It moves by itself, and it's all round you: somebody who has asked for less of that has the film.
    if (!prefersReducedMotion()) void reels[film].reach().then((reach) => {
      if (!gone) scene.reach = reach;
    }, () => {});
    return () => {
      gone = true;
      scene.reach = null;
    };
  }, [film, scene]);

  /** One picture of it, and whether it wants another. */
  const step = (now: number) => {
    const { sitters, light, size, room, reach } = scene;
    const took = Math.min(0.1, (now - (scene.before || now)) / 1000);
    scene.before = now;
    scene.seconds += took;
    scene.calm += took;
    // The whole screen is the picture's, and there's nobody in front of it.
    if (!size.width) return false;
    let busy = false;
    const to = Number(goal.current.house);
    if (scene.house !== to) {
      scene.house = still() ? to : within(scene.house + Math.sign(to - scene.house) * (took / 0.42));
      busy = true;
    }
    if (scene.lit < 3) {
      scene.lit += took;
      busy = true;
    }
    for (const [index, sitter] of sitters.entries()) {
      const here = Number(goal.current.together);
      if (sitter.here !== here) {
        // One after the other: they never arrive together.
        sitter.here = still() ? here : within(sitter.here + (here ? 1 : -1) * Math.max(0, took / (0.55 + index * 0.35)));
        busy = true;
      }
      sitter.since += took;
      if (sitter.doing && sitter.since > 2.8) sitter.doing = null;
      if (sitter.doing) busy = true;
      // Everybody looks round to see who did that.
      const since = scene.lit - 0.1 - index * 0.13;
      sitter.turned = prefersReducedMotion() ? 0 : ease(0, 0.34, since) * (1 - ease(1.5, 2.1, since));
    }
    // The light on their shoulders, a few times a second: it's a wide picture, and a small room.
    if (now - scene.looked > 90) {
      scene.looked = now;
      const { canvas: picture } = projector;
      if (picture.width) {
        scene.small ??= Object.assign(document.createElement("canvas"), { width: ACROSS_LIGHT, height: 1 }).getContext("2d", { willReadFrequently: true })!;
        scene.small.imageSmoothingQuality = "low";
        scene.small.drawImage(picture, 0, picture.height * 0.35, picture.width, picture.height * 0.6, 0, 0, ACROSS_LIGHT, 1);
        const { data } = scene.small.getImageData(0, 0, ACROSS_LIGHT, 1);
        for (let index = 0; index < ACROSS_LIGHT; index++) for (let ink = 0; ink < 3; ink++) light[index][ink] += (data[index * 4 + ink] - light[index][ink]) * 0.35;
      }
    }
    const pen = canvas.current?.getContext("2d");
    if (!pen || !room) return busy;
    const at = projector.showing.mode === "film" ? projector.at : null;
    const scale = canvas.current!.width / size.width;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    drawStalls({ pen, ...size, light, rims: (at !== null && scene.house < 1 && reach?.rims?.(at, room)) || [], house: scene.house, sitters, seconds: scene.seconds });
    if (at !== null && reach?.over && scene.house < 1) {
      pen.save();
      pen.translate(0, -room.rows);
      pen.globalAlpha = 1 - scene.house;
      reach.over(pen, at, room);
      pen.restore();
    }
    const soft = wall.current?.getContext("2d");
    if (soft) {
      soft.setTransform(1, 0, 0, 1, 0, 0);
      soft.clearRect(0, 0, wall.current!.width, wall.current!.height);
      soft.setTransform(1 / SOFT, 0, 0, 1 / SOFT, 0, 0);
      if (at !== null && scene.house < 1) reach?.wall?.(soft, at, room);
    }
    return busy || scene.calm < 1.2;
  };
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  /** Goes by itself while something in here moves, and with the film while that does. */
  const wake = useRef(() => {});
  useEffect(() => {
    const go = (now: number) => {
      scene.frame = latest.current(now) || projector.showing.playing ? requestAnimationFrame(skip) : 0;
      if (!scene.frame) scene.before = 0;
    };
    // Every other frame is plenty for people sitting still.
    const skip = () => (scene.frame = requestAnimationFrame(go));
    wake.current = () => {
      scene.calm = 0;
      scene.frame ||= requestAnimationFrame(go);
    };
    wake.current();
    return () => {
      cancelAnimationFrame(scene.frame);
      scene.frame = 0;
    };
  }, [projector, scene]);
  useEffect(() => wake.current(), [playing]);
  useEffect(() => {
    const [it, behind] = [canvas.current!, wall.current!];
    const stalls = it.parentElement!;
    const picture = it.closest(".noct-room")!.querySelector<HTMLElement>(".noct-picture")!;
    return onSize([it, behind, picture], () => {
      // The room may be going already: what was asked for on its last frame is told after it.
      if (!it.isConnected) return;
      const [width, height] = [it.clientWidth, it.clientHeight];
      const floor = height - (parseFloat(getComputedStyle(stalls).paddingBottom) || 0);
      const room = { width: behind.clientWidth, height: behind.clientHeight, rows: stalls.offsetTop, picture: { left: picture.offsetLeft, top: picture.offsetTop, width: picture.offsetWidth, height: picture.offsetHeight } };
      return () => {
        Object.assign(scene, { size: { width, height, floor }, room, ends: room.picture.top + room.picture.height - room.rows });
        const pixels = Math.min(2, devicePixelRatio);
        Object.assign(it, { width: Math.round(width * pixels), height: Math.round(height * pixels) });
        Object.assign(behind, { width: Math.ceil(room.width / SOFT), height: Math.ceil(room.height / SOFT) });
        clear.current();
        wake.current();
      };
    });
  }, [scene]);

  const act = (who: number, throws?: Thrown, says?: string) => {
    if (!goal.current.together) return;
    const sitter = scene.sitters[who];
    if (throws) {
      Object.assign(sitter, { doing: throws, since: 0 });
      const { x, y } = headOf(sitter.friend, scene.size);
      launch(throws, x, y);
    }
    if (says) setWords({ id: ++turn, who, says });
    wake.current();
  };
  const launch = (what: Thrown, x: number, y: number) => setAir((now) => [...now.slice(1 - MOST), { id: ++turn, what, x, y }]);
  const answer = (what: keyof typeof answers) => {
    const [who, says] = answers[what][++turn % answers[what].length];
    setTimeout(() => act(who, what === "lights" ? "gasp" : what === "end" ? "clap" : undefined, says), 520);
  };
  useTick((at) => {
    for (const { who, throws, says } of beatsBetween(reels[film].beats, scene.seen, at)) act(who, throws, says);
    scene.seen = at;
  });
  useImperativeHandle(ref, () => ({
    throws(what) {
      launch(what, scene.size.width / 2, scene.size.floor * 0.92);
      if (turn % 2) answer(what);
    },
    about: answer,
  }));
  // What was said hangs there for as long as it takes to read.
  useEffect(() => {
    if (!words) return;
    const timer = setTimeout(() => setWords(null), 2600);
    return () => clearTimeout(timer);
  }, [words]);
  const saying = words && saysAt(friends[words.who], scene.size, scene.ends);
  /** Tells the subtitles how much of the picture has somebody in front of it. */
  const clear = useRef(() => {});
  const lifts = saying?.lifts ?? 0;
  useEffect(() => {
    clear.current = () => wall.current?.closest<HTMLElement>(".noct-room")!.style.setProperty("--noct-taken", `${Math.ceil(Math.max(lifts, together && scene.size.width ? crownsOver(scene.size, scene.ends) : 0))}px`);
    clear.current();
  }, [lifts, together, scene]);

  return (
    <>
      <canvas ref={wall} aria-hidden className="noct-wall-light" />
      <div className="noct-stalls">
        <div aria-hidden className="noct-air">{air.map((each) => <Flying key={each.id} {...each} onGone={() => setAir((now) => now.filter(({ id }) => id !== each.id))} />)}</div>
        <canvas ref={canvas} aria-hidden />
        <div role="log" aria-label="The others">{words && <p key={words.id} data-left={saying!.left || undefined} className="noct-says" style={{ left: saying!.x, top: saying!.y }}><span className="sr-only">{friends[words.who].name}: </span>{words.says}</p>}</div>
      </div>
    </>
  );
}

/** Up the side of the picture, from whoever threw it, and gone before it gets to the ceiling. */
function Flying({ what, x, y, id, onGone }: Air & { onGone: () => void }) {
  const it = useRef<HTMLSpanElement>(null);
  const gone = useRef(onGone);
  useEffect(() => {
    const element = it.current!;
    const layer = element.parentElement!.getBoundingClientRect();
    const chance = (salt: number) => ((id * 137 + salt * 71) % 100) / 100;
    // To the side whoever it is sits on, in the wall beside the picture when there is one.
    const right = x >= layer.width * 0.42;
    const across = right ? layer.width - 40 - chance(1) * 44 : 24 + chance(1) * 44;
    const top = element.closest(".noct-room")!.querySelector(".noct-picture")!.getBoundingClientRect();
    // As high as the top of the picture, more or less.
    const up = top.top - layer.top + top.height * chance(2) * 0.25;
    const sway = (18 + chance(3) * 16) * (right ? 1 : -1);
    const turn = (chance(4) - 0.5) * 50;
    const place = (left: number, top: number, size: number, angle: number) => `translate(${left}px, ${top}px) rotate(${angle}deg) scale(${size})`;
    const steps = still()
      ? { opacity: [0, 1, 1, 0] }
      : {
          transform: [place(x - 20, y - 20, 0.3, -turn), place((x * 2 + across) / 3, y - 96, 1.12, turn * 0.4), place(across - sway * 0.4, up * 0.42 + y * 0.3, 1, turn), place(across + sway, up * 0.72, 0.96, -turn * 0.3), place(across, up, 0.86, turn * 0.6)],
          opacity: [0, 1, 1, 0.92, 0],
          easing: ["cubic-bezier(.2,.7,.3,1)", "cubic-bezier(.4,.1,.6,1)", "ease-in-out", "ease-in"],
          offset: [0, 0.2, 0.55, 0.8, 1],
        };
    if (still()) element.style.transform = place(across, up * 0.5, 1, 0);
    const flight = element.animate(steps, { duration: 2700 + chance(5) * 900, fill: "both" });
    flight.onfinish = () => gone.current();
    return () => flight.cancel();
  }, [what, x, y, id]);
  return <span ref={it} className="noct-flying"><Thing what={what} /></span>;
}
