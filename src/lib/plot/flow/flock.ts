/*
 * Hundreds of numbers on springs, moved together: the edges of every band, the
 * corners of every tile. Each keeps the speed it has when it's sent somewhere
 * else, so whatever's going on can be changed half way without a seam. Worked
 * out in one go and not in small steps, or it would cost more than drawing.
 */

/** One frame for a row of numbers. Each settles without going past. Says whether any is still on its way: further than `near` from where it's going. */
export function settle(now: Float64Array, goal: ArrayLike<number>, speed: Float64Array, elapsed: number, response: number, near = 0.05, count = now.length): boolean {
  const pull = (2 * Math.PI) / response;
  const left = Math.exp(-pull * elapsed);
  let moving = false;
  for (let index = 0; index < count; index += 1) {
    const away = now[index] - goal[index];
    if (away === 0 && speed[index] === 0) continue;
    const push = speed[index] + pull * away;
    const next = (away + push * elapsed) * left;
    const pace = (speed[index] - pull * push * elapsed) * left;
    if (Math.abs(next) < near && Math.abs(pace) < near * 20) {
      now[index] = goal[index];
      speed[index] = 0;
    } else {
      now[index] = goal[index] + next;
      speed[index] = pace;
      moving = true;
    }
  }
  return moving;
}

export type Bird = { now: Float64Array; goal: Float64Array; speed: Float64Array; /** On its way out: gone once it's there. */ leaving: boolean };

export type Flock = {
  /** Sends one somewhere. One that's new begins at `from`, or is there at once. With another number of figures it goes on from what `again` makes of the old ones. */
  aim: (key: string, goal: ArrayLike<number>, from?: ArrayLike<number> | null, again?: (now: Float64Array) => ArrayLike<number>) => Bird;
  /** Sends one away: it's still drawn until it's there. */
  leave: (key: string, goal: (now: Float64Array) => ArrayLike<number>) => void;
  /** Everybody who's still there and isn't in the list. */
  others: (keys: ReadonlySet<string>) => string[];
  step: (elapsed: number, response: number) => boolean;
  /** All of them where they're going, now. */
  jump: () => void;
  readonly all: ReadonlyMap<string, Bird>;
};

export function createFlock(near = 0.05): Flock {
  const all = new Map<string, Bird>();
  return {
    all,
    aim(key, goal, from, again) {
      const bird = all.get(key);
      if (!bird) {
        const made = { now: Float64Array.from(from ?? goal), goal: Float64Array.from(goal), speed: new Float64Array(goal.length), leaving: false };
        all.set(key, made);
        return made;
      }
      bird.leaving = false;
      if (bird.now.length !== goal.length) {
        bird.now = Float64Array.from(again?.(bird.now) ?? goal);
        bird.speed = new Float64Array(goal.length);
      }
      bird.goal = Float64Array.from(goal);
      return bird;
    },
    leave(key, goal) {
      const bird = all.get(key);
      if (!bird || bird.leaving) return;
      bird.leaving = true;
      bird.goal = Float64Array.from(goal(bird.now));
    },
    others: (keys) => [...all.keys()].filter((key) => !keys.has(key)),
    step(elapsed, response) {
      let moving = false;
      for (const [key, bird] of all) {
        if (settle(bird.now, bird.goal, bird.speed, elapsed, response, near)) moving = true;
        else if (bird.leaving) all.delete(key);
      }
      return moving;
    },
    jump() {
      for (const [key, bird] of all) {
        if (bird.leaving) all.delete(key);
        bird.now.set(bird.goal);
        bird.speed.fill(0);
      }
    },
  };
}
