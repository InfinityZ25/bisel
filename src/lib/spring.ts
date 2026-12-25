import { since } from "./clock.js";

/**
 * Springs for motion that follows a gesture, in Apple's terms: the damping
 * ratio (1 settles without overshoot, lower bounces) and the response (about
 * how many seconds it takes to get there). Unlike a CSS transition, a spring
 * starts at the speed the finger left with, so a release carries on without a
 * seam, and it can be stopped and picked up again from wherever it is.
 */
export type Spring = { damping?: number; response?: number; velocity?: number };

export type SpringAnimation = {
  /** Stops where it is; the last value reported is where the element rests. */
  stop: () => void;
  finished: Promise<boolean>;
};

const STEP = 1 / 240;

/**
 * The seconds each frame stands for. One long frame is a hitch, and the motion
 * carries on from where it was last seen. When they're all long it keeps to
 * the clock: a slow device shows fewer pictures of it, not slow motion.
 */
function frameClock() {
  let last: number | null = null;
  let before = 0;
  return {
    since(now: number) {
      const took = since(last, now);
      const counts = Math.min(took, Math.max(before, 0.064), 1);
      last = now;
      before = took;
      return counts;
    },
    reset() {
      last = null;
      before = 0;
    },
  };
}

/** Carries a number from one value to another as a spring would, a frame at a time, starting at the speed it had. */
export function animateSpring(
  from: number,
  to: number,
  onFrame: (value: number) => void,
  { damping = 1, response = 0.4, velocity = 0 }: Spring = {},
): SpringAnimation {
  const stiffness = ((2 * Math.PI) / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  let offset = from - to;
  let speed = velocity;
  const clock = frameClock();
  let frame = 0;
  let settle: (completed: boolean) => void = () => {};
  const finished = new Promise<boolean>((resolve) => (settle = resolve));

  const tick = (now: number) => {
    // A dropped frame is integrated in small steps, so the spring stays stable.
    let elapsed = clock.since(now);
    while (elapsed > 0) {
      const step = Math.min(elapsed, STEP);
      speed += (-stiffness * offset - friction * speed) * step;
      offset += speed * step;
      elapsed -= step;
    }
    if (Math.abs(offset) < 0.5 && Math.abs(speed) < 10) {
      onFrame(to);
      settle(true);
      return;
    }
    onFrame(to + offset);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return {
    stop: () => {
      cancelAnimationFrame(frame);
      settle(false);
    },
    finished,
  };
}

/**
 * Where a flick would come to rest, the way a scroll view decelerates: a small
 * fast gesture travels far. Velocity in px/s; 0.998 is the normal scroll rate.
 */
export function project(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Past a boundary the element follows less and less, instead of stopping dead. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * How far past the boundary the hand would have to be for the element to be
 * drawn there. What is caught on its way back starts from this, so it doesn't
 * jump under the finger. Same dimension and constant as the rubberband.
 */
export function unrubberband(drawn: number, dimension: number, constant = 0.55) {
  const given = Math.min(Math.abs(drawn), dimension * 0.98);
  return (Math.sign(drawn) * given * dimension) / (constant * (dimension - given));
}

/** The pointer's speed over its last 100ms, in px/s; older samples are dropped as it goes. */
export function velocityTracker() {
  let samples: { time: number; value: number }[] = [];
  return {
    add(time: number, value: number) {
      samples.push({ time, value });
      samples = samples.filter((sample) => time - sample.time <= 100);
    },
    velocity() {
      if (samples.length < 2) return 0;
      const first = samples[0];
      const last = samples[samples.length - 1];
      const elapsed = last.time - first.time;
      return elapsed > 0 ? ((last.value - first.value) / elapsed) * 1000 : 0;
    },
    reset() {
      samples = [];
    },
  };
}

let reduced: MediaQueryList | undefined;
/** Whether they’ve asked their system for less motion. Ask at the moment of moving, since it can change. */
export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  reduced ??= matchMedia("(prefers-reduced-motion: reduce)");
  return reduced.matches;
}

export type LiveSpring = {
  /** Heads for a new place from wherever it is, at the speed it already has. */
  to: (target: number, options?: Spring) => void;
  /** Is there, with no motion. */
  jump: (value: number) => void;
  stop: () => void;
  readonly value: number;
  readonly target: number;
  readonly velocity: number;
};

/**
 * A spring that lives as long as its element. A new target never restarts it,
 * so a hand that changes its mind is followed without a seam. The unit is the
 * caller's: pass the smallest difference worth drawing as the precision.
 */
export function createSpring(initial: number, onFrame: (value: number, velocity: number) => void, precision = 0.5): LiveSpring {
  let value = initial;
  let target = initial;
  let speed = 0;
  let stiffness = 0;
  let friction = 0;
  let frame = 0;
  const clock = frameClock();
  const tick = (now: number) => {
    let elapsed = clock.since(now);
    while (elapsed > 0) {
      const step = Math.min(elapsed, STEP);
      speed += (-stiffness * (value - target) - friction * speed) * step;
      value += speed * step;
      elapsed -= step;
    }
    if (Math.abs(value - target) < precision && Math.abs(speed) < precision * 20) return rest(target);
    frame = requestAnimationFrame(tick);
    onFrame(value, speed);
  };
  const rest = (at: number) => {
    cancelAnimationFrame(frame);
    frame = 0;
    clock.reset();
    speed = 0;
    value = target = at;
    onFrame(at, 0);
  };
  return {
    to(next, { damping = 1, response = 0.32, velocity } = {}) {
      target = next;
      if (velocity !== undefined) speed = velocity;
      if (prefersReducedMotion()) return rest(next);
      stiffness = ((2 * Math.PI) / response) ** 2;
      friction = (4 * Math.PI * damping) / response;
      if (!frame) frame = requestAnimationFrame(tick);
    },
    jump: rest,
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      clock.reset();
    },
    get value() { return value; },
    get target() { return target; },
    get velocity() { return speed; },
  };
}

/** The same critically damped spring as --bisel-ease-spring, for the Web Animations API. */
export const springEasing =
  "linear(0, 0.004 1%, 0.019 2.3%, 0.042 3.5%, 0.079 5%, 0.114 6.3%, 0.161 7.8%, 0.362 13.8%, 0.465 17%, 0.558 20.3%, 0.596 21.8%, 0.638 23.5%, 0.706 26.8%, 0.739 28.5%, 0.768 30.3%, 0.818 33.8%, 0.86 37.5%, 0.899 42%, 0.929 46.8%, 0.953 52.3%, 0.971 58.5%, 0.983 65.5%, 0.991 73.8%, 0.996 83.3%, 1)";
