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
  let last: number | null = null;
  let frame = 0;
  let settle: (completed: boolean) => void = () => {};
  const finished = new Promise<boolean>((resolve) => (settle = resolve));

  const tick = (now: number) => {
    // A dropped frame is integrated in small steps, so the spring stays stable.
    let elapsed = last === null ? 1 / 60 : Math.min((now - last) / 1000, 0.064);
    last = now;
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

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
