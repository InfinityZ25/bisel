import { Button, ButtonLink, Scene, SceneLayer, still } from "@bisel/react";
import { Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import { minutes, type Film } from "./films.js";
import { useWatcher } from "./house.js";
import { resumeAt } from "./model.js";
import type { ReelId } from "./reels.js";
import { Still } from "./still.js";
import { fetchReel } from "./thread.js";
import { useLightOf } from "./wearing.js";
import { windows, type Dressing } from "./windows.js";

/** So long a look is long enough, in seconds: then it goes back to how it was hung. */
const [LONG, BACK] = [14, 0.9];

/** One clock for the layers of a picture. It goes while somebody's looking at it from near, and then it's a picture again. */
function createWindow() {
  const drawings = new Set<(seconds: number) => void>();
  let [frame, before, on, back] = [0, 0, 0, 0];
  const step = (now: number) => {
    const took = Math.min(0.1, (now - (before || now)) / 1000);
    before = now;
    if (!back && (on += took) > LONG) back = on;
    if (back) on = Math.max(0, on - (back / BACK) * took);
    for (const draw of drawings) draw(on);
    frame = back && !on ? 0 : requestAnimationFrame(step);
    if (!frame) before = 0;
  };
  const start = () => void (frame ||= requestAnimationFrame(step));
  return {
    moves: (draw: (seconds: number) => void) => {
      drawings.add(draw);
      return () => void drawings.delete(draw);
    },
    go() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      back = 0;
      start();
    },
    /** Back to the second it was hung at, by the way it came. */
    rest() {
      if (!on) return;
      back = on;
      start();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = before = 0;
    },
    get on() {
      return on;
    },
  };
}

/** What's written on it comes off towards you, and is gone, while the picture goes its own way. */
function liftOff(name: HTMLElement) {
  if (still()) return;
  const house = name.closest<HTMLElement>(".noct")!;
  const [at, frame, { fontSize, color }] = [name.getBoundingClientRect(), house.getBoundingClientRect(), getComputedStyle(name)];
  const copy = name.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.setAttribute("aria-hidden", "true");
  copy.classList.add("noct-lifted");
  Object.assign(copy.style, { left: `${at.left - frame.left}px`, top: `${at.top - frame.top}px`, width: `${at.width}px`, fontSize, color });
  house.append(copy);
  const gone = copy.animate([{ transform: "none", opacity: 1 }, { transform: "scale(1.14)", opacity: 0 }], { duration: 240, easing: "cubic-bezier(0.3, 0, 0.6, 1)", fill: "forwards" });
  gone.onfinish = gone.oncancel = () => copy.remove();
}

/** What's in the window: one film with its name standing in the middle of it, behind what's nearest. What's chosen from here comes out of here. */
export function Hero({ film, onOpen, onPlay }: { film: Film; onOpen: (from: Element) => void; onPlay: (from: Element) => void }) {
  const who = useWatcher();
  const at = resumeAt(who, film.id);
  const [clock] = useState(createWindow);
  const root = useRef<HTMLElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const { dusk, ink, made, wide, tall } = windows[film.id as ReelId];
  /** As it's hung in a window of this shape. The styles change over at the same one. The layers it's drawn on are larger than the window. */
  const [hanging] = useState(() => (inside: Element) => {
    const { clientWidth: width, clientHeight: height } = inside.closest(".noct-window")!;
    const layer = inside.closest<HTMLElement>(".bisel-scene-layer");
    return { ...(width < height * 1.5 ? tall : wide), frame: { left: -(layer?.offsetLeft ?? 0), top: -(layer?.offsetTop ?? 0), width, height } };
  });
  /** Hung in shares of the window, and never so large that there's no room left for the words under it. */
  const hung = (which: string, { name: [across, down, size], lines }: Dressing["wide"]) => ({ [`--${which}-x`]: `${across * 100}cqw`, [`--${which}-y`]: `${down * 100}cqh`, [`--${which}-size`]: `min(${size}cqw, ${size * 0.722 * (which === "tall" ? 1 : 9)}cqh, (${100 - down * 100}cqh - var(--noct-words)) / ${lines.length * 0.9})` });
  useEffect(() => clock.stop, [clock]);
  const leave = (how: (from: Element) => void) => {
    // Whoever watched it for a while takes it as it is by now.
    root.current!.dataset.second = String(hanging(root.current!).second + clock.on);
    clock.stop();
    liftOff(name.current!);
    how(root.current!);
  };
  return (
    <section
      ref={root}
      aria-labelledby="noct-window"
      data-appearance="dark"
      data-seat={film.id}
      data-second={wide.second}
      style={{ ...useLightOf(film), ...hung("wide", wide), ...hung("tall", tall), "--dusk": dusk, "--ink": ink } as CSSProperties}
      className="noct-window bisel-theme bg-canvas text-ink"
      onPointerEnter={(event) => event.pointerType === "mouse" && clock.go()}
      onPointerLeave={clock.rest}
    >
      <Scene follow={["hand", "scroll"]} travel={0.8} shadows={false} className="noct-window-scene size-full">
        <SceneLayer depth={0.8}><Still film={film.id} at={hanging} part="back" moves={clock.moves} className="absolute inset-0" /></SceneLayer>
        <SceneLayer depth={0.35}>
          <span aria-hidden className="noct-window-dusk" />
          <h2 id="noct-window" ref={name} data-made={made} className="noct-name">
            {[wide, tall].map(({ lines }, index) => <span key={index} aria-hidden={index > 0 || undefined} data-for={index ? "tall" : "wide"}>{lines.map((line, row) => <span key={line} className="block">{line}{row < lines.length - 1 && " "}</span>)}</span>)}
          </h2>
        </SceneLayer>
        <SceneLayer depth={-0.25}><Still film={film.id} at={hanging} part="front" moves={clock.moves} className="absolute inset-0" /></SceneLayer>
      </Scene>
      <span aria-hidden className="noct-window-foot" />
      <div className="noct-window-say">
        <p className="max-w-[46ch] text-title text-pretty">{film.line}</p>
        <p className="mt-1 text-small text-ink-2">{film.director}, {film.year} · {minutes(film.long)}</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Button variant="primary" size="lg" icon={<Play aria-hidden fill="currentColor" />} onPointerEnter={() => fetchReel(film.id)} onClick={() => leave(onPlay)}>{at ? <span>Carry on<span className="noct-window-left">, {minutes(film.long - at)} left</span></span> : "Watch"}</Button>
          <ButtonLink
            href={`#film/${film.id}`}
            size="lg"
            onClick={(event: MouseEvent) => {
              // In another tab, or saved for later, it's an address like any other.
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              leave(onOpen);
            }}
          >About it</ButtonLink>
        </div>
      </div>
    </section>
  );
}
