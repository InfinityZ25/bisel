import { cn, createPose, followPress, IconButton, Island, IslandActivity, type Pose, project, sound, swallowClick, touch, useRelease, velocityTracker } from "@bisel/react";
import { Maximize2, Moon, Pause, Play, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { useProjector, useShowing, useTick } from "./booth.js";
import { Dark } from "./dark.js";
import { clock, filmOf } from "./films.js";
import { Screen } from "./screen.js";
import { useSleep } from "./sleep.js";

type Spot = { right: boolean; bottom: boolean };
/** Where it was put last, for the next one. */
let kept: Spot = { right: true, bottom: true };

type CornerProps = { onBack: () => void; onClose: () => void };

/** The film goes on while you look for another. It can be thrown to any of the four corners, and pressed to go back in. */
export function Corner({ onBack, onClose }: CornerProps) {
  const projector = useProjector();
  const { film, playing, over } = useShowing();
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const pose = useRef<Pose<{ x: number; y: number }>>(null);
  const release = useRelease();
  const [spot, setSpot] = useState(kept);
  const from = useRef<{ box: DOMRect; speed: { x: number; y: number } } | null>(null);
  const { title, long } = filmOf(film!);
  useTick((at) => line.current?.style.setProperty("transform", `scaleX(${(at / long).toFixed(3)})`));
  useEffect(() => {
    pose.current = createPose({ x: 0, y: 0 }, { precision: { x: 0.2, y: 0.2 }, draw: ({ x, y }, resting) => void (root.current && (root.current.style.transform = resting && !x && !y ? "" : `translate(${x}px, ${y}px)`)) });
    return () => pose.current?.stop();
  }, []);
  // In another corner by now: it goes there from where the hand let go of it.
  useLayoutEffect(() => {
    const { current: was } = from;
    if (!was) return;
    from.current = null;
    root.current!.style.transform = "";
    const box = root.current!.getBoundingClientRect();
    pose.current?.put({ x: was.box.left - box.left, y: was.box.top - box.top });
    pose.current?.go({ x: 0, y: 0 }, { response: 0.42, damping: 0.78, speed: was.speed });
  }, [spot]);
  const move = (next: Spot, speed = { x: 0, y: 0 }) => {
    from.current = { box: root.current!.getBoundingClientRect(), speed };
    kept = next;
    setSpot({ ...next });
  };
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button || (event.target as Element).closest("button:not(.noct-corner-picture)")) return;
    const [x, y] = [velocityTracker(), velocityTracker()];
    const start = { x: event.clientX - (pose.current?.now.x ?? 0), y: event.clientY - (pose.current?.now.y ?? 0) };
    let moved = false;
    release.current?.();
    release.current = followPress(event, (now) => {
      x.add(now.timeStamp, now.clientX);
      y.add(now.timeStamp, now.clientY);
      if (!moved && Math.hypot(now.clientX - event.clientX, now.clientY - event.clientY) < 6) return;
      moved = true;
      pose.current?.put({ x: now.clientX - start.x, y: now.clientY - start.y });
    }, () => {
      release.current?.();
      release.current = null;
      if (!moved) return;
      swallowClick();
      const speed = { x: x.velocity(), y: y.velocity() };
      const box = root.current!.getBoundingClientRect();
      const room = root.current!.parentElement!.getBoundingClientRect();
      const middle = { x: box.left + box.width / 2 + project(speed.x) * 0.5, y: box.top + box.height / 2 + project(speed.y) * 0.5 };
      sound("slide", { volume: 0.4 });
      touch("tap");
      move({ right: middle.x > room.left + room.width / 2, bottom: middle.y > room.top + room.height / 2 }, speed);
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowLeft: { right: false }, ArrowRight: { right: true }, ArrowUp: { bottom: false }, ArrowDown: { bottom: true } }[event.key];
    if (!to) return;
    event.preventDefault();
    move({ ...spot, ...to });
  };
  return (
    <div ref={root} role="group" aria-label={`${title}, in the corner`} data-appearance="dark" className="noct-corner text-ink" data-right={spot.right || undefined} data-bottom={spot.bottom || undefined} onPointerDown={press}>
      <Screen />
      <Night className="noct-corner-night" />
      <button type="button" className="noct-corner-picture focus-ring" aria-label={`Back to ${title}. The arrow keys move it to another corner`} onClick={onBack} onKeyDown={onKeyDown} />
      <div className="noct-corner-hand">
        <IconButton size="sm" label={playing ? "Pause" : over ? "Watch it again" : "Play"} onClick={() => (playing ? projector.pause() : projector.play("film"))}>{playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}</IconButton>
        <span className="min-w-0 flex-1 truncate text-small font-medium">{title}</span>
        <IconButton size="sm" label="Back to the room" onClick={onBack}><Maximize2 aria-hidden /></IconButton>
        <IconButton size="sm" label="Put it away" onClick={onClose}><X aria-hidden /></IconButton>
      </div>
      <span aria-hidden className="noct-corner-line"><span ref={line} /></span>
      <Asleep />
    </div>
  );
}

/** The same on a phone, where there are no corners to spare. */
export function CornerIsland({ onBack, onClose }: CornerProps) {
  const projector = useProjector();
  const { film, playing } = useShowing();
  const { title, long } = filmOf(film!);
  const left = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  useTick((at) => {
    if (left.current) left.current.textContent = `−${clock(long - at)}`;
    line.current?.style.setProperty("transform", `scaleX(${(at / long).toFixed(3)})`);
  });
  return (
    <>
      <div aria-hidden className="noct-behind-island"><Screen data-sharp={360} /></div>
      <Asleep />
      <Island contained label="In the background">
        <IslandActivity
          id="film"
          label={`${title} is playing`}
          icon={<span className="noct-mirror-small"><Mirror /><Night /></span>}
          compact={<span ref={left} className="text-small tabular-nums">−{clock(long - projector.at)}</span>}
          expanded={(close) => (
            <div className="grid gap-3">
              <button type="button" aria-label={`Back to ${title}`} onClick={onBack} className="noct-mirror focus-ring"><Mirror /><Night /></button>
              <span aria-hidden className="noct-corner-line relative! inset-auto!"><span ref={line} /></span>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-body font-medium">{title}</span>
                <IconButton label={playing ? "Pause" : "Play"} onClick={() => (playing ? projector.pause() : projector.play("film"))}>{playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}</IconButton>
                <IconButton label="Back to the room" onClick={onBack}><Maximize2 aria-hidden /></IconButton>
                <IconButton label="Put it away" onClick={() => { close(); onClose(); }}><X aria-hidden /></IconButton>
              </div>
            </div>
          )}
        />
      </Island>
    </>
  );
}

/** The room getting dark, in a small picture of it. When it has, there's a moon left on. */
function Night({ className }: { className?: string }) {
  const { asleep } = useSleep();
  return (
    <span aria-hidden className={cn("noct-night", className)}>
      <Dark much={0.84} />
      {asleep && <Moon className="noct-night-moon" fill="currentColor" strokeWidth={0} />}
    </span>
  );
}
/** Said once, for whoever can't see the moon. */
function Asleep() {
  const { asleep } = useSleep();
  const projector = useProjector();
  return <p role="status" className="sr-only">{asleep && `${filmOf(projector.showing.film!).title} has stopped, and kept your place at ${clock(projector.at)}. Good night.`}</p>;
}

/** What's on, again, smaller. */
function Mirror() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { canvas: picture } = useProjector();
  const turn = useRef(0);
  useTick(() => {
    const it = canvas.current;
    if (!it || !picture.width || (turn.current++ % 3 && it.dataset.drawn)) return;
    it.dataset.drawn = "";
    it.getContext("2d")!.drawImage(picture, 0, 0, it.width, it.height);
  });
  return <canvas ref={canvas} aria-hidden width={400} height={200} />;
}
