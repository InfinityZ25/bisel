/*
 * The one clock a song goes by. What's drawn, what's judged and what's heard
 * all ask it, so none of them can be early or late by itself. With the sound on
 * it follows what comes out of the speaker, and in silence the page's own time.
 */

/** Further apart than this, in seconds, the speaker has been held up, and it's gone back to at once. Nearer, it's a hair at a time, which nobody sees. */
const [APART, A_HAIR] = [0.08, 0.05];

export type Clock = {
  /** From here on it goes, from this second of the song. */
  go: (at: number, now: number) => void;
  /** It stands still. Gives back at which second. */
  stop: (now: number) => number;
  /** Which second of the song it was at a moment, which may be a little while ago: when a key went down, and not when somebody got round to it. */
  at: (moment: number) => number;
  /** Once for each picture: how far the speaker has got, in its own seconds, or null while there's nothing to be heard. */
  hear: (now: number, heard: number | null) => void;
  /** When a second of the song is heard, in the speaker's own seconds. null until it's known. */
  when: (at: number) => number | null;
  readonly going: boolean;
};

/** Moments are the page's, in milliseconds. */
export function makeClock(): Clock {
  let [from, since, going] = [0, 0, false];
  /** How far the speaker's time is ahead of the song's. */
  let ahead: number | null = null;
  const at = (moment: number) => (going ? from + (moment - since) / 1000 : from);
  return {
    at,
    go(second, now) {
      [from, since, going, ahead] = [second, now, true, null];
    },
    stop(now) {
      [from, going, ahead] = [at(now), false, null];
      return from;
    },
    hear(now, heard) {
      if (!going || heard === null) return void (ahead = null);
      const song = at(now);
      if (ahead === null) return void (ahead = heard - song);
      const off = heard - ahead - song;
      [from, since] = [song + (Math.abs(off) > APART ? off : off * A_HAIR), now];
    },
    when: (second) => (ahead === null ? null : second + ahead),
    get going() {
      return going;
    },
  };
}
