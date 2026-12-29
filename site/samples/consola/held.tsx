import { createPose, followPress, prefersReducedMotion, project, useRelease, velocityTracker, type Pose } from "@bisel/react";
import { Suspense, lazy, useEffect, useImperativeHandle, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type Ref } from "react";

import { Cart, inkOf } from "./cart.js";
import type { Game } from "./games.js";
import { useBeforePaint } from "./hooks.js";
import { Seal } from "./seal.js";
import { alongside, type Sizes } from "./shelf.js";

/** Nobody reads it before it has been turned over. */
const Back = lazy(() => import("./back.js").then(({ Back }) => ({ default: Back })));

export type Spot = { x: number; y: number; turn?: number };
/** Where a cartridge is that isn't on the shelf, or where it's going. */
export type Whereabouts = "hand" | "slot" | "shelf" | /** On the end of a finger, which says where. */ "finger";
export type HeldHandle = {
  /** Leans it by hand, stick or finger: each from -1 to 1. */
  lean: (x: number, y: number) => void;
  /** Carries it so many pixels from where it stood. */
  carry: (by: { x: number; y: number }) => void;
  /** Turns it to so many degrees, as slowly as it's told: for whoever shows it and doesn't handle it. */
  show: (turn: number, response: number) => void;
};

type Numbers = { x: number; y: number; size: number; turn: number; tip: number; leanX: number; leanY: number };

/** From the top of a phone to what's held up on it, and what has to have room between that and the machine's edge: two keys and a breath. */
const [ABOVE, KEYS] = [64, 62];
/** How much larger it is in the hand than on the shelf. */
export const growOf = ({ kind, front, unit, height }: Sizes) => (kind === "tall" ? Math.min(1.35, (front - ABOVE * unit - KEYS) / height) : kind === "low" ? 1.3 : 1.4);
/** Where it ends on a phone, which is where the words under it begin. */
export const underHand = (sizes: Sizes) => Math.round(ABOVE * sizes.unit + sizes.height * growOf(sizes) + (sizes.short ? 8 : 16));
/** Where the hand holds it. */
const handOf = (sizes: Sizes, width: number): Spot => {
  const { kind, front, unit, height } = sizes;
  if (kind === "tall") return { x: width / 2, y: ABOVE * unit + (height * growOf(sizes)) / 2 };
  if (kind === "low") return { x: width * 0.27, y: (front + sizes.face * 0.3) / 2 + 10 * unit };
  return { x: width * 0.335, y: (front + 70 * unit) / 2 };
};
/** How much of it looks out of the slot, and how much larger it is there for being nearer. */
const peek = ({ kind, unit }: Sizes) => (kind === "wide" ? 46 : kind === "tall" ? 34 : 24) * unit;
const nearer = ({ lip, foot, eye }: Sizes) => (lip - eye) / (foot - eye);

const [sin, cos, abs, PI] = [Math.sin, Math.cos, Math.abs, Math.PI];
/** Which way each stretch of the cut faces, in the order they're drawn in. */
const FACES = [-PI / 4, (-3 * PI) / 4, PI / 4, (3 * PI) / 4];

/**
 * A cartridge that has been taken off the shelf. It has one place at a time and
 * goes from the one to the other by itself: into the hand, over the slot and
 * into it, and back to its gap. Wherever it is it can be sent elsewhere.
 */
export function Held({ ref, game, where, already, from, sizes, width, turned, onTurn, onArrive, onClick, onMove, onPress }: {
  ref?: Ref<HeldHandle>;
  game: Game;
  where: Whereabouts;
  /** It was there before the page was: it doesn't have to go there. */
  already?: boolean;
  /** Its place on the shelf. Asked for when it leaves and when it goes back. */
  from: () => Spot;
  sizes: Sizes;
  width: number;
  /** Showing its back. */
  turned: boolean;
  onTurn: (turned: boolean) => void;
  /** It has got there. */
  onArrive: (where: Whereabouts) => void;
  /** Halfway down the slot it catches: the moment to be heard. */
  onClick: () => void;
  /** Where its middle is now, from side to side: the light on the machine goes along with it. */
  onMove?: (x: number) => void;
  /** Pressed where it stands, in the slot. */
  onPress?: () => void;
}) {
  const clip = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLSpanElement>(null);
  const pose = useRef<Pose<Numbers> | null>(null);
  const release = useRelease();
  /** What it's in the middle of. Over the slot it still has to go down, and out of it it first has to come up. */
  const stage = useRef<"still" | "over" | "down" | "up" | "going">("still");
  const latest = useRef({ where, from, sizes, width, turned, onTurn, onArrive, onClick, onMove });
  const parts = useRef<{ spines: HTMLElement[]; shades: HTMLElement[]; edges: HTMLElement[]; gloss: HTMLElement; glint: HTMLElement; foils: HTMLElement[]; pool: HTMLElement; shadow: HTMLElement } | null>(null);
  const grow = growOf(sizes);

  const overSlot = () => {
    const { sizes, width } = latest.current;
    const size = nearer(sizes) / growOf(sizes);
    const tall = sizes.height * nearer(sizes);
    return { above: { x: width / 2, y: sizes.lip - tall / 2 - 22 * sizes.unit, size }, inside: { x: width / 2, y: sizes.lip + tall / 2 - peek(sizes), size } };
  };
  const cut = (on: boolean) => {
    if (clip.current) clip.current.style.clipPath = on ? `inset(-100vh -100vw calc(100% - ${latest.current.sizes.lip}px) -100vw)` : "";
  };

  const draw = (now: Numbers, resting: boolean) => {
    const { sizes, width } = latest.current;
    const { eye, far } = sizes;
    const thick = (sizes.depth * growOf(sizes) * now.size) / 2;
    const [turn, tip] = [now.turn + now.leanX, now.tip + now.leanY];
    const style = box.current?.style;
    if (!style || !parts.current) return;
    style.transform = `translate(${width / 2}px, ${eye}px) perspective(${far}px) translate3d(${(now.x - width / 2).toFixed(2)}px, ${(now.y - eye).toFixed(2)}px, ${(-thick).toFixed(2)}px) rotateX(${tip.toFixed(3)}deg) rotateY(${turn.toFixed(3)}deg) scale3d(${now.size.toFixed(4)}, ${now.size.toFixed(4)}, ${now.size.toFixed(4)})`;
    const angle = (turn * PI) / 180;
    // The front, the back and the two spines: darker the more they turn away, and darker still when they look down.
    [0, PI, -PI / 2, PI / 2].forEach((own, index) => {
      const facing = Math.max(0, cos(angle + own));
      const shade = parts.current!.shades[index];
      if (shade) shade.style.opacity = Math.min(1, (1 - facing) * 0.8 + Math.max(0, -tip) * 0.012).toFixed(3);
    });
    parts.current.spines.forEach((spine, which) => (spine.style.opacity = String(alongside(which ? 1 : -1, angle, now.x - width / 2, { width: sizes.width * growOf(sizes) * now.size, far }))));
    parts.current.edges.forEach((edge, index) => (edge.style.opacity = (0.16 + 0.84 * Math.max(0, cos(angle + FACES[index] - 0.12)) ** 6).toFixed(3)));
    // The light goes across what's glossy the other way, and further than the thing itself turns. Round the cut it goes along, and in the seal it runs round.
    const slide = sin(angle) * 150 + tip * 2.4;
    parts.current.gloss.style.transform = `translate(${slide.toFixed(1)}%, ${(tip * 1.4).toFixed(1)}%) rotate(18deg)`;
    parts.current.glint.style.transform = `translate(${(-60 - sin(angle) * 420 - tip * 5).toFixed(1)}%, 0) rotate(24deg)`;
    const spin = (turn - now.x * 0.06) * 1.6 + tip * 3;
    parts.current.foils.forEach((foil, index) => (foil.style.transform = `rotate(${(index ? -1.7 * spin : spin).toFixed(1)}deg)`));
    // What it throws on the machine: wide and faint from high up, narrow and dark close by, and nothing once it's in it.
    const foot = now.y + (sizes.height * growOf(sizes) * now.size) / 2;
    const high = Math.max(0, sizes.foot - foot) / sizes.unit;
    const left = Math.min(1, Math.max(0, 1 - (foot - sizes.lip) / (40 * sizes.unit)));
    const close = 1 / (1 + high / 110);
    ground.current!.style.transform = `translateX(${now.x.toFixed(1)}px)`;
    parts.current.shadow.style.transform = `scale(${((0.94 + 0.4 * (1 - close)) * now.size).toFixed(3)}, ${(0.72 + 0.7 * (1 - close)).toFixed(3)})`;
    parts.current.shadow.style.opacity = (left * (0.22 + 0.7 * close ** 1.5)).toFixed(3);
    parts.current.pool.style.opacity = (left * (0.35 + 0.65 * close)).toFixed(3);
    latest.current.onMove?.(now.x);
    const speed = pose.current;
    if (!speed) return;
    const near = (goal: number) => abs(now.y - goal) < 3 && abs(speed.speedOf("y")) < 240;
    if (stage.current === "over" && near(speed.goal("y")) && abs(now.x - speed.goal("x")) < 3 && abs(now.turn - speed.goal("turn")) < 3) {
      stage.current = "down";
      cut(true);
      speed.go({ y: overSlot().inside.y }, { response: 0.24, damping: 0.9 });
    } else if (stage.current === "down" && now.y > overSlot().inside.y - 4) {
      stage.current = "still";
      latest.current.onClick();
      latest.current.onArrive("slot");
    } else if (stage.current === "up" && now.y < overSlot().above.y + 6) {
      cut(false);
      home();
    } else if (stage.current === "going" && resting) {
      stage.current = "still";
      latest.current.onArrive(latest.current.where);
    }
  };

  const home = () => {
    const { from, sizes } = latest.current;
    const { x, y, turn = 0 } = from();
    stage.current = "going";
    // However often it has been turned round, it goes back the short way.
    pose.current!.now.turn -= Math.round((pose.current!.now.turn - turn) / 360) * 360;
    pose.current!.go({ x, y, turn, size: 1 / growOf(sizes), tip: 0, leanX: 0, leanY: 0 }, { response: 0.4, damping: 0.92 });
  };
  const send = () => {
    const { where, sizes, width, turned } = latest.current;
    const to = pose.current!;
    const inside = stage.current === "down" || (clip.current?.style.clipPath ?? "") !== "";
    if (where === "slot") {
      stage.current = "over";
      cut(false);
      // Whichever side is up, it goes in with its face to you, the short way round.
      to.go({ ...overSlot().above, turn: Math.round(to.now.turn / 360) * 360, tip: 0, leanX: 0, leanY: 0 }, { response: 0.4, damping: 0.94 });
    } else if (inside) {
      stage.current = "up";
      to.go({ y: overSlot().above.y - 30 * sizes.unit }, { response: 0.26, damping: 0.8 });
    } else if (where === "hand") {
      stage.current = "going";
      to.go({ ...handOf(sizes, width), size: 1, turn: turned ? 180 : 0, tip: 0 }, { response: 0.46, damping: 0.78 });
    } else home();
  };

  useBeforePaint(() => {
    latest.current = { where, from, sizes, width, turned, onTurn, onArrive, onClick, onMove };
  });
  useBeforePaint(() => {
    const element = box.current!;
    const of = (query: string) => [...element.querySelectorAll<HTMLElement>(query)];
    const front = of(".con-front > [data-shade]")[0];
    const spines = of(".con-spine > [data-shade]");
    const [pool, shadow] = ground.current!.children as unknown as HTMLElement[];
    parts.current = { spines: of(".con-spine"), shades: [front, of(".con-back > [data-shade]")[0], spines[0], spines[1]], edges: of("[data-edge]"), gloss: of("[data-gloss]")[0], glint: of("[data-glint]")[0], foils: of("[data-foil]"), pool, shadow };
    const { from, sizes, where } = latest.current;
    const start: Numbers = { ...{ turn: 0 }, ...from(), size: 1 / growOf(sizes), tip: 0, leanX: 0, leanY: 0 } as Numbers;
    const made = createPose(start, { draw, precision: { x: 0.1, y: 0.1, size: 0.0005, turn: 0.05, tip: 0.05, leanX: 0.05, leanY: 0.05 } });
    pose.current = made;
    if (already) {
      cut(true);
      made.put({ ...(where === "slot" ? { ...overSlot().inside, turn: 0 } : handOf(sizes, latest.current.width)) });
    }
    draw(made.now, true);
    return () => made.stop();
    // eslint-disable-next-line
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (where !== "finger" && !(first.current && already)) send();
    first.current = false;
    // eslint-disable-next-line
  }, [where]);
  // The room is another size: it's where it belongs in that one, at once.
  useBeforePaint(() => {
    if (first.current || !pose.current) return;
    const { where, sizes, width } = latest.current;
    if (where === "slot") {
      stage.current = "still";
      cut(true);
      pose.current.put(overSlot().inside);
    } else if (where === "hand") pose.current.put(handOf(sizes, width));
  }, [sizes, width]);
  useEffect(() => {
    if (where !== "hand") return;
    const { now, go } = pose.current!;
    // On from where it is, never all the way back round.
    const nearest = Math.round((now.turn - (turned ? 180 : 0)) / 360) * 360 + (turned ? 180 : 0);
    if (abs(pose.current!.goal("turn") - nearest) > 1) go({ turn: nearest }, { response: 0.5, damping: 0.72 });
    // eslint-disable-next-line
  }, [turned]);

  useImperativeHandle(ref, () => ({
    lean: (x, y) => pose.current?.go({ leanX: x * 16, leanY: -y * 11 }, { response: 0.36, damping: 0.8 }),
    carry: (by) => {
      const at = latest.current.from();
      stage.current = "still";
      pose.current?.put({ x: at.x + by.x, y: at.y + by.y });
      pose.current?.go({ turn: by.x * 0.08, tip: Math.max(-14, Math.min(14, -by.y * 0.05)) }, { response: 0.3 });
    },
    show: (turn, response) => pose.current?.go({ turn }, { response }),
  }));

  /** In the hand it's turned by the hand: all the way round if they like, and thrown it spins. */
  const onPointerDown = (press: ReactPointerEvent) => {
    if (where !== "hand" || press.button !== 0) return;
    const to = pose.current!;
    const start = { x: press.clientX, y: press.clientY, turn: to.now.turn, tip: to.now.tip };
    const speed = velocityTracker();
    let moved = false;
    release.current?.();
    const stop = followPress(press, (event) => {
      const [x, y] = [event.clientX - start.x, event.clientY - start.y];
      if (!moved && Math.hypot(x, y) < 5) return;
      if (!moved) to.go({ leanX: 0, leanY: 0 }, { response: 0.2 });
      moved = true;
      stage.current = "still";
      const turn = start.turn + (x * 180) / (width * 0.34 + 120);
      speed.add(event.timeStamp, turn);
      to.put({ turn, tip: Math.max(-28, Math.min(28, start.tip - y * 0.14)) });
    }, () => {
      stop();
      release.current = null;
      // Where it was going decides which side it comes down on.
      const goes = moved ? to.now.turn + project(speed.velocity(), 0.996) : to.now.turn + (press.clientX < to.now.x ? -180 : 180);
      const half = Math.round(goes / 180);
      to.go({ turn: half * 180, tip: 0 }, { response: moved ? 0.6 : 0.5, damping: 0.74, ...(moved && !prefersReducedMotion() && { speed: { turn: speed.velocity() } }) });
      const back = abs(half % 2) === 1;
      if (back !== latest.current.turned) latest.current.onTurn(back);
    });
    release.current = stop;
  };

  const [wide, out] = [Math.round(sizes.width * nearer(sizes)), Math.round(peek(sizes))];
  return (
    <div data-where={where} className="con-held">
      <span ref={ground} aria-hidden className="con-ground" style={{ ...inkOf(game), top: sizes.foot + 9 * sizes.unit, "--w": `${sizes.width * grow}px` } as CSSProperties}><i className="con-pool" /><i className="con-under" /></span>
      <div ref={clip} className="con-clip">
        <div className="con-holder" onPointerDown={onPointerDown} onClick={onPress} style={{ "--u": `${sizes.print * grow}px`, "--w": `${sizes.width * grow}px`, "--h": `${sizes.height * grow}px`, "--d": `${sizes.depth * grow}px` } as CSSProperties}>
          <Cart ref={box} game={game} back={<Suspense><Back game={game} /></Suspense>} seal={<Seal />} />
        </div>
      </div>
      {/* As much of it as looks out of the slot: that's where the light is when it's on this one. */}
      {where === "slot" && <span aria-hidden data-ring-name="slot" className="con-peek" style={{ left: (width - wide) / 2, top: sizes.lip - out, width: wide, height: out }} />}
    </div>
  );
}
