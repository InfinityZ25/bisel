import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronRight } from "lucide-react";

import { finer, fresh } from "../fine.js";
import { lightOf } from "../light.js";
import { hasCard } from "../scene.js";
import type { Frame, Game } from "./game.js";
import { BRAWL, shapeOf } from "./shapes.js";
import { createStage } from "./stage.js";
import { landsOf } from "./view.js";

/** How far from you a finger is, in pixels, before you go as fast as you can. */
const FULL = 110;
/** How far a finger draws the chart along, in pixels, before the next one's in front. */
const DRAWN = 64;
/** What there is to see, and where to go in it. Held on to, you go towards the finger. */
export const View = memo(function View({ game }: { game: Game }) {
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  /** How near the edges the sign may come: from the top, the bottom and the sides. */
  const clear = useRef([86, 74, 34]);
  const you = useRef<Frame["you"]>({ x: 0.5, y: 0.5 });
  const finger = useRef<{ id: number; x: number; y: number } | null>(null);
  /** Where a finger came down on the chart, and from where it's drawing it on. */
  const drawing = useRef<{ id: number; from: number; at: number } | null>(null);
  /** What's shooting, for as long as it's down. */
  const shooting = useRef<number | null>(null);
  const [blind, setBlind] = useState(false);

  useEffect(() => {
    const element = canvas.current!;
    const stage = createStage(element, shapeOf, hasCard);
    let fine = fresh();
    let [worst, usual, rest, waited] = [0, 16, 0, 0];
    let first = 0;
    let lands = "";
    /** Who may be about there. Asked for as soon as you're down, and long before they're seen. */
    let met = false;
    if (!stage) setBlind(true);

    const measure = () => {
      const { clientWidth, clientHeight } = pane.current!;
      const { paddingTop, paddingBottom, paddingLeft } = getComputedStyle(pane.current!);
      clear.current = [paddingTop, paddingBottom, paddingLeft].map(parseFloat);
      game.again({ aspect: clientWidth / Math.max(1, clientHeight) });
    };
    const dress = () => game.again({ stripe: lightOf(element, "--bisel-accent", 0.72) });
    const forget = game.each(({ picture, trip, mark: to, you: me, seconds }) => {
      you.current = me;
      const [wide, tall] = [pane.current!.clientWidth, pane.current!.clientHeight];
      point(mark.current!, to, wide, tall, clear.current);
      // The finger stays where it is, and what's under it moves on.
      if (finger.current) steer();
      if (!stage) return;
      if (!stage.ready()) {
        if (stage.broken()) setBlind(true);
        // Nobody's asked for another picture, and this one hasn't been drawn.
        else if (!seconds) first ||= requestAnimationFrame(() => ((first = 0), game.again()));
        return;
      }
      waited += seconds;
      worst = Math.max(worst, seconds * 1000);
      // Without a card to draw it a picture takes longer than all the rest. Then there are fewer of them, and the trip goes on.
      if (seconds && waited * 1000 < rest) return;
      if (seconds) {
        usual += (worst - usual) * 0.25;
        rest = usual > (rest ? 40 : 120) ? usual * 2 : 0;
        fine = finer(fine, usual > 120 ? usual : Math.min(worst, 120), waited, { calmly: false, least: 0.42 });
      }
      stage.draw(picture, fine.share);
      // The next one's made as soon as they've chosen it, in the dark between two pictures, and not when it's coming up.
      const all = landsOf(trip);
      if (all.join() !== lands) {
        lands = all.join();
        stage.forget((name) => name.startsWith("land") && !all.includes(name));
        all.forEach(stage.load);
      }
      if (!met && trip.world.index && (trip.chapter === "landed" || trip.chapter === "walk")) (met = true), BRAWL.forEach(stage.load);
      waited = worst = 0;
      if (element.dataset.painted === undefined) element.dataset.painted = "";
    });
    const sizes = new ResizeObserver(measure);
    sizes.observe(pane.current!);
    const looks = new MutationObserver(dress);
    looks.observe(document.documentElement, { attributeFilter: ["data-appearance", "style", "class"] });
    dress();
    // Now, while there's nothing to miss, and not when the ground's coming up.
    const early = setTimeout(() => stage && ["chute", "water"].forEach(stage.load), 1800);
    return () => {
      clearTimeout(early);
      cancelAnimationFrame(first);
      forget();
      sizes.disconnect();
      looks.disconnect();
      stage?.stop();
    };
  }, [game]);

  const steer = () => {
    const to = finger.current;
    if (!to) return;
    const box = pane.current!.getBoundingClientRect();
    const [dx, dy] = [to.x - box.left - you.current.x * box.width, box.top + you.current.y * box.height - to.y];
    const off = Math.hypot(dx, dy);
    const much = off < 18 ? 0 : Math.min(1, off / FULL) / off;
    game.point([dx * much, dy * much]);
  };
  /** What it's pointed at, from 0 to 1. */
  const look = ({ clientX, clientY }: PointerEvent) => {
    const { left, top, width, height } = pane.current!.getBoundingClientRect();
    game.look([(clientX - left) / width, (clientY - top) / height]);
  };
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    const touch = event.pointerType !== "mouse";
    if (event.button === 2 && game.dashes()) return look(event), game.dash(true, "aim"), game.dash(false);
    if (event.button || finger.current || drawing.current || shooting.current !== null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    look(event);
    if (game.shoots(touch)) return (shooting.current = event.pointerId), game.shoot("picture", true);
    if (game.grab()) return;
    if (game.shown().choice) return void (drawing.current = { id: event.pointerId, from: event.clientX, at: event.clientX });
    finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    steer();
  };
  const onMove = (event: PointerEvent) => {
    // A mouse points without being pressed. A finger only does while it's down, and the one that walks doesn't.
    if (event.pointerType === "mouse" || shooting.current === event.pointerId) look(event);
    const draws = drawing.current;
    if (draws?.id === event.pointerId) {
      const steps = Math.trunc((draws.at - event.clientX) / DRAWN);
      if (steps) (draws.at -= steps * DRAWN), game.choose(steps, true);
      return;
    }
    if (finger.current?.id === event.pointerId) Object.assign(finger.current, { x: event.clientX, y: event.clientY });
  };
  const onUp = (event: PointerEvent) => {
    if (shooting.current === event.pointerId && event.type !== "lostpointercapture") {
      shooting.current = null;
      return game.shoot("picture", false), void (event.pointerType === "mouse" || game.look(null));
    }
    const draws = drawing.current;
    if (draws?.id === event.pointerId && !(event.type === "lostpointercapture" && event.target !== event.currentTarget)) {
      drawing.current = null;
      // One that only came down there means whatever stands on that side.
      const across = (event.clientX - pane.current!.getBoundingClientRect().left) / pane.current!.clientWidth;
      if (event.type === "pointerup" && Math.abs(event.clientX - draws.from) < 10 && Math.abs(across - 0.5) > 0.16) game.choose(Math.sign(across - 0.5), true);
      return;
    }
    // A finger belongs to what it touched first, and that's told when it's taken over. It hasn't let go.
    if (finger.current?.id !== event.pointerId || (event.type === "lostpointercapture" && event.target !== event.currentTarget)) return;
    finger.current = null;
    game.point(null);
    if (event.pointerType !== "mouse") game.look(null);
  };
  return (
    <div ref={pane} className="aboard-window" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp} onPointerLeave={(event) => event.pointerType === "mouse" && shooting.current === null && game.look(null)} onContextMenu={(event) => event.preventDefault()}>
      <canvas ref={canvas} aria-hidden />
      {blind && <p className="aboard-blind">This browser can’t draw it. Everything still works: the words say what’s going on, and the arrow says where.</p>}
      <div ref={mark} aria-hidden hidden className="aboard-mark"><i><ChevronRight /></i><span /><b /></div>
    </div>
  );
});

/** Over the place itself, or at the edge of the window on the way there. */
function point(element: HTMLElement, to: Frame["mark"], wide: number, tall: number, [top, foot, side]: number[]) {
  // Where it's done, the button says so already.
  const shows = Boolean(to) && !to!.here;
  if (element.hidden === shows) element.hidden = !shows;
  if (!to || !shows) return;
  const [x, y] = [to.x * wide, to.y * tall - 26];
  const [ex, ey] = [Math.min(wide - side, Math.max(side, x)), Math.min(tall - foot, Math.max(top, y))];
  const off = Math.hypot(x - ex, y - ey) > 8;
  const [name, far] = [element.children[1], element.children[2]];
  if (name.textContent !== to.name) name.textContent = to.name;
  const metres = to.far > 3.5 ? `${Math.round(to.far)} m` : "";
  if (far.textContent !== metres) far.textContent = metres;
  element.toggleAttribute("data-off", off);
  element.dataset.side = ex > wide * 0.66 ? "end" : ex < wide * 0.33 ? "start" : "middle";
  element.style.transform = `translate(${ex.toFixed(1)}px, ${ey.toFixed(1)}px)`;
  (element.firstElementChild as HTMLElement).style.rotate = off ? `${Math.atan2(y - ey, x - ex).toFixed(3)}rad` : "90deg";
}
