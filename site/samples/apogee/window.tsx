import { cn } from "bisel";
import { Suspense, lazy, memo, useEffect, useRef, useState, type RefObject } from "react";

import { look, written, type Light } from "./camera.js";
import type { Day } from "./day.js";
import { finer, fresh } from "./fine.js";
import { isDark, isLent } from "./night.js";
import type { Run } from "./run.js";
import type { Scene } from "./scene.js";

const Flat = lazy(() => import("./flat.js"));

/** A colour of the theme's as light: as much of each as it takes to make it, the most of them all of it. */
function lightOf(element: HTMLElement, name: string, most: number): [number, number, number] {
  const probe = Object.assign(document.createElement("span"), { hidden: true });
  probe.style.color = `var(${name})`;
  element.append(probe);
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  pen.fillRect(0, 0, 1, 1);
  const parts = [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((value) => (value / 255) ** 2.2);
  const top = Math.max(...parts, 0.01);
  // Lit, a colour is deeper than it is on paper.
  return parts.map((value) => (value / top) ** 1.2 * most) as [number, number, number];
}

/**
 * What's outside. It's drawn as large as the whole page and the console stands
 * in front of it, so that when the console goes down there's more to see, and
 * nothing has to be measured again.
 */
export const Window = memo(function Window({ run, desk, calm, className }: { run: Run; desk: RefObject<HTMLElement | null>; calm: () => boolean; className?: string }) {
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const element = canvas.current!;
    let scene: Scene | null = null;
    let gone = false;
    let light: Light = { glow: [1, 0.45, 0.13], bad: [1, 0.1, 0.05], stripe: [0.7, 0.28, 0.06] };
    let fine = fresh();
    let dark = isDark();
    /** How much of the pane is over the console: now, and where it's going. */
    let [seen, goal] = [1, 1];
    let [time, frame, waited] = [0, 0, 0];
    /** The longest frame since the last picture, what's usual, both in milliseconds, and how long until there's another. */
    let [worst, usual, rest] = [0, 16, 0];

    const measure = () => {
      const [frame_, plate] = [pane.current, desk.current];
      if (!frame_ || !plate) return;
      const tall = frame_.offsetHeight;
      goal = plate.offsetLeft > frame_.offsetLeft + 40 || !tall ? 1 : Math.min(1, Math.max(0.2, (plate.offsetTop - frame_.offsetTop) / tall));
    };
    const paint = (day: Day, share?: number) => {
      const aspect = element.clientWidth / Math.max(1, element.clientHeight);
      // The figures by the water say what the clock on the console says, whatever the time is by now.
      const { day: told, stations } = run.shown();
      const view = look(day, { aspect: aspect / seen, dark, time, text: written(told), light, alarm: told.phase === "final" && stations.some(({ says }) => says === "no") });
      // Drawn for what's seen, and then put where that is on the whole of it.
      const [x, y] = view.at;
      Object.assign(view, { at: [x * seen, 1 - seen + y * seen], scale: view.scale * seen, wide: view.wide / seen, horizon: 1 - seen + view.horizon * seen, hidden: Math.max(0, 1 - seen - 24 / Math.max(1, element.clientHeight)) });
      scene?.draw(view, share);
    };
    // A new size and a new light in the same frame are still one picture.
    let due = 0;
    const still = () => {
      due ||= requestAnimationFrame(() => {
        due = 0;
        measure();
        seen = goal;
        paint(run.shown().mission.day);
      });
    };
    const dress = () => {
      dark = isDark() && !isLent();
      light = { glow: lightOf(element, "--bisel-lamp-accent", 1), bad: lightOf(element, "--bisel-lamp-bad", 1), stripe: lightOf(element, "--bisel-accent", 0.72) };
      still();
    };

    void import("./scene.js").then(({ createScene }) => {
      if (gone) return;
      scene = createScene(element, getComputedStyle(element).fontFamily);
      if (!scene) return setFlat(true);
      void document.fonts.ready.then(() => !gone && dress());
    });
    const forget = run.each((day, seconds) => {
      // Another day, and another chance.
      if (!seconds) return (fine = fresh()), still();
      seen += (goal - seen) * (1 - Math.exp(-seconds / 0.24));
      frame += 1;
      waited += seconds;
      worst = Math.max(worst, seconds * 1000);
      const slow = calm();
      if (!slow) time += seconds;
      // The sea is as good at half the rate. Someone who'd rather not see things move gets a picture a second.
      const calmly = day.phase === "count";
      if (slow ? waited < 1 && day.phase !== "lost" : calmly && frame % (fine.slower ? 4 : 2)) return;
      // Without a card to draw it, a picture takes longer than all the rest together. Then there are fewer of them, and the count goes on.
      if (waited * 1000 < rest) return;
      usual += (worst - usual) * 0.25;
      rest = usual > (rest ? 30 : 120) ? usual * 3 : 0;
      if (slow) seen = goal;
      // One long frame is a hitch, and no reason to draw it any worse.
      fine = finer(fine, usual > 120 ? usual : Math.min(worst, 120), waited, { calmly, least: calmly ? 1 / Math.min(2, devicePixelRatio || 1) : 0.36 });
      paint(day, fine.share);
      waited = worst = 0;
    });
    const sizes = new ResizeObserver(() => {
      const before = goal;
      measure();
      // The console going up or down is followed as it goes. Anything else is a new size, there and then.
      if (before === goal || run.shown().still || ["ready", "scrubbed"].includes(run.shown().day.phase)) still();
    });
    sizes.observe(pane.current!);
    if (desk.current) sizes.observe(desk.current);
    const looks = new MutationObserver(dress);
    looks.observe(document.documentElement, { attributeFilter: ["data-appearance", "style", "class"] });
    // A picture drawn while nobody could see it may have been thrown away.
    const seenAgain = () => void (document.hidden || still());
    element.addEventListener("transitionend", seenAgain);
    document.addEventListener("visibilitychange", seenAgain);
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", dress);
    return () => {
      gone = true;
      cancelAnimationFrame(due);
      forget();
      sizes.disconnect();
      looks.disconnect();
      media.removeEventListener("change", dress);
      element.removeEventListener("transitionend", seenAgain);
      document.removeEventListener("visibilitychange", seenAgain);
      scene?.stop();
    };
  }, [run, desk, calm]);

  return (
    <div ref={pane} className={cn("apogee-window", className)}>
      <canvas ref={canvas} aria-hidden />
      {flat && <Suspense><Flat run={run} /></Suspense>}
    </div>
  );
});
