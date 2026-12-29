/* The lamp you build: everything about it moves from what it was to what it is, and its cord is there to be pulled. */
import { cn, createSpring, holdCursor, keyboardInitiated, type LiveSpring, prefersReducedMotion, rubberband, still, Ticker, velocityTracker } from "@bisel/react";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { colourOf, type Lamp } from "./data.js";
import { LampPicture, Room, lightRoom, reshape, useBrowserLayout, watchRoom } from "./lamp.js";
import { css, rgbOf, toneOf } from "./light.js";
import { CM, CORD, cordOfPose, kinds, poseOf, rimAt, type Pose } from "./shape.js";

/** How far it has to be pulled for the switch to go, and how far back for it to be ready again. In units of the lamp. */
const CLICK = 16;
const READY = 7;

export type LiveLampProps = {
  lamp: Lamp;
  on: boolean;
  onToggle: () => void;
  /** From 0 to 1. */
  brightness?: number;
  /** In kelvin. */
  warmth?: number;
  /** Changes to the lamp are simply there: something else is carrying it. */
  instant?: boolean;
  /** Writes its height beside it. */
  measured?: boolean;
  measuring?: boolean;
  /** Says what the cord is for. */
  hint?: string;
  tag?: ReactNode;
  travel?: string;
  className?: string;
  style?: CSSProperties;
};

type Part = "cone" | "drum" | "dome" | "globe" | "height" | "warmth" | "red" | "green" | "blue" | "on" | "bright" | "swing" | "reach" | "nod";

export function LiveLamp({ lamp, on, onToggle, brightness = 0.9, warmth = 2700, instant = false, measured, measuring, hint, tag, travel, className, style }: LiveLampProps) {
  const room = useRef<HTMLDivElement>(null);
  const bead = useRef<HTMLButtonElement>(null);
  const held = useRef(false);
  /** Whether the switch would go. It has to be let back up in between. */
  const ready = useRef(true);
  // Only the first render says what it looks like; after that the springs do.
  const [first] = useState(() => ({ lamp, pose: poseOf(lamp), level: on ? brightness : 0, warmth }));
  const springs = useRef<Record<Part, LiveSpring> | null>(null);
  const toggle = useRef(onToggle);
  useBrowserLayout(() => {
    toggle.current = onToggle;
  });
  const poseNow = (): Pose => {
    const { cone, drum, dome, globe, height } = springs.current!;
    return { cone: cone.value, drum: drum.value, dome: dome.value, globe: globe.value, height: height.value };
  };
  /** Where the cord hangs from and where its bead is, in units of the lamp. */
  const rope = () => {
    const pose = poseNow();
    const { swing, reach } = springs.current!;
    const from = { x: CORD.x, y: CORD.y - rimAt(pose) };
    const long = cordOfPose(pose);
    const now = long + reach.value;
    return { from, long, now, to: { x: from.x + now * Math.sin(swing.value), y: from.y + now * Math.cos(swing.value) } };
  };

  useBrowserLayout(() => {
    const root = room.current!;
    const waiting = { shape: false, light: false, glow: false, rope: false };
    let frame = 0;
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      const { on: lit, bright, warmth: kelvin, red, green, blue, swing, reach, nod } = springs.current!;
      const pose = poseNow();
      if (waiting.shape) {
        reshape(root, pose);
        root.style.setProperty("--tall", String(pose.height * CM));
      }
      if (waiting.shape || waiting.light) {
        const tone = toneOf(kelvin.value);
        root.style.setProperty("--candil-tone", css(tone));
        lightRoom(root, pose, tone, [red.value, green.value, blue.value]);
      }
      if (waiting.glow) {
        root.style.setProperty("--on", lit.value.toFixed(3));
        root.style.setProperty("--level", (lit.value * bright.value).toFixed(3));
        root.style.setProperty("--glow", (lit.value * (0.35 + 0.65 * bright.value)).toFixed(3));
      }
      if (waiting.shape || waiting.rope) {
        if (reach.value < READY) ready.current = true;
        const { from, to, long } = rope();
        // The middle of the cord comes after its end, and lies to one side when there's more cord than way to go.
        const slack = reach.value < 0 ? Math.sqrt(Math.max(0, long * long - (long + reach.value) ** 2)) * 0.6 : 0;
        const bow = slack - swing.velocity * long * 0.035;
        const middle = { x: (from.x + to.x) / 2 + bow * Math.cos(swing.value), y: (from.y + to.y) / 2 - bow * Math.sin(swing.value) };
        root.querySelector("[data-pull]")!.setAttribute("d", `M${from.x} ${from.y.toFixed(1)}Q${middle.x.toFixed(1)} ${middle.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`);
        root.querySelector("[data-bead]")!.setAttribute("transform", `translate(${to.x.toFixed(1)} ${to.y.toFixed(1)}) rotate(${((-swing.value * 180) / Math.PI).toFixed(1)})`);
        root.querySelector("[data-shade]")!.setAttribute("transform", `rotate(${nod.value.toFixed(2)} 0 ${(-rimAt(pose) + 10).toFixed(1)})`);
        bead.current?.style.setProperty("--x", to.x.toFixed(1));
        bead.current?.style.setProperty("--y", to.y.toFixed(1));
      }
      waiting.shape = waiting.light = waiting.glow = waiting.rope = false;
    };
    /** Drawn together, once a frame, however many of them moved. */
    const spring = (value: number, what: keyof typeof waiting, precision: number) =>
      createSpring(value, () => {
        waiting[what] = true;
        frame ||= requestAnimationFrame(draw);
      }, precision);
    const tint = rgbOf(colourOf(first.lamp.colour).mid);
    springs.current = {
      ...(Object.fromEntries(kinds.map((kind) => [kind, spring(first.pose[kind], "shape", 0.001)])) as Record<(typeof kinds)[number], LiveSpring>),
      height: spring(first.pose.height, "shape", 0.01),
      warmth: spring(first.warmth, "light", 2),
      red: spring(tint[0], "light", 0.5),
      green: spring(tint[1], "light", 0.5),
      blue: spring(tint[2], "light", 0.5),
      on: spring(first.level ? 1 : 0, "glow", 0.002),
      bright: spring(first.level || brightness, "glow", 0.002),
      swing: spring(0, "rope", 0.0008),
      reach: spring(0, "rope", 0.04),
      nod: spring(0, "rope", 0.004),
    };
    waiting.shape = waiting.glow = true;
    draw();
    const made = springs.current;
    const leave = watchRoom(root, () => {
      waiting.light = true;
      draw();
    });
    return () => {
      leave();
      cancelAnimationFrame(frame);
      Object.values(made).forEach((each) => each.stop());
    };
  }, []);

  const send = (part: Part, to: number, response: number, atOnce = still()) => {
    const spring = springs.current![part];
    if (spring.target === to) return;
    if (atOnce) spring.jump(to);
    else spring.to(to, { response });
  };
  useBrowserLayout(() => {
    const pose = poseOf(lamp);
    const tint = rgbOf(colourOf(lamp.colour).mid);
    const atOnce = instant || still();
    for (const kind of kinds) send(kind, pose[kind], 0.5, atOnce);
    send("height", pose.height, measuring ? 0.16 : 0.45, atOnce);
    (["red", "green", "blue"] as const).forEach((part, index) => send(part, tint[index], 0.4, atOnce));
  }, [lamp.shade, lamp.colour, lamp.height]);
  useBrowserLayout(() => send("on", on ? 1 : 0, on ? 0.2 : 0.34), [on]);
  useBrowserLayout(() => send("bright", brightness, 0.12), [brightness]);
  useBrowserLayout(() => send("warmth", warmth, 0.12), [warmth]);

  const dragged = useRef(false);
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || held.current) return;
    const button = event.currentTarget;
    const picture = room.current!.querySelector("svg.candil-lamp")!;
    const { swing, reach, nod } = springs.current!;
    /** The pointer, in units of the lamp. */
    const place = (at: { clientX: number; clientY: number }) => {
      const box = picture.getBoundingClientRect();
      return { x: ((at.clientX - box.left) / box.width) * 640 - 320, y: ((at.clientY - box.top) / box.width) * 640 - 568 };
    };
    const { to } = rope();
    const grabbed = place(event);
    // Caught on its swing, it stays where it was caught.
    const grip = { x: to.x - grabbed.x, y: to.y - grabbed.y };
    const speed = { swing: velocityTracker(), reach: velocityTracker() };
    held.current = true;
    dragged.current = false;
    button.setPointerCapture(event.pointerId);
    const freeCursor = holdCursor("grabbing");
    swing.jump(swing.value);
    reach.jump(reach.value);

    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const pointer = place(moved);
      if (!dragged.current && Math.hypot(pointer.x - grabbed.x, pointer.y - grabbed.y) < 2) return;
      dragged.current = true;
      const { from, long } = rope();
      const across = pointer.x + grip.x - from.x;
      const down = pointer.y + grip.y - from.y;
      const angle = Math.max(-1.4, Math.min(Math.atan2(across, Math.max(down, 4)), 1.4));
      const past = Math.hypot(across, Math.max(down, 4)) - long;
      // It gives less and less, and a little more once the switch has gone.
      const pulled = past > 0 ? rubberband(past, 62, 1) + (ready.current ? 0 : Math.min(4, past / 6)) : Math.max(past, 24 - long);
      swing.jump(angle);
      reach.jump(pulled);
      nod.jump(prefersReducedMotion() ? 0 : Math.max(0, pulled) * 0.045 * Math.cos(angle));
      speed.swing.add(moved.timeStamp, angle);
      speed.reach.add(moved.timeStamp, pulled);
      if (pulled < READY) ready.current = true;
      if (!ready.current || pulled < CLICK) return;
      ready.current = false;
      navigator.vibrate?.(8);
      toggle.current();
    };
    const end = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      held.current = false;
      freeCursor();
      button.removeEventListener("pointermove", onMove);
      button.removeEventListener("pointerup", end);
      button.removeEventListener("pointercancel", end);
      if (dragged.current) letGo(speed.swing.velocity(), speed.reach.velocity());
    };
    button.addEventListener("pointermove", onMove);
    button.addEventListener("pointerup", end);
    button.addEventListener("pointercancel", end);
  };
  const letGo = (turning: number, pulling: number) => {
    const { swing, reach, nod } = springs.current!;
    swing.to(0, { damping: 0.13, response: 0.82, velocity: Math.max(-9, Math.min(turning, 9)) });
    reach.to(0, { damping: 0.42, response: 0.26, velocity: Math.max(-500, Math.min(pulling, 90)) });
    nod.to(0, { damping: 0.24, response: 0.3 });
  };

  return (
    <Room
      ref={room}
      lamp={lamp}
      level={first.level}
      warmth={first.warmth}
      className={cn("h-full", className)}
      style={{ "--tall": first.pose.height * CM, ...style } as CSSProperties}
      data-dyes={instant || keyboardInitiated() ? undefined : ""}
      data-measuring={measuring || undefined}
      over={
        <>
          {measured && <span aria-hidden className="candil-height rounded-mark bg-surface px-1.5 text-caption font-medium text-ink shadow-card"><Ticker>{`${lamp.height} cm`}</Ticker></span>}
          <button
            ref={bead}
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Lamp"
            onPointerDown={onPointerDown}
            onClick={(event) => {
              // A pull has already done what it was going to do.
              if (dragged.current && event.detail) return void (dragged.current = false);
              onToggle();
              if (event.detail && !still()) {
                // Only pressed: it does the pull by itself.
                const { swing, reach, nod } = springs.current!;
                reach.to(0, { damping: 0.42, response: 0.3, velocity: 700 });
                swing.to(0, { damping: 0.13, response: 0.82, velocity: 0.7 });
                nod.to(0, { damping: 0.24, response: 0.3, velocity: 14 });
              }
            }}
            className="candil-bead"
            style={{ "--x": CORD.x, "--y": CORD.y - rimAt(first.pose) + cordOfPose(first.pose) } as CSSProperties}
          >
            <span className={cn("pointer-events-none absolute start-10 top-1/2 -translate-y-1/2 rounded-mark bg-surface px-1.5 text-caption font-medium whitespace-nowrap text-ink shadow-card transition-[opacity,translate] duration-200", !hint && "-translate-x-1 opacity-0")}>{hint ?? "Pull"}</span>
          </button>
        </>
      }
    >
      <LampPicture lamp={first.lamp} pose={first.pose} tag={tag} travel={travel}>
        {measured && <path data-d="measure" className="candil-measure" />}
      </LampPicture>
    </Room>
  );
}
