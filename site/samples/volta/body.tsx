/*
 * The car itself, to walk round and to open. What can be opened is pressed where
 * it is; for the keyboard and for screen readers each part is a button too, in
 * the same place.
 */
import { cn, prefersReducedMotion, sound, touch, velocityTracker } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { makeBody, type Body, type Paints } from "./body/view.js";
import { getCar, onCar, setCar, useCar } from "./garage.js";
import { partNames, parts, whyNot, type Part } from "./model/car.js";
import { say, useReadings, world } from "./world.js";

const colours = { paint: "light-dark(oklch(0.745 0.006 80), oklch(0.43 0.012 var(--bisel-dusk-hue)))", dark: "light-dark(oklch(0.24 0.006 var(--bisel-dusk-hue)), oklch(0.13 0.006 var(--bisel-dusk-hue)))", lamp: "var(--bisel-lamp-accent)", inside: "light-dark(oklch(0.8 0.03 75), oklch(0.5 0.02 75))" };
function read(near: Element): Paints {
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  const of = (colour: string) => {
    const probe = Object.assign(document.createElement("i"), { style: `forced-color-adjust:none;color:${colour}` });
    near.append(probe);
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    pen.fillRect(0, 0, 1, 1);
    const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
    return [red / 255, green / 255, blue / 255] as [number, number, number];
  };
  return { paint: of(colours.paint), dark: of(colours.dark), lamp: of(colours.lamp), inside: of(colours.inside), night: getComputedStyle(near).getPropertyValue("--bisel-night").trim() === "1" };
}

export function useOpening() {
  const { moving } = useReadings();
  return (part: Part) => {
    const car = getCar();
    const opened = car.open.includes(part);
    const why = opened ? null : whyNot(car, part, moving);
    if (why) {
      sound("bad", { volume: 0.6 });
      say(why);
      return false;
    }
    setCar({ open: opened ? car.open.filter((each) => each !== part) : [...car.open, part] });
    sound(opened ? "thud" : "release", { volume: part === "port" ? 0.35 : 0.7, pitch: part === "port" ? 5 : 0 });
    touch(opened ? "thud" : "tap");
    return true;
  };
}

/** Where each hangs in the plan, and how far round it goes when it's open. */
const plan: [Part, string, string, number][] = [
  ["frontLeft", "M206 24h92", "298 24", 58],
  ["rearLeft", "M112 24h88", "200 24", 56],
  ["frontRight", "M206 176h92", "298 176", -58],
  ["rearRight", "M112 176h88", "200 176", -56],
];
/** The same car from above, for a screen that can't draw it in the round. */
function Plan({ open, lamps }: { open: readonly Part[]; lamps: boolean }) {
  return (
    <svg viewBox="0 -60 460 320" aria-hidden className="volta-plan">
      <path data-shell d="M34 38C62 22 110 20 230 20s170 6 196 26c20 16 24 34 24 54s-4 38-24 54c-26 20-76 26-196 26S62 178 34 162C18 150 12 126 12 100s6-50 22-62Z" />
      <path data-glass d="M300 44c26 8 40 30 40 56s-14 48-40 56l-34-14V58ZM92 58c-16 10-26 24-26 42s10 32 26 42l26-8V66Z" />
      <rect data-roof x="122" y="54" width="140" height="92" rx="22" />
      <path data-lid data-open={open.includes("bonnet") || undefined} d="M352 60c30 6 50 18 50 40s-20 34-50 40" />
      <path data-lid data-open={open.includes("boot") || undefined} d="M56 62C44 72 38 84 38 100s6 28 18 38" />
      {plan.map(([part, line, at, turn]) => <path key={part} data-door style={{ transformOrigin: at.replace(" ", "px ") + "px", rotate: open.includes(part) ? `${turn}deg` : undefined }} d={line} />)}
      <path data-lamp data-on={lamps || undefined} d="M428 56c10 10 14 18 16 28M428 144c10-10 14-18 16-28" />
    </svg>
  );
}

export function BodyView({ className, from = 0.7 }: { className?: string; /** Which side it shows first, in radians round from its face. */ from?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<Body | null>(null);
  const near = useRef<Part | null>(null);
  /** Something about it is other than it's drawn. While the road runs, it isn't drawn again for nothing. */
  const stale = useRef(true);
  const stir = () => {
    stale.current = true;
    world.wake();
  };
  const side = useRef(from);
  const car = useCar();
  const toggle = useOpening();
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const [box, element] = [root.current!, canvas.current!];
    const view = (body.current = makeBody(element));
    if (!view) return setFlat(true);
    const lost = () => setFlat(true);
    element.addEventListener("webglcontextlost", lost);
    view.aim(side.current, true);
    let paints = read(box);
    const spots = [...box.querySelectorAll<HTMLElement>("[data-part]")];
    const draw = (seconds: number) => {
      if (!stale.current) return false;
      const { open, lamps, plugged } = getCar();
      const more = (stale.current = view.draw({ open, lamps, charging: plugged, calm: prefersReducedMotion(), near: near.current }, paints, seconds));
      const [width, height] = [box.clientWidth, box.clientHeight];
      view.spots().forEach(({ x, y, facing }, index) => {
        spots[index].style.transform = `translate(${(x * width).toFixed(1)}px, ${(y * height).toFixed(1)}px)`;
        spots[index].toggleAttribute("data-away", facing < 0.12);
      });
      return more;
    };
    const watch = new ResizeObserver(() => {
      view.resize(box.clientWidth, box.clientHeight, Math.min(2, devicePixelRatio));
      stale.current = true;
      draw(0);
      stir();
    });
    watch.observe(box);
    const off = [world.onFrame(draw), onCar(stir), world.onPaint(() => { paints = read(box); stir(); })];
    return () => {
      body.current = null;
      element.removeEventListener("webglcontextlost", lost);
      watch.disconnect();
      off.forEach((stop) => stop());
      view.close();
    };
  }, []);
  // Asked for another side, it turns there the short way round.
  useEffect(() => {
    side.current = from;
    const { current: view } = body;
    if (!view) return;
    const round = Math.PI * 2;
    view.aim(view.yaw + ((((from - view.yaw) % round) + round * 1.5) % round) - Math.PI, false);
    stir();
  }, [from]);

  const hand = useRef<{ x: number; yaw: number; moved: boolean; speed: ReturnType<typeof velocityTracker> } | null>(null);
  /** The part nearest to a place on it, if it's on this side and near enough to mean it. */
  const under = (x: number, y: number): Part | null => {
    const box = root.current!.getBoundingClientRect();
    let [nearest, best] = [null as Part | null, 0.15 * box.width];
    for (const { part, x: px, y: py, facing } of body.current?.spots() ?? []) {
      if (facing < 0.12) continue;
      const far = Math.hypot(px * box.width + box.left - x, (py * box.height + box.top - y) * 1.15) * (part === "port" ? 1.9 : 1);
      if (far < best) [nearest, best] = [part, far];
    }
    return nearest;
  };
  const point = (part: Part | null) => {
    if (near.current === part) return;
    near.current = part;
    stir();
  };
  return (
    <div
      ref={root}
      data-flat={flat || undefined}
      className={cn("volta-body", className)}
      onPointerDown={(event) => {
        if (event.button || flat || !body.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        hand.current = { x: event.clientX, yaw: body.current.yaw, moved: false, speed: velocityTracker() };
        hand.current.speed.add(event.timeStamp, event.clientX);
        point(under(event.clientX, event.clientY));
      }}
      onPointerMove={(event) => {
        const { current: held } = hand;
        if (!held) return event.pointerType === "mouse" ? point(under(event.clientX, event.clientY)) : undefined;
        if (!held.moved && Math.abs(event.clientX - held.x) < 6) return;
        held.moved = true;
        point(null);
        held.speed.add(event.timeStamp, event.clientX);
        body.current!.aim(held.yaw - (event.clientX - held.x) * 0.011, true);
        stir();
      }}
      onPointerUp={(event) => {
        const { current: held } = hand;
        hand.current = null;
        if (!held || !body.current) return;
        if (held.moved) {
          const speed = -held.speed.velocity() * 0.011;
          body.current.aim(body.current.yaw + speed * 0.3, false, speed);
          stir();
        } else {
          const part = under(event.clientX, event.clientY);
          if (part) toggle(part);
        }
        if (event.pointerType !== "mouse") point(null);
      }}
      onPointerCancel={() => (hand.current = null)}
      onPointerLeave={() => hand.current || point(null)}
    >
      <canvas ref={canvas} aria-hidden hidden={flat} />
      {flat && <Plan open={car.open} lamps={car.lamps} />}
      {parts.map((part) => (
        <button key={part} type="button" data-part={part} aria-label={partNames[part]} aria-pressed={car.open.includes(part)} aria-description={car.open.includes(part) ? "Open" : "Shut"} className="volta-spot" onClick={(event) => (flat || event.detail === 0) && toggle(part)} onFocus={() => point(part)} onBlur={() => point(null)}><i /></button>
      ))}
    </div>
  );
}
