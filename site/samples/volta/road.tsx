/* The canvas the road is drawn on. It draws when the world has a frame for it, and at no other time. */
import { prefersReducedMotion, useAppearance } from "@bisel/react";
import { useEffect, useRef, type RefObject } from "react";

import { getCar } from "./garage.js";
import { BATTERY } from "./model/drive.js";
import { asked } from "./place.js";
import { near } from "./scene/bay.js";
import { bringStop, makeScene, type SceneView } from "./scene/scene.js";
import { world } from "./world.js";

/** More dots than this and it's the dots that take the time. */
const MOST = 4_600_000;
/** What a slower machine gets instead, one step at a time: how many dots to a pixel, and how long a frame may take before there are fewer. */
const STEPS = [{ most: Infinity, slow: 0.024 }, { most: 1, slow: 0.045 }, { most: 0.7, slow: 0.045 }, { most: 0.5, slow: Infinity }];
/** For so many seconds on end, that is. */
const PATIENCE = 2.4;
const FIGURE = '640 100px "Geist Variable"';

export function RoadView({ driver, figure, onSwipe, className }: { /** The part of the glass that's the driver's own. */ driver: RefObject<HTMLElement | null>; /** What says the figure to whoever can't see it: it's kept where the figure is. */ figure: RefObject<HTMLElement | null>; onSwipe: (way: 1 | -1) => void; className?: string }) {
  const from = useRef<[x: number, y: number] | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gleam = useRef<HTMLElement>(null);
  const scene = useRef<SceneView | null>(null);
  const [appearance] = useAppearance();
  useEffect(() => {
    const element = canvas.current!;
    const shine = gleam.current!.style;
    const said = figure.current!.style;
    let stands = "";
    /** Only when it's somewhere else altogether: on every frame it would cost more than the road does. */
    const mark = () => {
      const { left, top, width, height } = view.box;
      const now = [left, top, width, height].map((each) => Math.round(each / 6) * 6);
      if (now.join() === stands) return;
      stands = now.join();
      Object.assign(said, { left: `${now[0]}px`, top: `${now[1]}px`, width: `${now[2]}px`, height: `${now[3]}px` });
    };
    const view = (scene.current = makeScene(element));
    let ready = false;
    let on = false;
    /** Which of the steps it's on, and for how long frames have been taking too long there. */
    let step = 0;
    let late = 0;
    // A picture of it is taken as it's meant to be, however long that takes.
    const { picture, fast } = asked();
    const shown = () => {
      const { drive, road, session, clock, lids, napping } = world;
      const plugged = getCar().plugged;
      return { clock, lids, quick: napping || fast, drive, road, mode: getCar().mode, text: plugged ? String(Math.round((drive.energy / BATTERY) * 100)) : String(Math.round(drive.speed * 3.6)), awake: on && !getCar().locked, calm: prefersReducedMotion(), charge: plugged ? { full: drive.energy / BATTERY, limit: getCar().limit, power: session?.power ?? 0, post: Math.abs(road.charger.metres - drive.at) < 20 } : null };
    };
    const size = () => {
      const box = element.getBoundingClientRect();
      const part = driver.current?.getBoundingClientRect();
      if (!part || !box.width || !box.height) return;
      const most = Math.sqrt(MOST / (box.width * box.height));
      view.resize(box.width, box.height, Math.min(devicePixelRatio, 2, Math.max(1, most), STEPS[step].most), { left: part.left - box.left, width: part.width });
      view.repaint(true);
      view.draw(shown(), 0);
      mark();
    };
    const draw = (seconds: number, took: number) => {
      if (!ready) return false;
      // A machine that can't keep up gets fewer dots. It's still the same road.
      if (seconds > 0 && !picture) {
        late = world.pace > STEPS[step].slow ? late + took : 0;
        if (late > PATIENCE) {
          step++;
          late = 0;
          size();
        }
      }
      const more = view.draw(shown(), seconds);
      // The sun runs along the rim of the glass while the road turns under it.
      const { x, much } = view.gleam;
      if (much > 0.01) shine.transform = `translateX(${x.toFixed(1)}px)`;
      shine.opacity = (much * 0.85).toFixed(3);
      mark();
      return more;
    };
    const watch = new ResizeObserver(() => ready && size());
    let off = () => {};
    // What there is at a charger comes after the road, unless that's where it stands.
    const there = getCar().plugged || near(world.road, world.drive.at);
    void Promise.all([document.fonts.load(FIGURE).catch(() => {}), there && bringStop()]).then(() => {
      if (scene.current !== view) return;
      ready = true;
      size();
      element.dataset.ready = "";
      off = world.onFrame(draw);
      // It lights up once it's there to be seen.
      on = true;
      watch.observe(element);
      watch.observe(driver.current!);
      if (!there) void bringStop();
    });
    const unpaint = world.onPaint(() => ready && view.repaint());
    return () => {
      scene.current = null;
      off();
      unpaint();
      watch.disconnect();
    };
  }, [driver, figure]);
  // Day and night come from the page or from the computer it's on, and the colours are there a moment after.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => world.repaint(), 0);
    };
    later();
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", later);
    return () => {
      clearTimeout(timer);
      dark.removeEventListener("change", later);
    };
  }, [appearance]);
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden
        className={className}
        onPointerDown={({ clientX, clientY }) => (from.current = [clientX, clientY])}
        onPointerUp={({ clientX, clientY }) => {
          const [x, y] = from.current ?? [clientX, clientY];
          from.current = null;
          if (Math.abs(clientX - x) > 48 && Math.abs(clientX - x) > 2 * Math.abs(clientY - y)) onSwipe(clientX > x ? 1 : -1);
        }}
        onPointerCancel={() => (from.current = null)}
      />
      <i ref={gleam} aria-hidden className="volta-gleam" />
    </>
  );
}
