import { createSpring, followPress, holdCursor, prefersReducedMotion, rubberband, swallowClick, useRelease, velocityTracker, type LiveSpring } from "@bisel/react";
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type Ref } from "react";

import { Cart, inkOf } from "./cart.js";
import { Face } from "./face.js";
import type { Game } from "./games.js";
import { useBeforePaint } from "./hooks.js";
import { whoIsAt } from "./people.js";
import { alongside, dragged, letGo, lightAt, standing, type Sizes } from "./shelf.js";

/** What's written on every picture of one cartridge as it moves. */
type Parts = { berth: HTMLElement; button: HTMLElement; box: HTMLElement; fronts: HTMLElement; spines: HTMLElement[]; shades: HTMLElement[]; /** How much of each spine there is. */ shown: number[]; edges: HTMLElement[]; pool: HTMLElement; shadow: HTMLElement; gap: HTMLElement; /** Whoever is looking over it, and their hands. */ over: HTMLElement[]; order: number; seen: boolean | null };

export type ShelfHandle = {
  /** Knocks it against its end: there's nothing further that way. */
  bump: (way: -1 | 1) => void;
  /** Where a cartridge stands, or will once the shelf is still: its middle, and how far round it is. */
  at: (index: number) => { x: number; y: number; turn: number };
  /** Goes along with a hand that's somewhere else, on the machine's edge. The place may be between two. `null` when it's let go. */
  along: (place: number | null) => void;
};

export type ShelfProps = {
  ref?: Ref<ShelfHandle>;
  games: Game[];
  sizes: Sizes;
  width: number;
  chosen: number;
  /** Not on the shelf: it's in the hand, or in the slot. */
  away: readonly (string | null | undefined)[];
  /** The one that's in the slot: there it is, and not here, that the light goes to. */
  slot?: string | null;
  /** It has been dragged so far that this one has the light. */
  onChoose: (index: number) => void;
  onPress: (index: number) => void;
  /** Pulled up or down out of its row, by a hand that's still on it. */
  onPull?: (index: number, press: PointerEvent, from: { x: number; y: number }) => void;
  /** Where the light is, on every picture while it moves. */
  onLight?: (x: number, place: number) => void;
  hidden?: boolean;
};

const [sin, cos, abs] = [Math.sin, Math.cos, Math.abs];

export function Shelf({ ref, games, sizes, width, chosen, away, slot, onChoose, onPress, onPull, onLight, hidden }: ShelfProps) {
  const root = useRef<HTMLUListElement>(null);
  const parts = useRef<Parts[]>([]);
  const place = useRef<LiveSpring | null>(null);
  const knock = useRef<LiveSpring | null>(null);
  const release = useRelease();
  /** It's under a hand, here or on the machine's edge: where it goes is the hand's to say. */
  const led = useRef(false);
  const latest = useRef({ sizes, width, onLight, chosen, count: games.length });

  const draw = () => {
    const { sizes, width, onLight, count } = latest.current;
    const now = place.current?.value ?? latest.current.chosen;
    const light = lightAt(now, count, width, sizes) + (knock.current?.value ?? 0);
    const { unit, depth, foot, eye, far } = sizes;
    parts.current.forEach((part, index) => {
      const from = index - now;
      const { x, turn, near, lit } = standing(from, sizes);
      const at = light + x;
      const angle = (turn * Math.PI) / 180;
      const [side, front] = [abs(sin(angle)), abs(cos(angle))];
      const across = depth * side + sizes.width * front;
      const seen = at + across > -40 && at - across < width + 40;
      // Out of sight nothing of it is painted. Its button stays: a quick thumb gets there before the shelf does.
      if (seen !== part.seen) for (const each of [part.box, part.pool, part.shadow, ...part.over]) each.style.visibility = seen ? "" : "hidden";
      part.seen = seen;
      const order = 200 - Math.round(abs(from) * 2);
      if (order !== part.order) part.berth.style.zIndex = String((part.order = order));
      const up = near * 12 * unit;
      part.berth.style.transform = `translate(${(at - sizes.width / 2).toFixed(2)}px, ${foot - sizes.height}px)`;
      if (!seen) return;
      // Whatever is nearest of it stands in line with the rest, so the one that faces you is drawn exactly as large as it is.
      const back = -(depth * front + sizes.width * side) / 2 - (1 - near) * 34 * unit;
      const [right, down] = [at - width / 2, foot - sizes.height / 2 - eye];
      part.box.style.transform = `translate(${(-right).toFixed(2)}px, ${(-down).toFixed(2)}px) perspective(${far}px) translate3d(${right.toFixed(2)}px, ${(down - up).toFixed(2)}px, ${back.toFixed(2)}px) rotateY(${turn.toFixed(3)}deg)`;
      part.button.style.transform = `translateY(${(-up).toFixed(1)}px) scaleX(${(across / sizes.width).toFixed(4)})`;
      // One light, and it hangs before the chosen one: the others are lit on the side that's turned to it.
      part.fronts.style.opacity = (near > 0.999 ? 0 : (1 - lit * 0.75) * (0.35 + 0.65 * side)).toFixed(3);
      for (const shade of part.shades) shade.style.opacity = (0.9 * (1 - lit)).toFixed(3);
      part.spines.forEach((spine, which) => {
        const shown = near > 0 ? alongside(which ? 1 : -1, angle, right, sizes) : 1;
        if (shown !== part.shown[which]) spine.style.opacity = String((part.shown[which] = shown));
      });
      part.edges.forEach((edge, which) => {
        const facing = cos(angle + ((which ? 1 : -1) * Math.PI) / 4);
        edge.style.opacity = (0.16 + 0.84 * Math.max(0, facing) ** 5 * lit).toFixed(3);
      });
      part.pool.style.opacity = part.gap.style.opacity = near.toFixed(3);
      // Further back is nearer to the height of the eye.
      const higher = (foot - sizes.height - eye) * (1 - far / (far + (1 - near) * 34 * unit));
      for (const each of part.over) each.style.transform = `translateY(${(-up - higher).toFixed(1)}px)`;
      part.shadow.style.transform = `translateY(${(up * 0.4).toFixed(1)}px) scale(${((across / sizes.width) * (1 - near * 0.06)).toFixed(3)}, ${(1 - near * 0.25).toFixed(3)})`;
      part.shadow.style.opacity = (0.55 + 0.45 * side).toFixed(3);
    });
    onLight?.(light, now);
  };
  const drawLatest = useRef(draw);

  useBeforePaint(() => {
    latest.current = { sizes, width, onLight, chosen, count: games.length };
    drawLatest.current = draw;
  });
  useBeforePaint(() => {
    parts.current = [...root.current!.children].map((berth) => {
      const of = <E extends HTMLElement>(query: string) => [...berth.querySelectorAll<E>(query)];
      return { berth: berth as HTMLElement, button: of("button")[0], box: of(".con-cart")[0], fronts: of(".con-front > [data-shade]")[0], spines: of(".con-spine"), shades: of(".con-spine > [data-shade]"), shown: [1, 1], edges: of("[data-edge]"), pool: of(".con-pool")[0], shadow: of(".con-under")[0], gap: of(".con-gap")[0], over: of("[data-over]"), order: -1, seen: null };
    });
    place.current = createSpring(latest.current.chosen, () => drawLatest.current(), 0.0015);
    knock.current = createSpring(0, () => drawLatest.current(), 0.2);
    drawLatest.current();
    return () => {
      place.current?.stop();
      knock.current?.stop();
    };
  }, [games]);
  // A new size is a new drawing, and not a movement.
  useBeforePaint(() => drawLatest.current(), [sizes, width]);
  useEffect(() => {
    if (place.current && !led.current && place.current.target !== chosen) place.current.to(chosen, { response: 0.36, damping: 0.86 });
  }, [chosen]);

  useImperativeHandle(ref, () => ({
    bump: (way) => {
      if (!prefersReducedMotion()) knock.current?.to(0, { response: 0.3, damping: 0.42, velocity: way * 620 * latest.current.sizes.unit });
    },
    at: (index) => {
      const { sizes, width, chosen, count } = latest.current;
      const { x, turn, near } = standing(index - chosen, sizes);
      return { x: lightAt(chosen, count, width, sizes) + x, y: sizes.foot - sizes.height / 2 - near * 12 * sizes.unit, turn };
    },
    along: (to) => {
      const spring = place.current!;
      led.current = to !== null;
      if (to === null) spring.to(latest.current.chosen, { response: 0.36, damping: 0.86 });
      // Set down far away, it comes to the hand. Once it's there it stays under it.
      else if (abs(to - spring.value) > 0.6) spring.to(to, { response: 0.2 });
      else spring.jump(to);
    },
  }));

  const onPointerDown = (press: ReactPointerEvent) => {
    if (press.button !== 0 || !press.isPrimary) return;
    const spring = place.current!;
    const start = { x: press.clientX, at: spring.value };
    const speed = velocityTracker();
    let taken: (() => void) | null = null;
    let told = latest.current.chosen;
    const last = games.length - 1;
    release.current?.();
    release.current = followPress(press, (event) => {
      const by = event.clientX - start.x;
      if (!taken) {
        const down = event.clientY - press.clientY;
        if (abs(down) > 10 && abs(down) > abs(by) * 1.2) {
          const index = Number((press.target as Element).closest<HTMLElement>("[data-place]")?.dataset.place ?? -1);
          release.current?.();
          release.current = null;
          if (index !== latest.current.chosen || !onPull) return;
          swallowClick();
          return onPull(index, event, { x: press.clientX, y: press.clientY });
        }
        if (abs(by) < 6 || abs(down) > abs(by)) return;
        taken = holdCursor("grabbing");
        led.current = true;
        root.current!.setPointerCapture(event.pointerId);
        start.x = event.clientX;
        start.at = spring.value;
      }
      const to = start.at + dragged(event.clientX - start.x, latest.current.sizes);
      speed.add(event.timeStamp, to);
      spring.jump(to < 0 ? -rubberband(-to, 3) : to > last ? last + rubberband(to - last, 3) : to);
      const nearest = Math.min(last, Math.max(0, Math.round(to)));
      if (nearest !== told) onChoose((told = nearest));
    }, () => {
      release.current?.();
      release.current = null;
      if (!taken) return;
      taken();
      led.current = false;
      swallowClick();
      const velocity = speed.velocity();
      const goal = letGo(spring.value, velocity, games.length);
      spring.to(goal, { response: 0.42, damping: 0.86, velocity });
      if (goal !== told) onChoose(goal);
    });
  };

  return (
    <ul ref={root} aria-label="Shelf" data-zone="shelf" data-own inert={hidden} onPointerDown={onPointerDown} className="con-shelf" style={{ "--w": `${sizes.width}px`, "--h": `${sizes.height}px`, "--d": `${sizes.depth}px` } as CSSProperties}>
      {games.map((game, index) => {
        const friend = whoIsAt(game.slug);
        return (
          <li key={game.slug} data-away={away.includes(game.slug) || undefined} className="con-berth" style={inkOf(game)}>
            <div aria-hidden className="con-pool" />
            <div aria-hidden className="con-under" />
            <div aria-hidden className="con-gap"><b>{game.name}</b></div>
            {/* Whoever is playing it looks over the top, to wherever the light is, as everybody here does. */}
            {friend && <div aria-hidden data-over className="con-peeker"><div><Face look={friend.face} gaze={Math.sign(chosen - index) * 0.9} up={index === chosen ? 0 : 0.4} /></div></div>}
            <Cart game={game} />
            {friend && <div aria-hidden data-over className="con-hands" style={{ "--face": friend.face.hue } as CSSProperties}><div><i /><i /></div></div>}
            <button
              type="button"
              data-place={index}
              data-across
              data-ring-at={game.slug === slot ? "slot" : undefined}
              tabIndex={index === chosen ? 0 : -1}
              aria-label={`${game.name}, ${game.kind.toLowerCase()}${game.slug === slot ? ", in the slot" : ""}`}
              aria-current={index === chosen || undefined}
              onClick={() => onPress(index)}
              className="con-hit"
            />
          </li>
        );
      })}
    </ul>
  );
}
