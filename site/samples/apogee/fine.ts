/* How finely the window is drawn: as finely as it can be without the page dropping frames. It gives way at once, and takes it back when there's been room for it for a while. */

export type Fine = {
  /** Of all the dots there could be, along each side. */
  share: number;
  /** Half as many pictures, where that's not much of a loss. */
  slower: boolean;
  /** How hard it has been lately. Below nought, there's something to be put up with first. */
  strain: number;
  /** For how many seconds it has been easy, how many it takes to believe it, and how many since it last took some back. */
  calm: number;
  wait: number;
  since: number;
};

const EASY = 3;
export const fresh = (): Fine => ({ share: 1, slower: false, strain: -8, calm: 0, wait: EASY, since: Infinity });

/**
 * After a picture whose longest frame took so many milliseconds. `least` is as
 * coarse as it may get here, and `calmly` says that nothing outside moves fast:
 * then there are fewer pictures before there are worse ones.
 */
export function finer(fine: Fine, late: number, seconds: number, { least, calmly }: { least: number; calmly: boolean }): Fine {
  // A tenth of a second, and it's been like that for a while: there's no card to draw it, and nothing's too coarse for it.
  const none = late > 120;
  const floor = none ? 0.25 : least;
  const strain = none ? fine.strain + 16 : late > 24 ? fine.strain + late / 24 : Math.max(fine.strain < 0 ? fine.strain + 1 : 0, fine.strain - 0.25);
  const next = { ...fine, strain, calm: late < 18 ? fine.calm + seconds : late > 24 ? 0 : fine.calm, since: fine.since + seconds };
  if (fine.share < floor) next.share = floor;
  if (strain > 6) {
    Object.assign(next, { strain: 0, calm: 0 });
    // It took back more than there was room for: next time it waits for longer.
    if (fine.since < 10) next.wait = Math.min(48, fine.wait * 2);
    next.since = Infinity;
    if (calmly && !none && !fine.slower) next.slower = true;
    else next.share = Math.max(floor, next.share * (none ? 0.55 : 0.8));
  } else if (next.calm >= fine.wait && (fine.share < 1 || fine.slower)) {
    if (fine.share < 1) next.share = Math.min(1, fine.share * 1.25);
    else next.slower = false;
    Object.assign(next, { calm: 0, since: 0 });
  } else if (next.since > 30 && next.since < Infinity) Object.assign(next, { wait: EASY, since: Infinity });
  return next;
}
