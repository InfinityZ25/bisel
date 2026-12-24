/*
 * The auctioneer's hammer. It's lifted over the page itself, and the shadow gets
 * there first. What it looks like is in the drawing: here is the hand that holds it.
 */
import { HALF, carve, type Pose } from "./carved.js";

type Point = { x: number; y: number };

/** From the middle of the head to the hand. */
const REACH = 330;
const AWAY = -0.42;
/** How long it stays where it fell before it's taken away. */
const STAYS = 520;

export type Hammer = ReturnType<typeof createHammer>;

/** A hammer over a page, on a canvas that covers it. Null where nothing can be drawn. */
export function createHammer(canvas: HTMLCanvasElement, { still }: { /** Doesn't fly: it's there, or it isn't. */ still: () => boolean }) {
  const drawing = carve(canvas);
  if (!drawing) return null;
  const pose: Pose = { x: 0, y: 0, z: 0, turn: AWAY, lift: 0, roll: 0 };

  /** Held by the end of its handle over a place: how far it's lifted, how much the hand is raised, and how far off the hand is. */
  function hold(at: Point, lift: number, raised: number, off: Point) {
    const far = REACH * drawing!.page.size;
    const hand = { x: at.x + (Math.cos(AWAY) * far) + off.x, y: at.y + (Math.sin(AWAY) * far * 0.68) + off.y };
    pose.turn = AWAY;
    pose.lift = -lift;
    pose.roll = 0;
    pose.z = HALF + raised + Math.sin(lift) * REACH;
    pose.x = hand.x - Math.cos(AWAY) * Math.cos(lift) * far;
    pose.y = hand.y - Math.sin(AWAY) * Math.cos(lift) * far * 0.68;
  }

  /** On its side, the end of the handle on the paper. Lifted by it, the head stays where it is. */
  const rest = (up: number) => Object.assign(pose, { x: bed.x, y: bed.y, z: 50 + up * 60, turn: bed.turn, lift: 0.1 - up, roll: Math.PI / 2 });

  let at: Point = { x: 0, y: 0 };
  let frame = 0;
  let before = 0;
  /** Frames since it woke, and how many of the last ones were late. */
  let drawn = 0;
  let late = 0;
  /** What the hand is doing: where to, on springs that are heavier the heavier the thing. */
  const live = { lift: 0.6, raised: 200, x: 0, y: 0, vl: 0, vr: 0, vx: 0, vy: 0 };
  const goal = { lift: 0.6, raised: 200, x: 0, y: 0, stiff: 20, damp: 8, sway: 0 };
  let doing: "away" | "up" | "falling" | "down" | "lying" | "knocking" = "away";
  /** Lying there, where it lies. */
  let bed: Point & { turn: number } = { x: 0, y: 0, turn: AWAY };
  let since = 0;
  let falls = 460;
  let from = { lift: 0, raised: 0, x: 0, y: 0 };
  let landed: (() => void) | undefined;
  let gone: ReturnType<typeof setTimeout> | undefined;
  /** Out of the window, by the top right corner. */
  const outside = () => {
    const { width, size } = drawing.page;
    return { x: width - at.x + 420 * size, y: -at.y * 0.4 - 420 * size };
  };
  /** The handle goes first, so when the head is out all of it is. */
  const left = () => {
    const { width, size } = drawing.page;
    return pose.x - 110 * size > width || pose.y - pose.z * size * 0.735 + 130 * size < 0;
  };
  /** On its way out it takes its shadow with it: a thing that far up hardly has one. */
  const shadow = () => {
    if (doing !== "away") return 1;
    const gone = Math.min(1, Math.max(0, (live.x / goal.x - 0.04) / 0.4));
    return 1 - gone * gone * (3 - 2 * gone);
  };

  const show = (seen: boolean) => {
    canvas.style.opacity = seen ? "1" : "0";
    canvas.style.visibility = seen ? "visible" : "hidden";
    if (!seen) drawing.clear();
  };
  function tick(now: number) {
    const took = now - before;
    const time = Math.min(0.12, took / 1000 || 0.016);
    before = now;
    // The first ones are always slow, and so is the one after you've been away. Three others in a row aren't an accident.
    if (took > 250) drawn = 0;
    late = ++drawn > 2 && took > 30 ? late + 1 : 0;
    if (late > 2) {
      late = 0;
      drawing!.ease();
    }
    let going = true;
    if (doing === "falling") {
      const fallen = Math.min(1, (now - since) / falls);
      // A breath up, and then all of its weight.
      const down = fallen < 0.26 ? -0.1 * Math.sin((fallen / 0.26) * Math.PI) : ((fallen - 0.26) / 0.74) ** 2.3;
      hold(at, from.lift * (1 - down), from.raised * (1 - down), { x: from.x * (1 - down), y: from.y * (1 - down) });
      if (fallen >= 1) {
        doing = "down";
        since = now;
        landed?.();
      }
    } else if (doing === "down") {
      // It springs off the block a little, twice.
      const gone = now - since;
      hold(at, gone < 420 ? Math.abs(Math.sin(gone / 66)) * 0.075 * Math.exp(-gone / 110) : 0, 0, { x: 0, y: 0 });
      if (gone > STAYS) leave(12);
    } else if (doing === "knocking") {
      // Picked up a little by the handle and let go, twice.
      const gone = now - since;
      const up = gone < 190 ? Math.sin((gone / 190) * Math.PI) * 0.34 : gone < 330 ? Math.sin(((gone - 190) / 140) * Math.PI) * 0.12 : 0;
      rest(up);
      if (gone > 340) {
        doing = "lying";
        going = false;
      }
    } else if (doing === "away" || doing === "up") {
      for (let ahead = time; ahead > 0; ahead -= 0.008) {
        const step = Math.min(ahead, 0.008);
        for (const [key, speed] of [["lift", "vl"], ["raised", "vr"], ["x", "vx"], ["y", "vy"]] as const) {
          live[speed] += (-goal.stiff * (live[key] - goal[key]) - goal.damp * live[speed]) * step;
          live[key] += live[speed] * step;
        }
      }
      const sway = goal.sway * Math.sin(now / 420) + goal.sway * 0.5 * Math.sin(now / 173);
      hold(at, live.lift + sway * 0.02, live.raised + sway * 5, { x: live.x, y: live.y });
      if (doing === "away" && left()) {
        frame = 0;
        return show(false);
      }
    } else going = false;
    drawing!.draw(pose, shadow());
    frame = going ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => {
    if (frame) return;
    before = performance.now();
    drawn = late = 0;
    frame = requestAnimationFrame(tick);
  };
  function leave(stiff = 6) {
    if (doing === "down") Object.assign(live, { lift: 0, raised: 0, x: 0, y: 0, vl: 2.2, vr: 300, vx: 0, vy: 0 });
    doing = "away";
    Object.assign(goal, { lift: 0.75, raised: 260, ...outside(), stiff, damp: 2 * Math.sqrt(stiff), sway: 0 });
  }

  return {
    /** Lifts it over a place, once or twice as high. */
    raise(to: Point, times: 1 | 2) {
      clearTimeout(gone);
      // Called back on its way out, it turns round where it is.
      if (doing === "lying" || (doing === "away" && !frame)) {
        drawing.ready();
        at = to;
        Object.assign(live, { lift: 0.5, raised: 160, ...outside(), vl: 0, vr: 0, vx: 0, vy: 0 });
      }
      at = to;
      doing = "up";
      show(true);
      // With little room above it, it isn't lifted out of the picture.
      const room = Math.min(1, 0.4 + at.y / 420);
      Object.assign(goal, times === 1 ? { lift: 0.34 * room, raised: 6, x: 34, y: -8, stiff: 15, damp: 7.4, sway: 1 } : { lift: 0.54 * room, raised: 26, x: 10, y: 0, stiff: 12, damp: 6.2, sway: 1.8 });
      if (!still()) return wake();
      hold(at, goal.lift, goal.raised, goal);
      drawing.draw(pose);
    },
    fall(time: number, then?: () => void) {
      if (doing !== "up") return then?.();
      landed = then;
      falls = time;
      since = performance.now();
      if (still()) {
        doing = "down";
        hold(at, 0, 0, { x: 0, y: 0 });
        drawing.draw(pose);
        then?.();
        // It doesn't fly off either. It has been there, and then you see what it left.
        gone = setTimeout(() => {
          doing = "away";
          show(false);
        }, STAYS + 100);
        return;
      }
      from = { lift: live.lift, raised: live.raised, x: live.x, y: live.y };
      doing = "falling";
      wake();
    },
    /** Somebody stopped it. It hangs where it was, and trembles. */
    halt() {
      if (doing !== "falling") return;
      const fallen = Math.min(1, (performance.now() - since) / falls);
      const down = fallen < 0.26 ? 0 : ((fallen - 0.26) / 0.74) ** 2.3;
      Object.assign(live, { lift: from.lift * (1 - down), raised: from.raised * (1 - down), x: from.x * (1 - down), y: from.y * (1 - down), vl: -2.4 * fallen, vr: 0, vx: 0, vy: 0 });
      doing = "up";
      Object.assign(goal, { lift: Math.max(0.12, live.lift), raised: live.raised + 6, x: live.x, y: live.y, stiff: 260, damp: 9, sway: 0.6 });
    },
    away() {
      if (doing === "away") return;
      if (still()) {
        doing = "away";
        return show(false);
      }
      leave();
      wake();
    },
    /** Puts it down on its side, and that's the end of it: nothing moves until it's picked up. */
    lie(to: Point, turn = AWAY) {
      cancelAnimationFrame(frame);
      frame = 0;
      doing = "lying";
      drawing.ready();
      bed = { ...to, turn };
      rest(0);
      drawing.draw(pose);
      show(true);
    },
    /** Lying there, it's picked up a little and let fall. It lands after 190. */
    knock() {
      if (doing !== "lying" || still()) return;
      doing = "knocking";
      since = performance.now();
      wake();
    },
    /** For a picture: a moment of it, held. */
    pose(to: Point, lift: number, raised: number) {
      cancelAnimationFrame(frame);
      frame = 0;
      doing = "lying";
      drawing.ready();
      hold(to, lift, raised, { x: 0, y: 0 });
      drawing.draw(pose);
      show(true);
    },
    get lying() { return doing === "lying"; },
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(gone);
      drawing.stop();
    },
  };
}
