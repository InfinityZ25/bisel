/*
 * Two charts that go together tell each other where they are. If one that was
 * told told it on, they'd never stop, and a hand would pull against its own
 * echo. So each remembers who moved it: what a hand does is told, and what it
 * was told to do isn't.
 */

export type Echo<T> = {
  /** A hand has done something, or the keys. */
  own: () => void;
  /** Does something that somebody else asked for. `work` gives back false when it was there already: then whatever its own hand is doing goes on. */
  told: (work: () => boolean | void) => void;
  /** Says where it is now, if that was its own doing and is somewhere else. Called once a frame. `over` when it has come to rest: what moves it after that isn't the hand. */
  tell: (now: T, over: boolean) => void;
};

export function createEcho<T extends readonly unknown[]>(out: (now: T) => void): Echo<T> {
  let mine = false;
  let last: T | null = null;
  return {
    own: () => void (mine = true),
    told(work) {
      if (work() === false) return;
      // Whatever it was doing by itself is over, and it's here because it was told.
      mine = false;
      last = null;
    },
    tell(now, over) {
      if (!mine) return;
      if (over) mine = false;
      if (last && now.every((each, index) => each === last![index])) return;
      last = now;
      out(now);
    },
  };
}
