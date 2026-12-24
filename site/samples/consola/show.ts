/* What it does with nobody there: one step along, take it out, let it turn in the light, show its back, put it away. Every third time it plays a game with itself. */
import { after } from "./time.js";

export type Show = {
  step: () => void;
  take: () => void;
  /** Turns what it has taken so far round, this slowly. */
  turn: (degrees: number, response: number) => void;
  putBack: () => void;
  /** Plays by itself, until it's told to stop. */
  play: (on: boolean) => void;
  /** With less movement nothing leaves the shelf. */
  calm: boolean;
  /** Somebody could have seen it by now. */
  seen: () => void;
};

/** Gives back what stops it, wherever it is: whatever is out then is theirs. */
export function startShow({ step, take, turn, putBack, play, calm, seen }: Show): () => void {
  // One thing after the other, and how many of the machine's seconds until the next.
  const part = (act: () => void, seconds: number) => [act, seconds] as const;
  const out = [part(step, 2.4), part(take, 1.7), part(() => turn(180, 1.9), 3.3), part(() => turn(360, 1.9), 2.3), part(putBack, 1.6)];
  const line = calm ? [part(step, 6), part(step, 6), part(step, 6), part(seen, 0)] : [...out, ...out, part(step, 2), part(() => play(true), 6), part(seen, 11), part(() => play(false), 1.4)];
  let stop = () => {};
  const go = (index: number) => {
    const [act, seconds] = line[index % line.length];
    act();
    stop = after(seconds, () => go(index + 1));
  };
  go(0);
  return () => stop();
}
